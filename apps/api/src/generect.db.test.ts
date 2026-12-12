import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createApiKey,
  createTable,
  GenerectClient,
  getBalance,
  grantCredits,
  insertRows,
  queryRows,
  SecretBox,
  setPlan,
  type BillingConfig,
  type IcypeasClient,
} from "@meerko/core";
import { and, createDb, enrichmentRuns, eq, tableRows, workspaces, type Db } from "@meerko/db";
import { createApp } from "./app.ts";

describe.skipIf(!process.env.DATABASE_URL)("Generect: missed emails and phone numbers (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const run = randomBytes(4).toString("hex");
  const sent: { path: string; auth: string | null }[] = [];
  // Fake Generect: `bad-key-0000` is refused; it finds ana@acme.es and +34600111222.
  const generectFetch = (async (url: string, init: RequestInit) => {
    const auth = new Headers(init.headers).get("authorization");
    const path = new URL(url).pathname;
    sent.push({ path, auth });
    if (auth === "Token bad-key-0000") return Response.json({ status: "error", status_code: 401, detail: "Invalid token." }, { status: 401 });
    if (path === "/api/v1/accounts/me/") return Response.json({ data: { balance: 10 } });
    if (path === "/api/v1/phone/find/") {
      return Response.json({ data: { phone: { number: "+34600111222", status: "FOUND", type: "mobile", country: "ES" } }, meta: { amount_charged: 0.4 } });
    }
    return Response.json({ data: { valid_email: "ana@acme.es", result: "valid", catch_all: false }, meta: { amount_charged: 0.02 } });
  }) as typeof fetch;
  const generect = (apiKey: string) => new GenerectClient({ apiKey, fetch: generectFetch });
  // An Icypeas that never finds an email, so every email falls through to Generect. Its phone search finds
  // `icypeasPhone` when set, and records who it was asked about.
  let icypeasPhone: string | null = null;
  const icypeasPhoneCalls: unknown[] = [];
  const icypeasMiss = {
    emailSearch: async () => ({ status: "NOT_FOUND", emails: [] }),
    phoneSearch: async (target: unknown) => {
      icypeasPhoneCalls.push(target);
      return icypeasPhone ? { status: "FOUND", phones: [icypeasPhone] } : { status: "NOT_FOUND", phones: [] };
    },
    countCompanies: async () => 1,
  } as unknown as IcypeasClient;

  // A Generect that never finds a phone number.
  const generectMiss = new GenerectClient({
    apiKey: "meerko-server-key",
    fetch: (async () => Response.json({ data: { phone: { number: null, status: "NOT_FOUND" } }, meta: { amount_charged: 0 } })) as unknown as typeof fetch,
  });
  const secretBox = new SecretBox(randomBytes(32).toString("base64"));

  // As on Meerko Cloud: billing and metering on, Meerko's own Icypeas and Generect keys.
  const app = createApp(db, {
    billing: {} as BillingConfig,
    credits: { enabled: true },
    secretBox,
    icypeas: icypeasMiss,
    icypeasForKey: () => icypeasMiss,
    generect: generect("meerko-server-key"),
    generectForKey: generect,
  });
  let ws: string;
  let key: string;

  beforeAll(async () => {
    ws = (await db.insert(workspaces).values({ name: `generect-${run}` }).returning())[0]!.id;
    key = (await createApiKey(db, ws, "test")).key;
    await grantCredits(db, ws, 500, "test");
  });
  afterAll(async () => {
    await db.delete(workspaces).where(eq(workspaces.id, ws));
  });

  const call = (path: string, init: RequestInit = {}) =>
    app.request(path, { ...init, headers: { authorization: `Bearer ${key}`, "content-type": "application/json" } });
  const enrich = (tableId: string, fields: string[]) => call(`/v1/tables/${tableId}/enrich`, { method: "POST", body: JSON.stringify({ fields, limit: 10 }) });
  /** Phones on another app over the same database (other provider keys on the server). */
  const enrichWith = (other: ReturnType<typeof createApp>, tableId: string) =>
    other.request(`/v1/tables/${tableId}/enrich`, {
      method: "POST",
      body: JSON.stringify({ fields: ["phone"], limit: 10 }),
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    });
  /** Which provider found each phone in the table, from the enrichment log. */
  const providersOf = async (tableId: string) => {
    const rows = await db
      .select({ provider: enrichmentRuns.provider })
      .from(enrichmentRuns)
      .innerJoin(tableRows, eq(enrichmentRuns.rowId, tableRows.id))
      .where(and(eq(tableRows.tableId, tableId), eq(enrichmentRuns.field, "phone"), eq(enrichmentRuns.outcome, "found")));
    return rows.map((r) => r.provider);
  };
  const newTable = async () => {
    const tableId = (await createTable(db, ws, { name: `leads-${randomBytes(3).toString("hex")}` })).id;
    await insertRows(db, ws, tableId, [
      { first_name: "Ana", last_name: "Ruiz", domain: "acme.es", company: "Acme", linkedin_url: "https://www.linkedin.com/in/ana-ruiz-example" },
    ]);
    return tableId;
  };

  it("finds the emails Icypeas missed on Meerko's key, at the usual 5 credits", async () => {
    const tableId = await newTable();
    const before = await getBalance(db, ws);
    const res = await enrich(tableId, ["email"]);
    expect(await res.json()).toMatchObject({ found: { email: 1 }, creditsSpent: 5 });
    expect(sent.at(-1)).toEqual({ path: "/api/v1/email/find/", auth: "Token meerko-server-key" });
    expect((await queryRows(db, ws, tableId))[0]!.data).toMatchObject({ email: "ana@acme.es", email_certainty: "very_sure" });
    expect(await getBalance(db, ws)).toBe(before - 5);
  });

  it("keeps phones on Pro, then charges 80 credits per number found", async () => {
    const tableId = await newTable();
    const free = await enrich(tableId, ["phone"]);
    expect(free.status).toBe(402);
    expect((await free.json()).error).toContain("Pro");

    await setPlan(db, ws, "pro");
    const before = await getBalance(db, ws);
    const res = await enrich(tableId, ["phone"]);
    expect(await res.json()).toMatchObject({ found: { phone: 1 }, creditsSpent: 80 });
    expect((await queryRows(db, ws, tableId))[0]!.data).toMatchObject({ phone: "+34600111222", phone_type: "mobile" });
    expect(await getBalance(db, ws)).toBe(before - 80);
    expect(await providersOf(tableId)).toEqual(["generect"]);
    await setPlan(db, ws, "free");
  });

  it("asks Icypeas first for phones, at the same 80 credits, and Generect only for its misses", async () => {
    await setPlan(db, ws, "pro");
    icypeasPhone = "+33600000000";
    const tableId = await newTable();
    const generectCalls = sent.length;
    const before = await getBalance(db, ws);
    const res = await enrich(tableId, ["phone"]);
    expect(await res.json()).toMatchObject({ found: { phone: 1 }, creditsSpent: 80 });
    expect(icypeasPhoneCalls.at(-1)).toEqual({ profileUrl: "https://www.linkedin.com/in/ana-ruiz-example" });
    expect(sent.length).toBe(generectCalls);
    expect((await queryRows(db, ws, tableId))[0]!.data).toMatchObject({ phone: "+33600000000", phone_type: "unknown" });
    expect(await providersOf(tableId)).toEqual(["icypeas"]);
    expect(await getBalance(db, ws)).toBe(before - 80);
    icypeasPhone = null;
    await setPlan(db, ws, "free");
  });

  it("charges nothing when Icypeas and Generect both miss", async () => {
    await setPlan(db, ws, "pro");
    const tableId = await newTable();
    const before = await getBalance(db, ws);
    const res = await enrichWith(
      createApp(db, { billing: {} as BillingConfig, credits: { enabled: true }, secretBox, icypeas: icypeasMiss, generect: generectMiss }),
      tableId,
    );
    expect(await res.json()).toMatchObject({ found: { phone: 0 }, notFound: 1, creditsSpent: 0 });
    expect((await queryRows(db, ws, tableId))[0]!.data).toMatchObject({ phone_type: "not_found" });
    expect(await getBalance(db, ws)).toBe(before);
    await setPlan(db, ws, "free");
  });

  it("without a Generect key, Icypeas alone finds phones", async () => {
    await setPlan(db, ws, "pro");
    icypeasPhone = "+33600000000";
    const tableId = await newTable();
    const res = await enrichWith(createApp(db, { billing: {} as BillingConfig, credits: { enabled: true }, secretBox, icypeas: icypeasMiss }), tableId);
    expect(await res.json()).toMatchObject({ found: { phone: 1 }, creditsSpent: 80 });
    icypeasPhone = null;
    const missTable = await newTable();
    const miss = await enrichWith(createApp(db, { billing: {} as BillingConfig, credits: { enabled: true }, secretBox, icypeas: icypeasMiss }), missTable);
    expect(await miss.json()).toMatchObject({ found: { phone: 0 }, notFound: 1, creditsSpent: 0 });
    await setPlan(db, ws, "free");
  });

  it("an own Icypeas key doesn't make Meerko's Generect free", async () => {
    await call("/v1/provider-keys/icypeas", { method: "PUT", body: JSON.stringify({ key: "icy-own-1234" }) });
    const tableId = await newTable();
    const res = await enrich(tableId, ["email"]);
    expect(await res.json()).toMatchObject({ found: { email: 1 }, creditsSpent: 5 });
    await call("/v1/provider-keys/icypeas", { method: "DELETE" });
  });

  it("refuses an own Generect key on Free: own keys are a Pro feature on Cloud", async () => {
    await setPlan(db, ws, "free");
    const res = await call("/v1/provider-keys/generect", { method: "PUT", body: JSON.stringify({ key: "gen-own-5678" }) });
    expect(res.status).toBe(402);
  });

  it("checks an own Generect key on Pro, then runs phones on it without credits", async () => {
    await setPlan(db, ws, "pro");
    const bad = await call("/v1/provider-keys/generect", { method: "PUT", body: JSON.stringify({ key: "bad-key-0000" }) });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toContain("Generect rejected this key");

    const ok = await call("/v1/provider-keys/generect", { method: "PUT", body: JSON.stringify({ key: "gen-own-5678" }) });
    expect(await ok.json()).toEqual({ provider: "generect", last4: "5678" });
    expect(sent.at(-1)).toEqual({ path: "/api/v1/accounts/me/", auth: "Token gen-own-5678" });

    const tableId = await newTable();
    const before = await getBalance(db, ws);
    // Phones stay on the workspace's own key: Meerko's Icypeas isn't asked, even when it would find one.
    icypeasPhone = "+33600000000";
    const icypeasAsked = icypeasPhoneCalls.length;
    const res = await enrich(tableId, ["phone", "email"]);
    icypeasPhone = null;
    expect(await res.json()).toMatchObject({ found: { phone: 1, email: 1 }, creditsSpent: 0 });
    expect(icypeasPhoneCalls.length).toBe(icypeasAsked);
    expect((await queryRows(db, ws, tableId))[0]!.data).toMatchObject({ phone: "+34600111222" });
    expect(sent.at(-1)!.auth).toBe("Token gen-own-5678");
    expect(await getBalance(db, ws)).toBe(before);
  });
});
