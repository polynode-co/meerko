import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { createDb, creditLedger, enrichmentClaims, enrichmentRuns, eq, mailboxes, tableRows, workspaces, type Db } from "@meerko/db";
import { getBalance, grantCredits } from "./credits.ts";
import { approveEmails, pendingEmails } from "./approvals.ts";
import { enrichCost, enrichRows } from "./enrich.ts";
import type { EnrichmentProvider } from "./enrichment/types.ts";
import { createSequence, enrollRows, setSequenceStatus } from "./sequences.ts";
import { createTable, insertRows, queryRows, updateRows } from "./tables.ts";

// Needs Postgres: `pnpm db:up && pnpm db:migrate`, then run with DATABASE_URL set.
describe.skipIf(!process.env.DATABASE_URL)("enrichRows (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  let workspaceId: string;
  let tableId: string;
  let calls: string[];

  /** Finds emails for anyone but "Nobody"; verifies everything as `probable`. */
  const provider: EnrichmentProvider = {
    name: "fake",
    supports: ["email", "email_verification"],
    async enrich(field, row) {
      calls.push(`${field}:${row.first_name}`);
      if (field === "email_verification") return { value: "probable", providerCost: 0.1 };
      if (row.first_name === "Nobody") return { value: null, providerCost: 0 };
      const certainty = row.first_name === "Pia" ? "ultra_sure" : "probable";
      return { value: `${String(row.first_name).toLowerCase()}@${row.domain}`, confidence: certainty, providerCost: 1 };
    },
  };

  beforeEach(async () => {
    calls = [];
    const [ws] = await db.insert(workspaces).values({ name: "enrich-test" }).returning();
    workspaceId = ws!.id;
    tableId = (await createTable(db, workspaceId, { name: "leads" })).id;
    await insertRows(db, workspaceId, tableId, [
      { first_name: "Pia", last_name: "Moll", domain: "slalom.example" },
      { first_name: "Paula", last_name: "Ortiz", domain: "webon.example" },
      { first_name: "Nobody", last_name: "Here", domain: "x.com" },
      { first_name: "Already", email: "known@x.com", email_verification: "ultra_sure" },
    ]);
  });

  afterAll(async () => {
    await db.delete(workspaces).where(eq(workspaces.name, "enrich-test"));
  });

  const rowsByName = async () =>
    Object.fromEntries((await queryRows(db, workspaceId, tableId)).map((r) => [r.data.first_name, r.data]));

  it("an approved email that uses what was just found waits for approval again; one that doesn't stays approved (#332)", async () => {
    await insertRows(db, workspaceId, tableId, [{ first_name: "Vera", email: "vera@x.example", email_verification: "old" }]);
    const vera = (await queryRows(db, workspaceId, tableId)).find((r) => r.data.first_name === "Vera")!;
    await grantCredits(db, workspaceId, 100, "test");
    const [mailbox] = await db.insert(mailboxes).values({ workspaceId, provider: "gmail", email: "me@example.com", encryptedRefreshToken: "x" }).returning();
    const approved = async (body: string) => {
      const { id } = await createSequence(db, workspaceId, { tableId, mailboxIds: [mailbox!.id], name: body, steps: [{ subject: "Hi", body }] });
      await enrollRows(db, workspaceId, id, { filter: { first_name: "Vera" }, });
      // Enrolling needs a value; it's gone by the time the email is approved.
      await updateRows(db, workspaceId, tableId, [{ id: vera.id, data: { email_verification: null } }]);
      await setSequenceStatus(db, workspaceId, id, "active");
      expect((await approveEmails(db, workspaceId, { sequenceId: id })).approved).toBe(1);
      return id;
    };
    const uses = await approved("Checked: {{email_verification}}");
    const plain = await approved("Hello {{first_name}}");
    await enrichRows(db, workspaceId, tableId, [provider], { fields: ["email_verification"], limit: 25 }, { enabled: true });
    expect((await pendingEmails(db, workspaceId, { sequenceId: uses })).emails.map((e) => e.body)).toEqual(["Checked: probable"]);
    expect((await pendingEmails(db, workspaceId, { sequenceId: plain })).total).toBe(0);
  });

  it("writes results, charges only for hits, reuses high-certainty verdicts and skips done rows", async () => {
    await grantCredits(db, workspaceId, 100, "test");
    const res = await enrichRows(db, workspaceId, tableId, [provider], { fields: ["email", "email_verification"], limit: 25 }, { enabled: true });

    // Pia: email (5) + reused verdict (0). Paula: email (5) + verification (1). Nobody: miss (0).
    expect(res).toMatchObject({ processed: 3, found: { email: 2, email_verification: 1 }, notFound: 1, creditsSpent: 11, remaining: 0, balance: 89 });
    expect(await getBalance(db, workspaceId)).toBe(89);
    expect(calls).toEqual(["email:Pia", "email:Paula", "email_verification:Paula", "email:Nobody"]);

    const rows = await rowsByName();
    expect(rows.Pia).toMatchObject({ email: "pia@slalom.example", email_certainty: "ultra_sure", email_verification: "ultra_sure" });
    expect(rows.Paula).toMatchObject({ email_certainty: "probable", email_verification: "probable" });
    expect(rows.Nobody).toMatchObject({ email_certainty: "not_found" });
    expect(rows.Nobody!.email).toBeUndefined();

    // A second call has nothing left to do and costs nothing.
    calls = [];
    const again = await enrichRows(db, workspaceId, tableId, [provider], { fields: ["email", "email_verification"], limit: 25 }, { enabled: true });
    expect(again).toMatchObject({ processed: 0, creditsSpent: 0, balance: 89 });
    expect(calls).toEqual([]);
  });

  /** `provider`, but every lookup waits until `release` is called. `started` resolves on the first one. */
  const heldProvider = () => {
    let release!: () => void;
    let begin!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const started = new Promise<void>((r) => (begin = r));
    const held: EnrichmentProvider = {
      ...provider,
      async enrich(field, row) {
        begin();
        await gate;
        return provider.enrich(field, row);
      },
    };
    return { held, started, release };
  };
  const debits = async () => (await db.select().from(creditLedger).where(eq(creditLedger.workspaceId, workspaceId))).filter((l) => l.delta < 0);

  /** Makes a row's lookups old enough that an overwrite no longer counts as a retry of them. */
  const ageRuns = (rowId: string) =>
    db.update(enrichmentRuns).set({ createdAt: new Date(Date.now() - 16 * 60_000) }).where(eq(enrichmentRuns.rowId, rowId));

  it("charges each row once when two calls on the same table overlap", async () => {
    await grantCredits(db, workspaceId, 100, "test");
    const slow: EnrichmentProvider = {
      ...provider,
      async enrich(field, row) {
        await new Promise((r) => setTimeout(r, 20));
        return provider.enrich(field, row);
      },
    };
    const call = () => enrichRows(db, workspaceId, tableId, [slow], { fields: ["email", "email_verification"], limit: 25 }, { enabled: true });
    const first = call();
    await new Promise((r) => setTimeout(r, 30));
    const [a, b] = await Promise.all([first, call()]);

    // The same 11 credits as one call, and no lookup made twice.
    expect(a.creditsSpent + b.creditsSpent).toBe(11);
    expect(await getBalance(db, workspaceId)).toBe(89);
    expect(new Set(calls).size).toBe(calls.length);
    const keys = (await debits()).map((l) => `${l.refId}:${l.reason}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("skips a row another call holds, also with overwrite, and takes it once the claim is released or lapses", async () => {
    await grantCredits(db, workspaceId, 100, "test");
    const { held, started, release } = heldProvider();
    const only = { fields: ["email" as const], filter: { first_name: "Pia" }, limit: 25 };
    const first = enrichRows(db, workspaceId, tableId, [held], only, { enabled: true });
    await started;
    for (const overwrite of [false, true]) {
      const second = await enrichRows(db, workspaceId, tableId, [provider], { ...only, overwrite }, { enabled: true });
      expect(second).toMatchObject({ processed: 0, inProgress: 1, creditsSpent: 0, remaining: 1 });
    }
    expect(calls).toEqual([]);
    release();
    expect(await first).toMatchObject({ processed: 1, inProgress: 0, creditsSpent: 5, remaining: 0 });

    // Released: overwrite may run it again once the email is old. A claim left by a call that died stops counting once it lapses.
    const [pia] = await queryRows(db, workspaceId, tableId, { filter: { first_name: "Pia" } });
    await ageRuns(pia!.id);
    await db.insert(enrichmentClaims).values({ rowId: pia!.id, claimId: randomUUID(), expiresAt: new Date(Date.now() - 1000) });
    const again = await enrichRows(db, workspaceId, tableId, [provider], { ...only, overwrite: true }, { enabled: true });
    expect(again).toMatchObject({ processed: 1, inProgress: 0, creditsSpent: 5 });
    expect(await db.select().from(enrichmentClaims).where(eq(enrichmentClaims.rowId, pia!.id))).toEqual([]);
  });

  it("charges an overwrite once when it's retried, for the email and its verification", async () => {
    await grantCredits(db, workspaceId, 100, "test");
    const overwrite = () =>
      enrichRows(db, workspaceId, tableId, [provider], { fields: ["email", "email_verification"], filter: { first_name: "Paula" }, limit: 25, overwrite: true }, { enabled: true });
    expect(await overwrite()).toMatchObject({ found: { email: 1, email_verification: 1 }, recentlyFound: 0, creditsSpent: 6 });

    // The client timed out and sent the same request again.
    calls = [];
    expect(await overwrite()).toMatchObject({ found: { email: 0, email_verification: 0 }, recentlyFound: 2, creditsSpent: 0, balance: 94 });
    expect(calls).toEqual([]);

    // Once the results are old, an overwrite is a new request.
    const [paula] = await queryRows(db, workspaceId, tableId, { filter: { first_name: "Paula" } });
    await ageRuns(paula!.id);
    expect(await overwrite()).toMatchObject({ found: { email: 1, email_verification: 1 }, recentlyFound: 0, creditsSpent: 6, balance: 88 });
  });

  it("an overwrite looks again right away for an email the user cleared, and verifies one the user changed", async () => {
    await grantCredits(db, workspaceId, 100, "test");
    const run = (field: "email" | "email_verification") =>
      enrichRows(db, workspaceId, tableId, [provider], { fields: [field], filter: { first_name: "Paula" }, limit: 25, overwrite: true }, { enabled: true });
    const setEmail = async (email: string) => {
      const [paula] = await queryRows(db, workspaceId, tableId, { filter: { first_name: "Paula" } });
      await db.update(tableRows).set({ data: { ...paula!.data, email } }).where(eq(tableRows.id, paula!.id));
    };
    await run("email");
    await setEmail("");
    expect(await run("email")).toMatchObject({ found: { email: 1 }, recentlyFound: 0, creditsSpent: 5 });

    await run("email_verification");
    await setEmail("p.ortiz@webon.example");
    expect(await run("email_verification")).toMatchObject({ found: { email_verification: 1 }, recentlyFound: 0, creditsSpent: 1 });
  });

  it("keeps a value written while the provider was working, and doesn't charge for its own", async () => {
    await grantCredits(db, workspaceId, 100, "test");
    const { held, started, release } = heldProvider();
    const [pia] = await queryRows(db, workspaceId, tableId, { filter: { first_name: "Pia" } });
    const call = enrichRows(db, workspaceId, tableId, [held], { fields: ["email"], filter: { first_name: "Pia" }, limit: 25 }, { enabled: true });
    await started;
    await db.update(tableRows).set({ data: { ...pia!.data, email: "typed@slalom.example" } }).where(eq(tableRows.id, pia!.id));
    release();
    expect(await call).toMatchObject({ found: { email: 0 }, creditsSpent: 0, balance: 100 });
    expect((await rowsByName()).Pia).toMatchObject({ email: "typed@slalom.example" });
    const runs = await db.select().from(enrichmentRuns).where(eq(enrichmentRuns.rowId, pia!.id));
    expect(runs).toMatchObject([{ outcome: "discarded", providerCost: 1, costCredits: 0 }]);
  });

  it("stops before a paid call it can't afford, and leaves the rest for later", async () => {
    await grantCredits(db, workspaceId, 7, "test");
    const res = await enrichRows(db, workspaceId, tableId, [provider], { fields: ["email"], limit: 25 }, { enabled: true });
    expect(res).toMatchObject({ processed: 1, creditsSpent: 5, balance: 2, stoppedReason: "insufficient_credits", remaining: 2 });
  });

  it("doesn't charge for what a provider on the workspace's own key finds, even with no credits left", async () => {
    // The metered provider misses everyone; the own-key one (Firecrawl) finds them.
    const metered: EnrichmentProvider = { name: "metered", supports: ["email"], enrich: async () => ({ value: null, providerCost: 0 }) };
    const own: EnrichmentProvider = {
      name: "own",
      supports: ["email"],
      ownKey: true,
      enrich: async (_field, row) => ({ value: row.first_name === "Nobody" ? null : `${row.first_name}@own.test`, confidence: "probable", providerCost: 5 }),
    };
    await grantCredits(db, workspaceId, 8, "test");
    const res = await enrichRows(db, workspaceId, tableId, [metered, own], { fields: ["email"], limit: 25 }, { enabled: true });
    expect(res).toMatchObject({ processed: 3, found: { email: 2 }, creditsSpent: 0, balance: 8 });

    // With 0 credits, only the own-key provider runs instead of stopping.
    const [ws] = await db.insert(workspaces).values({ name: "enrich-test" }).returning();
    const t = (await createTable(db, ws!.id, { name: "leads" })).id;
    await insertRows(db, ws!.id, t, [{ first_name: "Ana", last_name: "Ruiz", domain: "acme.es" }]);
    const broke = await enrichRows(db, ws!.id, t, [metered, own], { fields: ["email"], limit: 25 }, { enabled: true });
    expect(broke).toMatchObject({ processed: 1, found: { email: 1 }, creditsSpent: 0 });
    expect(broke.stoppedReason).toBeUndefined();
  });

  it("doesn't meter when credits are off, but still logs provider runs", async () => {
    const res = await enrichRows(db, workspaceId, tableId, [provider], { fields: ["email"], limit: 25 }, { enabled: false });
    expect(res).toMatchObject({ processed: 3, creditsSpent: 0 });
    expect(res.balance).toBeUndefined();
    const runs = await db.select().from(enrichmentRuns);
    expect(runs.filter((r) => r.provider === "fake" && r.outcome === "found").length).toBeGreaterThanOrEqual(2);
  });

  describe("the cost before spending", () => {
    const input = { fields: ["email" as const, "email_verification" as const], limit: 25 };
    const cost = (over: Partial<Parameters<typeof enrichCost>[4]> = {}, providers = [provider], enabled = true) => enrichCost(db, workspaceId, tableId, providers, { ...input, ...over }, { enabled });

    it("is the most the call can charge, at the prices it charges, and changes nothing", async () => {
      await grantCredits(db, workspaceId, 100, "test");
      const before = await queryRows(db, workspaceId, tableId);
      expect(await cost()).toEqual({ enabled: true, leads: 3, missingInput: 0, remaining: 3, prices: { email: 5, email_verification: 1 }, maxCredits: 18, balance: 100, leadsCovered: 3 });
      expect(await cost({ limit: 2 })).toMatchObject({ leads: 2, remaining: 3, maxCredits: 12 });
      expect(await cost({ fields: ["email"] })).toMatchObject({ prices: { email: 5 }, maxCredits: 15 });
      expect(calls).toEqual([]);
      expect(await queryRows(db, workspaceId, tableId)).toEqual(before);
      const res = await enrichRows(db, workspaceId, tableId, [provider], input, { enabled: true });
      expect(res.creditsSpent).toBeLessThanOrEqual(18);
      expect(await cost()).toMatchObject({ leads: 0, maxCredits: 0 });
    });

    it.each([[4, 0], [5, 1], [10, 1], [11, 2], [18, 3]])("with %i credits, covers the %i leads the call gets to when everything is found", async (credits, covered) => {
      await db.delete(tableRows).where(eq(tableRows.tableId, tableId));
      await insertRows(db, workspaceId, tableId, ["Paula", "Ada", "Bo"].map((first_name) => ({ first_name, last_name: "X", domain: "x.example" })));
      await grantCredits(db, workspaceId, credits, "test");
      expect(await cost()).toMatchObject({ leads: 3, balance: credits, leadsCovered: covered });
      const res = await enrichRows(db, workspaceId, tableId, [provider], input, { enabled: true });
      expect(res.found.email).toBe(covered);
    });

    it("leaves out rows a lookup can't be made for, and what is free", async () => {
      const picky: EnrichmentProvider = { ...provider, accepts: (_, row) => row.first_name !== "Pia" };
      expect(await cost({}, [picky])).toMatchObject({ leads: 2, missingInput: 1, remaining: 3, maxCredits: 12 });
      expect(await cost({}, [{ ...provider, ownKey: true }])).toMatchObject({ leads: 3, prices: { email: 0, email_verification: 0 }, maxCredits: 0, leadsCovered: 3 });
      const free = await cost({}, [provider], false);
      expect(free).toMatchObject({ enabled: false, leads: 3, maxCredits: 0 });
      expect(free).not.toHaveProperty("balance");
    });
  });
});
