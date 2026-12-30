import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb, enrollments, eq, mailboxes, messages, sql, workspaces, type Db } from "@meerko/db";
import { approveEmails, listPendingEmails, pendingEmails } from "./approvals.ts";
import { GMAIL_SCOPES, GoogleOAuth } from "./mail/gmail.ts";
import { runSendTick } from "./sending/sender.ts";
import { SecretBox } from "./provider-keys.ts";
import { createSequence, enrollRows, listSequenceRecipients, sequenceStats, setSequenceStatus } from "./sequences.ts";
import { createTable, insertRows } from "./tables.ts";

const NAME = "approve-what-was-seen-test";
const MON_1030 = new Date("2026-10-05T08:30:00Z");

// Meerko sends only what a person approved, once per address (#298, #301, #302, #312). Made-up people, fake Gmail.
describe.skipIf(!process.env.DATABASE_URL)("sequences: what was approved, once per address (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const box = new SecretBox(Buffer.alloc(32, 7).toString("base64"));
  let sent: string[];
  const fetch = (async (url: string, init: RequestInit) => {
    if (url.includes("oauth2.googleapis.com")) return Response.json({ access_token: "a", scope: GMAIL_SCOPES.join(" "), expires_in: 3600 });
    const raw = Buffer.from(JSON.parse(String(init.body)).raw, "base64url").toString();
    sent.push(raw.match(/^To: (.+)$/m)![1]!.trim());
    return Response.json({ id: `g${sent.length}`, threadId: `t${sent.length}` });
  }) as typeof globalThis.fetch;
  const oauth = new GoogleOAuth({ clientId: "c", clientSecret: "s", redirectUri: "http://x/cb", fetch });
  const tick = (now: Date) => runSendTick(db, { box, oauth, publicUrl: "https://example.com", fetch, now: () => now, random: () => 0 });

  let ws: string;
  let tableId: string;
  let mailboxId: string;
  let seqId: string;

  const clean = () => db.delete(workspaces).where(eq(workspaces.name, NAME));
  const person = (i: number) => ({ first_name: `P${i}`, email: `p${i}@example.com` });
  const people = (from: number, n: number) => Array.from({ length: n }, (_, i) => person(from + i));
  const add = (rows: Record<string, unknown>[], table = tableId) => insertRows(db, ws, table, rows);
  const newSequence = async (name = "Seq") =>
    (
      await createSequence(db, ws, {
        tableId,
        mailboxIds: [mailboxId],
        name,
        steps: [{ subject: "Hello {{first_name}}", body: "Hi {{first_name}}" }, { body: "Again, {{first_name}}", delayDays: 1 }],
      })
    ).id;
  const all = () => db.select().from(enrollments).where(eq(enrollments.sequenceId, seqId)).orderBy(enrollments.createdAt, enrollments.id);
  /** What the sender does to a person after their first email. */
  const pretendSent = async (id: string, at = new Date()) => {
    await db.insert(messages).values({ workspaceId: ws, mailboxId, enrollmentId: id, direction: "out", step: 0, fromEmail: "me@example.com", toEmail: "x@example.com", body: "", sentAt: at });
    await db.update(enrollments).set({ nextStep: 1 }).where(eq(enrollments.id, id));
  };

  beforeEach(async () => {
    await clean();
    sent = [];
    ws = (await db.insert(workspaces).values({ name: NAME }).returning())[0]!.id;
    mailboxId = (await db.insert(mailboxes).values({ workspaceId: ws, provider: "gmail", email: "me@example.com", encryptedRefreshToken: box.encrypt("rt"), dailyLimit: 50 }).returning())[0]!.id;
    tableId = (await createTable(db, ws, { name: "leads" })).id;
    seqId = await newSequence();
  });
  afterAll(clean);

  describe("approving (#298)", () => {
    it("counts everything waiting, past what it lists", async () => {
      await add(people(0, 230));
      await enrollRows(db, ws, seqId);
      await setSequenceStatus(db, ws, seqId, "active");
      const page = await pendingEmails(db, ws, { sequenceId: seqId, limit: 200 });
      expect(page.emails).toHaveLength(200);
      expect(page.total).toBe(230);
    });

    it("leaves people added after the page was drawn waiting", async () => {
      await add(people(0, 230));
      await enrollRows(db, ws, seqId);
      await setSequenceStatus(db, ws, seqId, "active");
      const page = await pendingEmails(db, ws, { sequenceId: seqId, limit: 200 });
      await add(people(500, 3));
      await enrollRows(db, ws, seqId);
      expect(await approveEmails(db, ws, { sequenceId: seqId, asOf: page.as_of, total: page.total })).toEqual({ approved: 230 });
      expect((await listPendingEmails(db, ws, { sequenceId: seqId })).map((e) => e.to).sort()).toEqual(["p500@example.com", "p501@example.com", "p502@example.com"]);
    });

    it("leaves a follow-up that became due after the page was drawn waiting, by sequence and by email", async () => {
      await add(people(0, 3));
      await enrollRows(db, ws, seqId);
      await setSequenceStatus(db, ws, seqId, "active");
      const page = await pendingEmails(db, ws, { sequenceId: seqId });
      const moved = page.emails[0]!.enrollment_id;
      await pretendSent(moved);
      const seen = page.emails.map((e) => ({ enrollmentId: e.enrollment_id, step: e.step }));
      expect(await approveEmails(db, ws, { emails: seen })).toEqual({ approved: 2 });
      await db.update(enrollments).set({ approvedStep: null }).where(eq(enrollments.sequenceId, seqId));
      expect(await approveEmails(db, ws, { sequenceId: seqId, asOf: page.as_of, total: page.total })).toEqual({ approved: 2 });
      expect(await listPendingEmails(db, ws, { sequenceId: seqId })).toMatchObject([{ enrollment_id: moved, step: 2 }]);
    });

    it("never approves more than the number shown, newest left out", async () => {
      await add(people(0, 3));
      await enrollRows(db, ws, seqId);
      await setSequenceStatus(db, ws, seqId, "active");
      const page = await pendingEmails(db, ws, { sequenceId: seqId });
      // An email that was going out while the page was drawn: stamped before the page, but not on it.
      await add([person(9)]);
      await enrollRows(db, ws, seqId);
      const late = (await all()).find((e) => e.email === "p9@example.com")!;
      await pretendSent(late.id, new Date(Date.parse(page.as_of) - 1));
      expect(await approveEmails(db, ws, { sequenceId: seqId, asOf: page.as_of, total: page.total })).toEqual({ approved: 3 });
      expect((await all()).find((e) => e.id === late.id)!.approvedStep).toBeNull();
    });
  });

  describe("one email per address (#301)", () => {
    const twice = [
      { first_name: "Ada", email: "ada@example.com" },
      { first_name: "Ada", email: " ADA@example.com " },
    ];

    it("adds an address once, whatever its capitals and spaces, and counts the rest", async () => {
      await add([...twice, person(1)]);
      const first = await enrollRows(db, ws, seqId);
      expect(first).toMatchObject({ enrolled: 2, skipped: { duplicate: 1 } });
      expect(await enrollRows(db, ws, seqId)).toMatchObject({ enrolled: 0, skipped: { duplicate: 1, already_enrolled: 2 } });
    });

    it("two presses at once add an address once", async () => {
      await add(twice);
      const [a, b] = await Promise.all([enrollRows(db, ws, seqId), enrollRows(db, ws, seqId)]);
      expect(a.enrolled + b.enrolled).toBe(1);
      expect(await all()).toHaveLength(1);
    });

    /** Both rows in the sequence, as they were added before this was fixed. */
    const enrollTwice = async () => {
      const rows = await db.execute<{ id: string }>(sql`select id from table_rows where table_id = ${tableId} order by seq`);
      for (const r of rows) await db.insert(enrollments).values({ sequenceId: seqId, rowId: r.id, email: "ada@example.com", mailboxId, nextSendAt: MON_1030 });
      return all();
    };

    it("asks for and approves one of two copies already in it, and stops the other", async () => {
      await add(twice);
      const [first, copy] = await enrollTwice();
      await setSequenceStatus(db, ws, seqId, "active");
      expect(await pendingEmails(db, ws, { sequenceId: seqId })).toMatchObject({ total: 1, emails: [{ enrollment_id: first!.id }] });
      expect(await approveEmails(db, ws, { enrollmentIds: [first!.id, copy!.id] })).toEqual({ approved: 1 });
      // Even one approved before the fix.
      await db.update(enrollments).set({ approvedStep: 0 }).where(eq(enrollments.id, copy!.id));
      await tick(new Date("2026-10-03T10:00:00Z"));
      expect(await all()).toMatchObject([{ id: first!.id, state: "active" }, { id: copy!.id, state: "stopped" }]);
    });

    it("sends the one copy, and no second first email days later", async () => {
      await add(twice);
      await enrollTwice();
      await db.update(workspaces).set({ approveSequenceEmails: false }).where(eq(workspaces.id, ws));
      await setSequenceStatus(db, ws, seqId, "active");
      for (const m of [0, 10, 20]) await tick(new Date(MON_1030.getTime() + m * 60_000));
      expect(sent).toEqual(["ada@example.com"]);
    });

    it("keeps the copy that was already emailed, and stops both once the person answered", async () => {
      await add(twice);
      const [first, copy] = await enrollTwice();
      await pretendSent(copy!.id);
      await tick(new Date("2026-10-03T10:00:00Z"));
      expect(await all()).toMatchObject([{ id: first!.id, state: "stopped" }, { id: copy!.id, state: "active" }]);

      await db.update(enrollments).set({ state: "active" }).where(eq(enrollments.id, first!.id));
      await db.update(enrollments).set({ state: "replied" }).where(eq(enrollments.id, copy!.id));
      await tick(new Date("2026-10-03T10:00:00Z"));
      expect((await all()).map((e) => e.state)).toEqual(["stopped", "replied"]);
    });

    it("says who is in another sequence or has answered one, and adds them all the same", async () => {
      await add(people(0, 3));
      const other = await newSequence("Other");
      await enrollRows(db, ws, other);
      await db.update(enrollments).set({ state: "replied" }).where(eq(enrollments.email, "p0@example.com"));
      expect(await enrollRows(db, ws, seqId)).toMatchObject({ enrolled: 3, notices: { in_other_sequence: 2, answered_before: 1 } });
    });
  });

  describe("adding a big table (#302)", () => {
    it("starts after the people already in it, says how many are left, and finishes", async () => {
      // People without an email first: they must not use up the limit either.
      await add([...Array.from({ length: 12 }, (_, i) => ({ first_name: `N${i}` })), ...people(0, 25)]);
      expect(await enrollRows(db, ws, seqId, { limit: 10 })).toMatchObject({ enrolled: 10, left: 15, skipped: { no_email: 12, already_enrolled: 0 } });
      expect(await enrollRows(db, ws, seqId, { limit: 10 })).toMatchObject({ enrolled: 10, left: 5, skipped: { already_enrolled: 10 } });
      expect(await enrollRows(db, ws, seqId, { limit: 10 })).toMatchObject({ enrolled: 5, left: 0 });
      expect((await sequenceStats(db, ws, seqId)).enrolled).toBe(25);
      expect(await listSequenceRecipients(db, ws, seqId)).toHaveLength(25);
    });
  });

  describe("whether anything can go out (#303, #312)", () => {
    const activity = async () => {
      const s = await sequenceStats(db, ws, seqId);
      return [s.activity, s.waitingApproval];
    };

    it("says what an active sequence is waiting for", async () => {
      expect(await activity()).toEqual(["draft", 0]);
      await add(people(0, 2));
      await enrollRows(db, ws, seqId);
      expect(await activity()).toEqual(["draft", 0]);
      await setSequenceStatus(db, ws, seqId, "active");
      expect(await activity()).toEqual(["waiting_approval", 2]);

      const [first] = await all();
      await approveEmails(db, ws, { enrollmentIds: [first!.id] });
      expect(await activity()).toEqual(["sending", 1]);

      await db.update(mailboxes).set({ heldAt: new Date(), holdReason: "bounces", holdDetail: "x" }).where(eq(mailboxes.id, mailboxId));
      expect(await activity()).toEqual(["mailbox_paused", 1]);
      await db.update(mailboxes).set({ heldAt: null, holdReason: null, status: "error" }).where(eq(mailboxes.id, mailboxId));
      expect(await activity()).toEqual(["mailbox_lost", 1]);

      await db.update(enrollments).set({ state: "completed" }).where(eq(enrollments.sequenceId, seqId));
      expect(await activity()).toEqual(["nothing_to_send", 0]);
      await setSequenceStatus(db, ws, seqId, "paused");
      expect(await activity()).toEqual(["paused", 0]);
    });

    it("is stopped when everyone left is on the paused mailbox, even with another one working", async () => {
      await add(people(0, 2));
      await enrollRows(db, ws, seqId);
      await setSequenceStatus(db, ws, seqId, "active");
      await approveEmails(db, ws, { sequenceId: seqId });
      const [second] = await db.insert(mailboxes).values({ workspaceId: ws, provider: "gmail", email: "two@example.com", encryptedRefreshToken: "x" }).returning();
      await db.execute(sql`insert into sequence_mailboxes (sequence_id, mailbox_id) values (${seqId}, ${second!.id})`);
      await db.update(mailboxes).set({ heldAt: new Date(), holdReason: "bounces", holdDetail: "x" }).where(eq(mailboxes.id, mailboxId));
      expect((await activity())[0]).toBe("mailbox_paused");
    });
  });
});
