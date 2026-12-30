import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb, enrollments, eq, mailboxes, sequences, sql, workspaces, type Db } from "@meerko/db";
import { approveEmails, pendingEmails, setSendingMode } from "./approvals.ts";
import { GMAIL_SCOPES, GoogleOAuth } from "./mail/gmail.ts";
import { runSendTick } from "./sending/sender.ts";
import { SecretBox } from "./provider-keys.ts";
import { createSequence, enrollRows, setSequenceStatus, updateSequence, type SequenceInput, type StepInput } from "./sequences.ts";
import { createTable, insertRows } from "./tables.ts";

const NAME = "reapprove-changed-text-test";
const MON_1030 = new Date("2026-10-05T08:30:00Z");
const DAY_MS = 24 * 60 * 60_000;

// A text changed after it was approved waits for a new approval (#324). Made-up people, fake Gmail.
describe.skipIf(!process.env.DATABASE_URL)("sequences: a changed text is approved again (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  /** A second connection, for what happens at the same moment. */
  const other: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const box = new SecretBox(Buffer.alloc(32, 7).toString("base64"));
  let sent: string[];
  /** Runs while an email is on its way out, before Gmail answers. */
  let whileSending: (() => Promise<void>) | undefined;
  const fetch = (async (url: string, init: RequestInit) => {
    if (url.includes("oauth2.googleapis.com")) return Response.json({ access_token: "a", scope: GMAIL_SCOPES.join(" "), expires_in: 3600 });
    await whileSending?.();
    const raw = Buffer.from(JSON.parse(String(init.body)).raw, "base64url").toString();
    const [head, ...body] = raw.split(/\r?\n\r?\n/);
    const text = body.join("\n\n");
    sent.push(/base64/i.test(head!) ? Buffer.from(text, "base64").toString() : text);
    return Response.json({ id: `g${sent.length}`, threadId: `t${sent.length}` });
  }) as typeof globalThis.fetch;
  const oauth = new GoogleOAuth({ clientId: "c", clientSecret: "s", redirectUri: "http://x/cb", fetch });
  const tick = (now = MON_1030) => runSendTick(db, { box, oauth, publicUrl: "https://example.com", fetch, now: () => now, random: () => 0 });
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const FIRST = { subject: "Hello {{first_name}}", body: "First text" };
  const SECOND = { body: "Second text", delayDays: 1 };
  const THIRD = { body: "Third text", delayDays: 1 };
  const STEPS: StepInput[] = [FIRST, SECOND, THIRD];

  let ws: string;
  let mailboxId: string;
  let seqId: string;

  const clean = () => db.delete(workspaces).where(eq(workspaces.name, NAME));
  /** Each lead's next step, by address, and whether it's approved. */
  const approved = async () => {
    const rows = await db.select().from(enrollments).where(eq(enrollments.sequenceId, seqId)).orderBy(enrollments.email);
    return rows.map((e) => e.approvedStep === e.nextStep);
  };
  const edit = (input: Partial<SequenceInput>) => updateSequence(db, ws, seqId, input);
  const status = (s: "active" | "paused") => setSequenceStatus(db, ws, seqId, s);
  const approveAll = () => approveEmails(db, ws, { sequenceId: seqId });
  /** Three leads, approved, each at the step their number says; the sequence is paused. */
  const atSteps = async () => {
    for (const i of [0, 1, 2]) await db.update(enrollments).set({ nextStep: i }).where(eq(enrollments.email, `p${i}@example.com`));
    await approveAll();
    await status("paused");
    expect(await approved()).toEqual([true, true, true]);
  };

  beforeEach(async () => {
    await clean();
    sent = [];
    whileSending = undefined;
    ws = (await db.insert(workspaces).values({ name: NAME }).returning())[0]!.id;
    mailboxId = (await db.insert(mailboxes).values({ workspaceId: ws, provider: "gmail", email: "me@example.com", encryptedRefreshToken: box.encrypt("rt"), dailyLimit: 50 }).returning())[0]!.id;
    const tableId = (await createTable(db, ws, { name: "leads" })).id;
    await insertRows(db, ws, tableId, [0, 1, 2].map((i) => ({ first_name: `P${i}`, email: `p${i}@example.com` })));
    seqId = (await createSequence(db, ws, { tableId, mailboxIds: [mailboxId], name: "Seq", steps: STEPS })).id;
    await enrollRows(db, ws, seqId, { now: new Date(MON_1030.getTime() - 60_000) });
    await status("active");
  });
  afterAll(clean);

  it("doesn't send the changed text before it's approved again", async () => {
    await approveAll();
    await status("paused");
    expect(await edit({ steps: [{ ...FIRST, body: "Changed text" }, SECOND, THIRD] })).toMatchObject({ waitingAgain: 3 });
    await status("active");
    expect((await tick()).sent).toBe(0);
    expect(sent).toEqual([]);

    const page = await pendingEmails(db, ws, { sequenceId: seqId });
    expect(page.total).toBe(3);
    expect(page.emails[0]!.body).toBe("Changed text");
    expect(await approveEmails(db, ws, { sequenceId: seqId, asOf: page.as_of, total: page.total, textVersion: page.emails[0]!.text_version })).toEqual({ approved: 3 });
    expect((await tick()).sent).toBe(1);
    expect(sent[0]).toContain("Changed text");
  });

  describe("what takes an approval back", () => {
    const cases: [string, StepInput[], boolean[], number][] = [
      ["the text of one step: the leads who get it next", [FIRST, { ...SECOND, body: "New" }, THIRD], [true, false, true], 1],
      ["the first subject: everyone, since follow-ups reply to it", [{ ...FIRST, subject: "New" }, SECOND, THIRD], [false, false, false], 3],
      ["the first text only: not the follow-ups", [{ ...FIRST, body: "New" }, SECOND, THIRD], [false, true, true], 1],
      ["a step added in the middle", [FIRST, { body: "New" }, SECOND, THIRD], [true, false, false], 2],
      ["a step added at the end: nobody", [...STEPS, { body: "New" }], [true, true, true], 0],
      ["steps swapped", [FIRST, THIRD, SECOND], [true, false, false], 2],
      // The third lead has no email left to wait for.
      ["a step removed", [FIRST, THIRD], [true, false, false], 1],
      ["other delays: nobody", [FIRST, { ...SECOND, delayDays: 5 }, { ...THIRD, delayDays: 9 }], [true, true, true], 0],
      ["the same steps again: nobody", STEPS, [true, true, true], 0],
    ];
    it.each(cases)("%s", async (_, steps, kept, waitingAgain) => {
      await atSteps();
      expect(await edit({ steps })).toMatchObject({ waitingAgain });
      expect(await approved()).toEqual(kept);
    });

    it("the name, the window or the mailboxes: nobody", async () => {
      await atSteps();
      expect(await edit({ name: "New", windowStartHour: 8, timezone: "UTC", assignment: "even", mailboxIds: [mailboxId] })).toMatchObject({ name: "New", waitingAgain: 0 });
      expect(await approved()).toEqual([true, true, true]);
    });

    it("doesn't count leads who were not approved or who already stopped", async () => {
      await approveAll();
      await db.update(enrollments).set({ approvedStep: null }).where(eq(enrollments.email, "p0@example.com"));
      await db.update(enrollments).set({ state: "replied" }).where(eq(enrollments.email, "p1@example.com"));
      await status("paused");
      expect(await edit({ steps: [{ ...FIRST, body: "New" }] })).toMatchObject({ waitingAgain: 1 });
    });

    it("a removed step that comes back with another text isn't approved", async () => {
      await atSteps();
      await edit({ steps: [FIRST, SECOND] });
      expect(await edit({ steps: [FIRST, SECOND, { body: "New" }] })).toMatchObject({ waitingAgain: 0 });
      expect(await approved()).toEqual([true, true, false]);
    });
  });

  describe("a workspace that sends on its own", () => {
    beforeEach(() => setSendingMode(db, ws, { sequence_emails: "auto" }));

    it("sends the new text, and nothing waits", async () => {
      await status("paused");
      expect(await edit({ steps: [{ ...FIRST, body: "Changed text" }] })).toMatchObject({ waitingAgain: 0 });
      await status("active");
      expect((await tick()).sent).toBe(1);
      expect(sent[0]).toContain("Changed text");
    });

    it("doesn't keep an old approval for when it approves again", async () => {
      await approveAll();
      await status("paused");
      expect(await edit({ steps: [{ ...FIRST, body: "Changed text" }] })).toMatchObject({ waitingAgain: 0 });
      await setSendingMode(db, ws, { sequence_emails: "approve" });
      await status("active");
      expect((await tick()).sent).toBe(0);
    });
  });

  describe("approving from a list read before the change", () => {
    const change = async (steps: StepInput[] = [{ ...FIRST, body: "Changed text" }, SECOND, THIRD]) => {
      await status("paused");
      await edit({ steps });
      await status("active");
    };

    it("approves nothing of the new text, in any of the three ways, and says so", async () => {
      const { emails, as_of, total } = await pendingEmails(db, ws, { sequenceId: seqId });
      const textVersion = emails[0]!.text_version;
      await change();
      const no = { approved: 0, text_changed: true };
      expect(await approveEmails(db, ws, { sequenceId: seqId, asOf: as_of, total, textVersion })).toEqual(no);
      expect(await approveEmails(db, ws, { enrollmentIds: emails.map((e) => e.enrollment_id), textVersion })).toEqual(no);
      expect(await approveEmails(db, ws, { emails: emails.map((e) => ({ enrollmentId: e.enrollment_id, step: e.step, textVersion: e.text_version })) })).toEqual(no);
      expect(await approved()).toEqual([false, false, false]);
    });

    it("still approves when only the delays changed", async () => {
      const { emails, as_of, total } = await pendingEmails(db, ws, { sequenceId: seqId });
      await change([FIRST, { ...SECOND, delayDays: 7 }, THIRD]);
      expect(await approveEmails(db, ws, { sequenceId: seqId, asOf: as_of, total, textVersion: emails[0]!.text_version })).toEqual({ approved: 3 });
    });

    it("approves the emails of another sequence in the same list", async () => {
      const tableId = (await db.select().from(sequences).where(eq(sequences.id, seqId)))[0]!.tableId;
      const second = (await createSequence(db, ws, { tableId, mailboxIds: [mailboxId], name: "Other", steps: STEPS.slice(0, 2) })).id;
      await enrollRows(db, ws, second);
      await setSequenceStatus(db, ws, second, "active");
      const { emails } = await pendingEmails(db, ws);
      expect(emails).toHaveLength(6);
      await change();
      expect(await approveEmails(db, ws, { emails: emails.map((e) => ({ enrollmentId: e.enrollment_id, step: e.step, textVersion: e.text_version })) })).toEqual({ approved: 3, text_changed: true });
      expect(await approved()).toEqual([false, false, false]);
    });

    it("works as before for a client that doesn't send the version", async () => {
      const { emails } = await pendingEmails(db, ws, { sequenceId: seqId });
      expect(await approveEmails(db, ws, { emails: emails.map((e) => ({ enrollmentId: e.enrollment_id, step: e.step })) })).toEqual({ approved: 3 });
    });
  });

  describe("at the same moment", () => {
    /** Holds a text change open, runs `meanwhile` against it, then lets it through. */
    const duringChange = async <T,>(meanwhile: () => Promise<T>) => {
      let result!: Promise<T>;
      await other.transaction(async (tx) => {
        await updateSequence(tx as unknown as Db, ws, seqId, { steps: [{ ...FIRST, body: "Changed text" }, SECOND, THIRD] });
        result = meanwhile();
        await Promise.race([result, sleep(300)]);
      });
      return result;
    };

    it("an approval that meets an open change waits for it, and doesn't approve the new text", async () => {
      const { emails, as_of, total } = await pendingEmails(db, ws, { sequenceId: seqId });
      await status("paused");
      expect(await duringChange(() => approveEmails(db, ws, { sequenceId: seqId, asOf: as_of, total, textVersion: emails[0]!.text_version }))).toEqual({ approved: 0, text_changed: true });
      expect(await approved()).toEqual([false, false, false]);
    });

    it("a change that meets an open approval waits for it, and takes it back", async () => {
      const { emails } = await pendingEmails(db, ws, { sequenceId: seqId });
      await status("paused");
      let change!: ReturnType<typeof edit>;
      await other.transaction(async (tx) => {
        expect(await approveEmails(tx as unknown as Db, ws, { sequenceId: seqId, textVersion: emails[0]!.text_version })).toEqual({ approved: 3 });
        change = edit({ steps: [{ ...FIRST, body: "Changed text" }, SECOND, THIRD] });
        await Promise.race([change, sleep(300)]);
      });
      expect(await change).toMatchObject({ waitingAgain: 3 });
      expect(await approved()).toEqual([false, false, false]);
    });

    it("a change while an email is going out waits for it: that one has the approved text, the others wait again", async () => {
      await approveAll();
      let change!: ReturnType<typeof edit>;
      whileSending = async () => {
        whileSending = undefined;
        await status("paused");
        change = edit({ steps: [{ ...FIRST, body: "Changed text" }, SECOND, THIRD] });
        await Promise.race([change, sleep(300)]);
      };
      expect((await tick()).sent).toBe(1);
      expect(await change).toMatchObject({ waitingAgain: 2 });
      await status("active");
      expect((await tick(new Date(MON_1030.getTime() + DAY_MS))).sent).toBe(0);
      expect(sent).toHaveLength(1);
      expect(sent[0]).toContain("First text");
    });

    it("the sender passes over a lead whose text is being changed", async () => {
      await approveAll();
      await status("paused");
      // Started again in the same moment, so only the approval can hold it back.
      await other.transaction(async (tx) => {
        await updateSequence(tx as unknown as Db, ws, seqId, { steps: [{ ...FIRST, body: "Changed text" }, SECOND, THIRD] });
        await tx.update(sequences).set({ status: "active" }).where(eq(sequences.id, seqId));
        expect((await tick()).sent).toBe(0);
      });
      expect((await tick()).sent).toBe(0);
      expect(sent).toEqual([]);
    });

    it("a sequence started while its steps are being changed: the change is refused or comes first", async () => {
      await approveAll();
      await status("paused");
      let change!: Promise<unknown>;
      await other.transaction(async (tx) => {
        await tx.execute(sql`update ${sequences} set status = 'active' where id = ${seqId}`);
        change = edit({ steps: [{ ...FIRST, body: "Changed text" }] }).catch((e: Error) => e.message);
        await sleep(200);
      });
      expect(await change).toBe("Pause the sequence before changing its steps");
      expect(await approved()).toEqual([true, true, true]);
    });
  });
});
