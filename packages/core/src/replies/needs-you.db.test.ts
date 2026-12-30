import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, eq, mailboxes, messages, workspaces, type Db } from "@meerko/db";
import { discardDraft, draftReply } from "./drafts.ts";
import { classifyReply, listReplies, listRepliesPage } from "./replies.ts";

describe.skipIf(!process.env.DATABASE_URL)("Needs you (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  let ws: string;
  const add = async (from: string, o: Partial<typeof messages.$inferInsert> = {}) =>
    (await db.insert(messages).values({ workspaceId: ws, direction: "in", fromEmail: from, toEmail: "me@meerko.test", subject: "Re: hi", body: "Tell me more", ...o }).returning())[0]!.id;
  const reply = (from: string) => add(from);
  const needs = async () => (await listReplies(db, ws, { needsYou: true })).map((r) => r.from).sort();

  beforeEach(async () => {
    ws = (await db.insert(workspaces).values({ name: "needs-you-test" }).returning())[0]!.id;
  });
  afterEach(async () => {
    await db.delete(workspaces).where(eq(workspaces.id, ws));
  });

  it("keeps a labelled reply until it's answered or marked as done (#305)", async () => {
    const fresh = await reply("fresh@a.example");
    const drafted = await reply("drafted@a.example");
    const labelled = await reply("labelled@a.example");
    await classifyReply(db, ws, drafted, "question");
    const draft = await draftReply(db, ws, drafted, "Happy to.");
    await classifyReply(db, ws, labelled, "interested");

    const everyone = ["drafted@a.example", "fresh@a.example", "labelled@a.example"];
    expect(await needs()).toEqual(everyone);
    // The default (what the agent reads) still lists only unclassified replies.
    expect((await listReplies(db, ws)).map((r) => r.id)).toEqual([fresh]);

    // Without its draft the reply still has no answer.
    await discardDraft(db, ws, draft.id);
    expect(await needs()).toEqual(everyone);

    await classifyReply(db, ws, labelled, "interested", true);
    expect(await needs()).toEqual(["drafted@a.example", "fresh@a.example"]);
  });

  it("never lists replies that need no answer", async () => {
    for (const intent of ["bounce", "out_of_office", "unsubscribe"]) await add(`${intent}@a.example`, { intent });
    expect(await needs()).toEqual([]);
    expect((await listRepliesPage(db, ws, { needsYou: true })).conversations).toBe(0);
  });

  it("treats the earlier replies of an answered conversation as answered, and a later one as new", async () => {
    const [box] = await db.insert(mailboxes).values({ workspaceId: ws, provider: "gmail", email: "me@meerko.test", encryptedRefreshToken: "x" }).returning();
    const thread = { mailboxId: box!.id, gmailThreadId: "t1" };
    await add("ana@a.example", { ...thread, intent: "question", sentAt: new Date("2026-11-01T10:00:00Z") });
    await add("ana@a.example", { ...thread, sentAt: new Date("2026-11-01T11:00:00Z") });
    const page = () => listRepliesPage(db, ws, { needsYou: true });
    expect(await page()).toMatchObject({ replies: [{}, {}], conversations: 1 });

    // A sequence email that went out before the reply was noticed isn't an answer; one written by hand is.
    const out = { ...thread, workspaceId: ws, direction: "out" as const, fromEmail: "me@meerko.test", toEmail: "ana@a.example", body: "Hi" };
    await db.insert(messages).values({ ...out, step: 1, sentAt: new Date("2026-11-01T11:01:00Z") });
    expect((await page()).conversations).toBe(1);
    await db.insert(messages).values({ ...out, sentAt: new Date("2026-11-01T12:00:00Z") });
    expect(await page()).toMatchObject({ replies: [], conversations: 0 });

    const last = await add("ana@a.example", { ...thread, sentAt: new Date("2026-11-01T13:00:00Z") });
    expect((await page()).replies.map((r) => r.id)).toEqual([last]);
  });

  it("marks the earlier replies of the conversation as done too, and no later one", async () => {
    const [box] = await db.insert(mailboxes).values({ workspaceId: ws, provider: "gmail", email: "me@meerko.test", encryptedRefreshToken: "x" }).returning();
    const thread = { mailboxId: box!.id, gmailThreadId: "t1" };
    await add("ana@a.example", { ...thread, sentAt: new Date("2026-11-01T10:00:00Z") });
    const second = await add("ana@a.example", { ...thread, sentAt: new Date("2026-11-01T11:00:00Z") });
    const third = await add("ana@a.example", { ...thread, sentAt: new Date("2026-11-01T12:00:00Z") });
    await reply("other@a.example");
    await classifyReply(db, ws, second, "not_now", true);
    expect((await listReplies(db, ws, { needsYou: true })).map((r) => r.id)).toContain(third);
    expect(await needs()).toEqual(["ana@a.example", "other@a.example"]);
  });

  it("pages back through every reply, and counts all the conversations (#313)", async () => {
    // Several in the same instant: the cursor neither skips nor repeats one.
    const ids: string[] = [];
    for (let i = 0; i < 7; i++) ids.push(await add(`p${i}@a.example`, { sentAt: new Date(Date.UTC(2026, 10, 1, 10, Math.floor(i / 3))) }));
    const seen: string[] = [];
    let before: string | undefined;
    for (let n = 0; n < 5; n++) {
      const page = await listRepliesPage(db, ws, { needsYou: true, limit: 3, before });
      expect(page.conversations).toBe(7);
      seen.push(...page.replies.map((r) => r.id));
      if (!page.next) break;
      before = page.next;
    }
    expect(seen).toHaveLength(7);
    expect(new Set(seen)).toEqual(new Set(ids));
  });

  it("lists only automatic replies when asked (#313)", async () => {
    await reply("person@a.example");
    for (const intent of ["bounce", "out_of_office", "unsubscribe", "interested"]) await add(`${intent}@a.example`, { intent });
    const found = await listReplies(db, ws, { automatic: true });
    expect(found.map((r) => r.intent).sort()).toEqual(["bounce", "out_of_office", "unsubscribe"]);
  });

  it("lets an unlabelled reply go once it's answered", async () => {
    const answered = await reply("answered@a.example");
    await reply("waiting@a.example");
    // What approving a draft does: the reply is handled, its intent untouched.
    await db.update(messages).set({ handledAt: new Date() }).where(eq(messages.id, answered));
    expect(await needs()).toEqual(["waiting@a.example"]);
  });

  it("gives a reply tied to no lead or thread a conversation of its own", async () => {
    const id = await reply("loose@a.example");
    const [r] = await listReplies(db, ws, { needsYou: true });
    expect(r!.enrollmentId).toBeNull();
    expect(r!.thread).toEqual([{ id, direction: "in", step: null, subject: "Re: hi", body: "Tell me more", sentAt: r!.receivedAt }]);
  });
});
