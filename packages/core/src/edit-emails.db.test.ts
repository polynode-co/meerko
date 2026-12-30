import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb, enrollments, eq, mailboxes, sequences, sql, tableRows, workspaces, type Db } from "@meerko/db";
import { approveEmails, editEmail, pendingEmails, refuseEmail, restoreEmail, setSendingMode } from "./approvals.ts";
import { GMAIL_SCOPES, GoogleOAuth } from "./mail/gmail.ts";
import { runSendTick, unsubscribe } from "./sending/sender.ts";
import { SecretBox } from "./provider-keys.ts";
import { checkSequenceUpdate, createSequence, enrollRows, getSequence, listSequenceRecipients, sequenceStats, setSequenceStatus, updateSequence, type StepInput } from "./sequences.ts";
import { createTable, insertRows, updateRows } from "./tables.ts";

const NAME = "edit-emails-test";
const MON_1030 = new Date("2026-10-05T08:30:00Z");
const DAY_MS = 24 * 60 * 60_000;

// Editing or refusing one person's email, and a lead that changes after the approval (#332). Made-up people, fake Gmail.
describe.skipIf(!process.env.DATABASE_URL)("sequences: edit or refuse an email before it goes (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  /** A second connection, for what happens at the same moment. */
  const other: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const box = new SecretBox(Buffer.alloc(32, 7).toString("base64"));
  let sent: { to: string; subject: string; text: string }[];
  /** Runs while an email is on its way out, before Gmail answers. */
  let whileSending: (() => Promise<void>) | undefined;
  const fetch = (async (url: string, init: RequestInit) => {
    if (url.includes("oauth2.googleapis.com")) return Response.json({ access_token: "a", scope: GMAIL_SCOPES.join(" "), expires_in: 3600 });
    await whileSending?.();
    const raw = Buffer.from(JSON.parse(String(init.body)).raw, "base64url").toString();
    const [head, ...body] = raw.split("\r\n\r\n");
    const header = (name: string) => head!.match(new RegExp(`^${name}: (.+)$`, "m"))![1]!.trim();
    sent.push({ to: header("To"), subject: header("Subject"), text: Buffer.from(body.join(""), "base64").toString().replace(/\r\n/g, "\n") });
    return Response.json({ id: `g${sent.length}`, threadId: `t${sent.length}` });
  }) as typeof globalThis.fetch;
  const oauth = new GoogleOAuth({ clientId: "c", clientSecret: "s", redirectUri: "http://x/cb", fetch });
  const tick = (days = 0) => runSendTick(db, { box, oauth, publicUrl: "https://example.com", fetch, now: () => new Date(MON_1030.getTime() + days * DAY_MS), random: () => 0 });
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const FIRST = { subject: "Hello {{first_name}}", body: "Hi {{first_name}}, first text" };
  const SECOND = { body: "Second text", delayDays: 1 };
  const STEPS: StepInput[] = [FIRST, SECOND];

  let ws: string;
  let tableId: string;
  let seqId: string;

  const clean = () => db.delete(workspaces).where(eq(workspaces.name, NAME));
  const lead = async (i: number) => (await db.select().from(enrollments).where(sql`${enrollments.sequenceId} = ${seqId} and ${enrollments.email} = ${`p${i}@example.com`}`))[0]!;
  const page = () => pendingEmails(db, ws, { sequenceId: seqId });
  /** Whose emails wait: "02" is p0 and p2. */
  const waiting = async () => (await page()).emails.map((e) => e.to[1]).sort().join("");
  const mailOf = async (i: number) => (await page()).emails.find((e) => e.to === `p${i}@example.com`)!;
  const status = (s: "active" | "paused") => setSequenceStatus(db, ws, seqId, s);
  const approveAll = () => approveEmails(db, ws, { sequenceId: seqId });
  const approveSeen = (e: { enrollment_id: string; step: number; text_version: string }) => approveEmails(db, ws, { emails: [{ enrollmentId: e.enrollment_id, step: e.step, textVersion: e.text_version }] });
  const setData = async (i: number, data: Record<string, unknown>, on = db) => updateRows(on, ws, tableId, [{ id: (await lead(i)).rowId, data }]);
  /** Edits a person's waiting email as it is now. */
  const edit = async (i: number, input: { subject?: string; body: string }) => {
    const e = await mailOf(i);
    return editEmail(db, ws, e.enrollment_id, { step: e.step, textVersion: e.text_version, ...input });
  };
  /** Holds a change open in another connection, runs `meanwhile` against it, then lets it through. */
  const during = async <T,>(change: (tx: Db) => Promise<unknown>, meanwhile: () => Promise<T>) => {
    let result!: Promise<T>;
    await other.transaction(async (tx) => {
      await change(tx as unknown as Db);
      result = meanwhile();
      await Promise.race([result.catch(() => {}), sleep(300)]);
    });
    return result;
  };
  /** Starts `change` while an email is going out, and lets the email go once the change has had time to get in. */
  const whileGoingOut = async <T,>(change: () => Promise<T>) => {
    let result!: Promise<T>;
    whileSending = async () => {
      whileSending = undefined;
      result = change();
      await Promise.race([result.catch(() => {}), sleep(300)]);
    };
    expect((await tick()).sent).toBe(1);
    return result;
  };

  beforeEach(async () => {
    await clean();
    sent = [];
    whileSending = undefined;
    ws = (await db.insert(workspaces).values({ name: NAME }).returning())[0]!.id;
    const mailboxId = (await db.insert(mailboxes).values({ workspaceId: ws, provider: "gmail", email: "me@example.com", encryptedRefreshToken: box.encrypt("rt"), dailyLimit: 50 }).returning())[0]!.id;
    tableId = (await createTable(db, ws, { name: "leads" })).id;
    await insertRows(db, ws, tableId, [0, 1, 2].map((i) => ({ first_name: `P${i}`, email: `p${i}@example.com`, city: "Vigo" })));
    seqId = (await createSequence(db, ws, { tableId, mailboxIds: [mailboxId], name: "Seq", steps: STEPS })).id;
    await enrollRows(db, ws, seqId, { now: new Date(MON_1030.getTime() - 60_000) });
    // Due one after the other, so a tick takes p0 first.
    await db.update(enrollments).set({ nextSendAt: sql`${enrollments.nextSendAt} + (substr(${enrollments.email}, 2, 1) || ' seconds')::interval` }).where(eq(enrollments.sequenceId, seqId));
    await status("active");
  });
  afterAll(clean);

  describe("at the same moment", () => {
    const EDIT = { subject: "Edited subject", body: "Edited text" };

    it("an approval that meets an open edit waits for it, and doesn't approve the edited text", async () => {
      const old = await mailOf(0);
      expect(await during((tx) => editEmail(tx, ws, old.enrollment_id, { step: 1, textVersion: old.text_version, ...EDIT }), () => approveSeen(old))).toEqual({ approved: 0, text_changed: true });
      expect(await waiting()).toBe("012");
    });

    it("approving everyone from the old list during an open edit leaves the edited one waiting", async () => {
      const list = await page();
      const old = list.emails.find((e) => e.to === "p0@example.com")!;
      const all = () => approveEmails(db, ws, { sequenceId: seqId, asOf: list.as_of, total: list.total, textVersion: old.text_version });
      expect(await during((tx) => editEmail(tx, ws, old.enrollment_id, { step: 1, textVersion: old.text_version, ...EDIT }), all)).toEqual({ approved: 2, text_changed: true });
      expect(await waiting()).toBe("0");
    });

    it("an edit that meets an open approval waits for it, and takes it back", async () => {
      const old = await mailOf(0);
      await during((tx) => approveEmails(tx, ws, { sequenceId: seqId }), () => editEmail(db, ws, old.enrollment_id, { step: 1, textVersion: old.text_version, ...EDIT }));
      expect(await waiting()).toBe("0");
      expect((await tick()).sent).toBe(1);
      expect(sent[0]!.to).toBe("p1@example.com");
    });

    it("an edit while that email is going out is refused: the approved text went", async () => {
      const old = await mailOf(0);
      await approveAll();
      await expect(whileGoingOut(() => editEmail(db, ws, old.enrollment_id, { step: 1, textVersion: old.text_version, ...EDIT }))).rejects.toThrow("already went out");
      expect(sent).toMatchObject([{ to: "p0@example.com", subject: "Hello P0" }]);
      expect(await lead(0)).toMatchObject({ nextStep: 1, editedBody: null, editedSubject: null });
    });

    it("the sender passes over an email that is being edited", async () => {
      const old = await mailOf(0);
      await approveSeen(old);
      expect((await during((tx) => editEmail(tx, ws, old.enrollment_id, { step: 1, textVersion: old.text_version, ...EDIT }), () => tick())).sent).toBe(0);
      expect((await tick()).sent).toBe(0);
    });

    it("two edits from the same page: the second one is told", async () => {
      const old = await mailOf(0);
      const save = (on: Db, body: string) => editEmail(on, ws, old.enrollment_id, { step: 1, textVersion: old.text_version, subject: "S", body });
      await expect(during((tx) => save(tx, "One"), () => save(db, "Two"))).rejects.toThrow("changed after you read it");
      expect((await mailOf(0)).body).toBe("One");
    });

    it("an approval that meets an open refusal doesn't approve it", async () => {
      const { enrollment_id } = await mailOf(0);
      expect(await during((tx) => refuseEmail(tx, ws, enrollment_id, { step: 1 }), approveAll)).toEqual({ approved: 2 });
      expect(await lead(0)).toMatchObject({ state: "stopped", approvedStep: null, approvedText: null });
    });

    it("a refusal that meets an open approval wins", async () => {
      const { enrollment_id } = await mailOf(0);
      await during((tx) => approveEmails(tx, ws, { sequenceId: seqId }), () => refuseEmail(db, ws, enrollment_id, { step: 1 }));
      expect((await tick()).sent).toBe(1);
      expect(sent[0]!.to).toBe("p1@example.com");
    });

    it("a refusal while that email is going out says it already went, and doesn't stop the rest unasked", async () => {
      const { enrollment_id } = await mailOf(0);
      await approveAll();
      await expect(whileGoingOut(() => refuseEmail(db, ws, enrollment_id, { step: 1 }))).rejects.toThrow("already went out");
      expect(await lead(0)).toMatchObject({ state: "active", nextStep: 1 });
    });

    it("the sender passes over an email that is being refused", async () => {
      const mail = await mailOf(0);
      await approveSeen(mail);
      expect((await during((tx) => refuseEmail(tx, ws, mail.enrollment_id), () => tick())).sent).toBe(0);
      expect((await tick()).sent).toBe(0);
    });

    it("an approval that meets a lead being changed waits, and doesn't approve the new email", async () => {
      const list = await page();
      const old = list.emails.find((e) => e.to === "p0@example.com")!;
      expect(await during((tx) => setData(0, { first_name: "New" }, tx), () => approveSeen(old))).toEqual({ approved: 0, text_changed: true });
      expect(await approveEmails(db, ws, { sequenceId: seqId, asOf: list.as_of, total: list.total })).toEqual({ approved: 2, text_changed: true });
      expect(await waiting()).toBe("0");
    });

    it("a list read while a lead is being changed can't approve a change it doesn't show", async () => {
      const list = await during((tx) => setData(0, { first_name: "New" }, tx), page);
      const shown = list.emails.find((e) => e.to === "p0@example.com")!;
      const { approved } = await approveEmails(db, ws, { sequenceId: seqId, asOf: list.as_of, total: list.total, textVersion: shown.text_version });
      expect(approved).toBe(shown.subject === "Hello New" ? 3 : 2);
    });

    it("a lead that changes while an approval is open waits again", async () => {
      await during((tx) => approveEmails(tx, ws, { sequenceId: seqId }), () => setData(0, { first_name: "New" }));
      expect(await waiting()).toBe("0");
    });

    it("a lead that changes while its email goes out: the approved text goes, and the follow-up has the new data", async () => {
      await approveAll();
      await whileGoingOut(() => setData(0, { first_name: "New" }));
      expect(sent).toMatchObject([{ to: "p0@example.com", subject: "Hello P0" }]);
      expect(await mailOf(0)).toMatchObject({ step: 2, subject: "Re: Hello New" });
    });

    it("the sender passes over a lead that is being changed", async () => {
      await approveSeen(await mailOf(0));
      expect((await during((tx) => setData(0, { first_name: "New" }, tx), () => tick())).sent).toBe(0);
      expect((await tick()).sent).toBe(0);
    });

    it("an undo that meets an unsubscribe doesn't bring the person back", async () => {
      const { enrollment_id } = await mailOf(0);
      await refuseEmail(db, ws, enrollment_id);
      await expect(during((tx) => unsubscribe(tx, ws, "p0@example.com"), () => restoreEmail(db, ws, enrollment_id))).rejects.toThrow("unsubscribed");
      expect(await lead(0)).toMatchObject({ state: "unsubscribed" });
    });

    it("a change of steps that meets an open edit keeps the edit", async () => {
      const old = await mailOf(0);
      await during((tx) => editEmail(tx, ws, old.enrollment_id, { step: 1, textVersion: old.text_version, ...EDIT }), async () => {
        await status("paused");
        await updateSequence(db, ws, seqId, { steps: [{ subject: "Other", body: "Other text" }, SECOND] });
        await status("active");
      });
      expect(await mailOf(0)).toMatchObject(EDIT);
      expect(await mailOf(1)).toMatchObject({ subject: "Other", body: "Other text" });
    });
  });

  describe("editing", () => {
    it("leaves it waiting, then sends exactly the edited text with the usual unsubscribe line, and follow-ups reply to its subject", async () => {
      const body = "Hello,\n\n  Two spaces & <tags> stay.\n";
      const saved = await edit(0, { subject: "Café with you?", body });
      expect(saved).toMatchObject({ subject: "Café with you?", body, edited: true });
      expect((await tick()).sent).toBe(0);
      expect(await approveSeen(saved)).toEqual({ approved: 1 });
      expect((await tick()).sent).toBe(1);
      expect(Buffer.from(sent[0]!.subject.split("?")[3]!, "base64").toString()).toBe("Café with you?");
      const [text, unsubscribeLine] = sent[0]!.text.split("\n\n--\n");
      expect(text).toBe(body);
      expect(unsubscribeLine).toMatch(/^If you'd rather not hear from me again: https:\/\/example\.com\/u\//);

      const next = await mailOf(0);
      expect(next).toMatchObject({ step: 2, subject: "Re: Café with you?", body: "Second text", edited: false });
      expect((await tick(2)).sent).toBe(0);
      await approveSeen(next);
      expect((await tick(2)).sent).toBe(1);
      expect(sent[1]!.text).toContain("Second text");
    });

    it("takes back an approval, and the page from before the edit can't approve it", async () => {
      const old = await page();
      const mail = old.emails.find((e) => e.to === "p0@example.com")!;
      await approveAll();
      await editEmail(db, ws, mail.enrollment_id, { step: 1, textVersion: mail.text_version, subject: "S", body: "Edited" });
      const no = { approved: 0, text_changed: true };
      expect(await approveSeen(mail)).toEqual(no);
      expect(await approveEmails(db, ws, { enrollmentIds: [mail.enrollment_id], textVersion: mail.text_version })).toEqual(no);
      expect(await approveEmails(db, ws, { sequenceId: seqId, asOf: old.as_of, total: old.total, textVersion: mail.text_version })).toEqual(no);
      expect((await tick()).sent).toBe(1);
      expect(sent[0]!.to).toBe("p1@example.com");
    });

    it("saving the same text again changes nothing", async () => {
      const mail = await mailOf(0);
      await approveAll();
      expect(await editEmail(db, ws, mail.enrollment_id, { step: 1, textVersion: mail.text_version, subject: mail.subject, body: mail.body })).toMatchObject({ edited: false });
      expect(await waiting()).toBe("");
    });

    it("refuses an empty text, a placeholder, another subject for a follow-up, and a workspace that sends on its own", async () => {
      await expect(edit(0, { subject: "S", body: "  " })).rejects.toThrow("needs a text");
      await expect(edit(0, { subject: " ", body: "Text" })).rejects.toThrow("needs a subject");
      await expect(edit(0, { subject: "S", body: "Hi {{first_name}}" })).rejects.toThrow("{{first_name}}");
      await db.update(enrollments).set({ nextStep: 1 }).where(eq(enrollments.email, "p1@example.com"));
      await expect(edit(1, { subject: "Another", body: "Text" })).rejects.toThrow("subject");
      expect(await edit(1, { body: "My follow-up" })).toMatchObject({ subject: "Re: Hello P1", body: "My follow-up" });
      const mail = await mailOf(0);
      await setSendingMode(db, ws, { sequence_emails: "auto" });
      await expect(editEmail(db, ws, mail.enrollment_id, { step: 1, textVersion: mail.text_version, subject: "S", body: "T" })).rejects.toThrow("on its own");
    });

    it("isn't found from another workspace", async () => {
      const mail = await mailOf(0);
      const [stranger] = await db.insert(workspaces).values({ name: NAME }).returning();
      await expect(editEmail(db, stranger!.id, mail.enrollment_id, { step: 1, textVersion: mail.text_version, subject: "S", body: "T" })).rejects.toThrow("not found");
      await expect(refuseEmail(db, stranger!.id, mail.enrollment_id)).rejects.toThrow("not found");
      await expect(restoreEmail(db, stranger!.id, mail.enrollment_id)).rejects.toThrow("not found");
    });
  });

  describe("Don't send", () => {
    it("stops that person only, says why, and can be undone: then it waits for approval, due when it was", async () => {
      await approveAll();
      const before = await lead(0);
      await refuseEmail(db, ws, before.id, { step: 1 });
      expect((await listSequenceRecipients(db, ws, seqId)).find((r) => r.enrollmentId === before.id)).toMatchObject({ state: "stopped", refused: true, lastError: "You chose not to send" });
      expect((await sequenceStats(db, ws, seqId)).remaining).toBe(2);
      await tick();
      expect(sent.map((s) => s.to)).toEqual(["p1@example.com"]);

      await restoreEmail(db, ws, before.id);
      expect((await tick(1)).sent).toBe(1);
      expect((await tick(2)).sent).toBe(0);
      expect(sent.map((s) => s.to)).toEqual(["p1@example.com", "p2@example.com"]);
      const back = await mailOf(0);
      expect(back.send_at).toBe(before.nextSendAt!.toISOString());
      expect(await approveSeen(back)).toEqual({ approved: 1 });
      expect((await tick(2)).sent).toBe(1);
      expect(sent[2]!.to).toBe("p0@example.com");
    });

    it("undone in a workspace that sends on its own, it still waits, and is listed", async () => {
      await setSendingMode(db, ws, { sequence_emails: "auto" });
      const { id } = await lead(0);
      await refuseEmail(db, ws, id);
      await restoreEmail(db, ws, id);
      expect(await waiting()).toBe("0");
      expect(await sequenceStats(db, ws, seqId)).toMatchObject({ waitingApproval: 1 });
      for (const d of [0, 1, 2]) await tick(d);
      expect(sent.map((s) => s.to)).not.toContain("p0@example.com");
      await approveSeen(await mailOf(0));
      await tick(3);
      expect(sent.map((s) => s.to)).toContain("p0@example.com");
    });

    it("undone after a list was read, that list doesn't approve it", async () => {
      const { id } = await lead(0);
      await refuseEmail(db, ws, id);
      const list = await page();
      await restoreEmail(db, ws, id);
      expect(await approveEmails(db, ws, { sequenceId: seqId, asOf: list.as_of, total: 3 })).toEqual({ approved: 2, text_changed: true });
      expect(await waiting()).toBe("0");
    });

    it("keeps an edit through a refusal and its undo", async () => {
      await edit(0, { subject: "S", body: "Edited" });
      const { id } = await lead(0);
      await refuseEmail(db, ws, id);
      await restoreEmail(db, ws, id);
      expect(await mailOf(0)).toMatchObject({ subject: "S", body: "Edited", edited: true });
    });

    it("twice is once, and only a refusal can be undone", async () => {
      const { id } = await lead(0);
      await refuseEmail(db, ws, id);
      await refuseEmail(db, ws, id, { step: 1 });
      await restoreEmail(db, ws, id);
      await expect(restoreEmail(db, ws, id)).rejects.toThrow("isn't stopped");
      await db.update(enrollments).set({ state: "completed" }).where(eq(enrollments.id, id));
      await expect(refuseEmail(db, ws, id)).rejects.toThrow("no email left");
    });
  });

  describe("a lead that changes after the approval", () => {
    it("waits again when its email changes, and not when it doesn't", async () => {
      await approveAll();
      await setData(0, { first_name: "New" });
      await setData(1, { city: "Lugo", first_name: "P1" });
      expect(await waiting()).toBe("0");
      expect((await tick()).sent).toBe(1);
      expect(sent[0]!.to).toBe("p1@example.com");
      await approveSeen(await mailOf(0));
      await tick(1);
      expect(sent[1]).toMatchObject({ to: "p0@example.com", subject: "Hello New" });
    });

    it("also for an approval from before the update, which otherwise stays valid", async () => {
      await db.update(enrollments).set({ approvedStep: 0 }).where(eq(enrollments.sequenceId, seqId));
      expect(await waiting()).toBe("");
      await setData(0, { first_name: "New" });
      expect(await waiting()).toBe("0");
      expect((await tick()).sent).toBe(1);
      expect(sent[0]!.to).toBe("p1@example.com");
    });

    it("an email edited for the person doesn't depend on their data", async () => {
      await edit(0, { subject: "S", body: "Edited" });
      await approveAll();
      await setData(0, { first_name: "New" });
      expect(await waiting()).toBe("");
    });

    it("the sender itself stops an email that isn't the approved one, however it changed", async () => {
      await approveAll();
      // What an older version of the API does: it writes the row and nothing else.
      await db.update(tableRows).set({ data: sql`${tableRows.data} || '{"first_name":"New"}'` }).where(eq(tableRows.id, (await lead(0)).rowId));
      expect((await tick()).sent).toBe(0);
      expect(sent).toEqual([]);
      expect(await waiting()).toBe("0");
    });
  });

  describe("changing the sequence", () => {
    const NEW: StepInput[] = [{ subject: "New subject", body: "New text" }, SECOND];

    it("keeps an email edited for one person, and its approval", async () => {
      await edit(0, { subject: "S", body: "Edited" });
      await approveAll();
      await status("paused");
      expect(await checkSequenceUpdate(db, ws, seqId, { steps: NEW })).toEqual({ waitingAgain: 2 });
      expect(await updateSequence(db, ws, seqId, { steps: NEW })).toMatchObject({ waitingAgain: 2 });
      await status("active");
      expect(await waiting()).toBe("12");
      expect((await tick()).sent).toBe(1);
      expect(sent[0]).toMatchObject({ to: "p0@example.com", subject: "S" });
    });

    it("an edited follow-up waits again when the subject it replies to changes, and keeps its text", async () => {
      await db.update(enrollments).set({ nextStep: 1 }).where(eq(enrollments.email, "p0@example.com"));
      await edit(0, { body: "My follow-up" });
      await approveAll();
      await status("paused");
      expect(await updateSequence(db, ws, seqId, { steps: NEW })).toMatchObject({ waitingAgain: 3 });
      await status("active");
      expect(await mailOf(0)).toMatchObject({ subject: "Re: New subject", body: "My follow-up" });
    });

    it("counting first changes nothing", async () => {
      await approveAll();
      await status("paused");
      expect(await checkSequenceUpdate(db, ws, seqId, { steps: NEW })).toEqual({ waitingAgain: 3 });
      expect((await getSequence(db, ws, seqId)).steps[0]!.body).toBe(FIRST.body);
      await status("active");
      expect(await waiting()).toBe("");
      expect((await tick()).sent).toBe(1);
      expect(sent[0]!.subject).toBe("Hello P0");
    });

    it("refuses to save over steps that changed since they were read, delays included", async () => {
      await status("paused");
      const read = await getSequence(db, ws, seqId);
      await updateSequence(db, ws, seqId, { steps: [FIRST, { ...SECOND, delayDays: 9 }], stepsVersion: read.stepsVersion });
      await expect(updateSequence(db, ws, seqId, { steps: NEW, stepsVersion: read.stepsVersion })).rejects.toThrow("changed");
    });
  });

  describe("an older version of Meerko still running on the new database", () => {
    /** Its sender took a due email when the step approved was the next one. */
    const oldSends = async () => {
      const rows = await db
        .select({ email: enrollments.email })
        .from(enrollments)
        .innerJoin(sequences, eq(sequences.id, enrollments.sequenceId))
        .where(sql`${enrollments.sequenceId} = ${seqId} and ${enrollments.state} = 'active' and ${enrollments.nextSendAt} <= ${MON_1030.toISOString()}::timestamptz and ${enrollments.approvedStep} = ${enrollments.nextStep}`);
      return rows.map((r) => r.email[1]).sort().join("");
    };

    it("never sends the sequence's text in place of an edited, approved email", async () => {
      await edit(0, { subject: "S", body: "Edited" });
      await approveAll();
      expect(await oldSends()).toBe("12");
    });

    it("never sends a refused email, nor one put back that nobody approved here", async () => {
      const { id } = await lead(0);
      await refuseEmail(db, ws, id);
      expect(await oldSends()).toBe("");
      await restoreEmail(db, ws, id);
      // Its own approval only sets the step.
      await db.update(enrollments).set({ approvedStep: 0 }).where(eq(enrollments.id, id));
      expect(await oldSends()).toBe("");
      expect(await waiting()).toBe("012");
    });

    it("an approval it gives to an edited email doesn't count: it showed another text", async () => {
      await edit(0, { subject: "S", body: "Edited" });
      await db.update(enrollments).set({ approvedStep: 0 }).where(eq(enrollments.sequenceId, seqId));
      expect(await waiting()).toBe("0");
      expect((await tick()).sent).toBe(1);
      expect(sent[0]!.to).toBe("p1@example.com");
    });
  });
});
