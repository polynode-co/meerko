import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApiKey, createSequence, createSession, createTable, insertRows, SecretBox } from "@meerko/core";
import { createDb, eq, mailboxes, memberships, messages, users, workspaces, type Db } from "@meerko/db";
import { createApp } from "./app.ts";

describe.skipIf(!process.env.DATABASE_URL)("sending mode: approval before sending (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const run = randomBytes(4).toString("hex");
  const app = createApp(db, { secretBox: new SecretBox(randomBytes(32).toString("base64")) });
  let ws: string;
  let userId: string;
  let session: string;
  let key: string;

  beforeAll(async () => {
    ws = (await db.insert(workspaces).values({ name: `mode-${run}` }).returning())[0]!.id;
    userId = (await db.insert(users).values({ email: `mode-${run}@test.example` }).returning())[0]!.id;
    await db.insert(memberships).values({ userId, workspaceId: ws, role: "owner" });
    session = (await createSession(db, userId, ws)).token;
    key = (await createApiKey(db, ws, "full")).key;
  });
  afterAll(async () => {
    await db.delete(workspaces).where(eq(workspaces.id, ws));
    await db.delete(users).where(eq(users.id, userId));
  });

  const call = (path: string, token: string, init: RequestInit = {}) =>
    app.request(path, { ...init, headers: { authorization: `Bearer ${token}`, "content-type": "application/json" } });

  it("approves everything by default, and only a signed-in person turns that off", async () => {
    expect(await (await call("/v1/sending-mode", key)).json()).toEqual({ mode: { sequence_emails: "approve", reply_drafts: "approve" } });
    expect((await call("/v1/sending-mode", key, { method: "PUT", body: JSON.stringify({ reply_drafts: "auto" }) })).status).toBe(403);
    expect((await call("/v1/sending-mode", session, { method: "PUT", body: JSON.stringify({}) })).status).toBe(400);
    const res = await call("/v1/sending-mode", session, { method: "PUT", body: JSON.stringify({ reply_drafts: "auto" }) });
    expect(await res.json()).toEqual({ mode: { sequence_emails: "approve", reply_drafts: "auto" } });
  });

  it("tries to send a draft at once in auto mode, and keeps it pending when it can't", async () => {
    // A reply whose mailbox is gone: the auto-send fails, so the draft waits for a person as usual.
    const [reply] = await db.insert(messages).values({ workspaceId: ws, direction: "in", fromEmail: "pia@slalom.example", toEmail: "me@x.example", body: "Pricing?" }).returning();
    const res = await call(`/v1/replies/${reply!.id}/draft`, key, { method: "POST", body: JSON.stringify({ body: "Here it is." }) });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { draft: { id: string }; sent?: unknown; send_error?: string };
    expect(body.sent).toBeUndefined();
    expect(body.send_error).toContain("mailbox");
    const drafts = (await (await call("/v1/drafts", key)).json()) as { drafts: { id: string; status: string }[] };
    expect(drafts.drafts).toMatchObject([{ id: body.draft.id, status: "pending" }]);
  });

  it("lists no pending emails when there's nothing waiting, and refuses an empty approval", async () => {
    expect(await (await call("/v1/pending-emails", key)).json()).toEqual({ emails: [], total: 0, as_of: expect.any(String) });
    expect((await call("/v1/pending-emails/approve", key, { method: "POST", body: JSON.stringify({}) })).status).toBe(400);
  });

  it("approves what the list said and nothing that came later, and still takes the older requests (#298)", async () => {
    const [mb] = await db.insert(mailboxes).values({ workspaceId: ws, provider: "gmail", email: "me@x.example", encryptedRefreshToken: "x" }).returning();
    const table = await createTable(db, ws, { name: "leads" });
    const add = async (names: string[]) => {
      await insertRows(db, ws, table.id, names.map((n) => ({ email: `${n}@example.com` })));
      return (await (await call(`/v1/sequences/${seq.id}/enroll`, key, { method: "POST", body: "{}" })).json()) as { enrolled: number; left: number; skipped: Record<string, number>; notices: Record<string, number> };
    };
    const approve = async (body: object) => (await call("/v1/pending-emails/approve", key, { method: "POST", body: JSON.stringify(body) })).json();
    const list = async () => (await (await call(`/v1/pending-emails?sequence_id=${seq.id}&limit=1`, key)).json()) as { emails: { enrollment_id: string; step: number }[]; total: number; as_of: string };
    const seq = await createSequence(db, ws, { tableId: table.id, mailboxIds: [mb!.id], name: "S", steps: [{ subject: "Hi", body: "Hello" }] });
    expect(await add(["a", "b", "A"])).toMatchObject({ enrolled: 2, left: 0, skipped: { duplicate: 1 }, notices: { in_other_sequence: 0, answered_before: 0 } });
    await call(`/v1/sequences/${seq.id}/start`, key, { method: "POST" });
    const seen = await list();
    expect(seen).toMatchObject({ emails: [{ step: 1 }], total: 2 });
    expect(await (await call(`/v1/sequences/${seq.id}/stats`, key)).json()).toMatchObject({ activity: "waiting_approval", waitingApproval: 2 });

    await add(["c", "d"]);
    expect(await approve({ emails: [{ enrollment_id: seen.emails[0]!.enrollment_id, step: 2 }] })).toEqual({ approved: 0 });
    expect(await approve({ sequence_id: seq.id, as_of: seen.as_of, total: seen.total })).toEqual({ approved: 2 });
    // As clients from before this send it.
    const next = await list();
    expect(next.total).toBe(2);
    expect(await approve({ enrollment_ids: [next.emails[0]!.enrollment_id] })).toEqual({ approved: 1 });
    expect(await approve({ sequence_id: seq.id })).toEqual({ approved: 1 });
    expect((await call("/v1/pending-emails/approve", key, { method: "POST", body: JSON.stringify({ sequence_id: seq.id, as_of: "yesterday" }) })).status).toBe(400);
  });

  it("says how many approved emails wait again when a text changes, and approves no text but the one read (#324)", async () => {
    const [mb] = await db.insert(mailboxes).values({ workspaceId: ws, provider: "gmail", email: "you@x.example", encryptedRefreshToken: "x" }).returning();
    const table = await createTable(db, ws, { name: "leads" });
    await insertRows(db, ws, table.id, [{ email: "a@example.com" }, { email: "b@example.com" }]);
    const seq = await createSequence(db, ws, { tableId: table.id, mailboxIds: [mb!.id], name: "S", steps: [{ subject: "Hi", body: "Hello" }] });
    const send = async (method: string, path: string, body: object = {}) => (await call(path, key, { method, body: JSON.stringify(body) })).json() as Promise<Record<string, unknown>>;
    const change = (body: object) => send("PATCH", `/v1/sequences/${seq.id}`, body);
    const approve = (body: object) => send("POST", "/v1/pending-emails/approve", body);
    const list = async () => (await (await call(`/v1/pending-emails?sequence_id=${seq.id}`, key)).json()) as { emails: { enrollment_id: string; step: number; text_version: string }[]; total: number; as_of: string };
    await send("POST", `/v1/sequences/${seq.id}/enroll`);
    await send("POST", `/v1/sequences/${seq.id}/start`);
    const seen = await list();
    const { text_version } = seen.emails[0]!;
    expect(await approve({ sequence_id: seq.id, as_of: seen.as_of, total: seen.total, text_version })).toEqual({ approved: 2 });

    await send("POST", `/v1/sequences/${seq.id}/pause`);
    expect(await change({ name: "New name", steps: [{ subject: "Hi", body: "Hello" }] })).toMatchObject({ sequence: { name: "New name", waitingAgain: 0 } });
    expect(await change({ steps: [{ subject: "Hi", body: "Changed" }] })).toMatchObject({ sequence: { steps: [{ body: "Changed" }], waitingAgain: 2 } });
    await send("POST", `/v1/sequences/${seq.id}/start`);
    const no = { approved: 0, text_changed: true };
    expect(await approve({ sequence_id: seq.id, as_of: seen.as_of, total: seen.total, text_version })).toEqual(no);
    expect(await approve({ enrollment_ids: seen.emails.map((e) => e.enrollment_id), text_version })).toEqual(no);
    expect(await approve({ emails: seen.emails.map(({ enrollment_id, step }) => ({ enrollment_id, step, text_version })) })).toEqual(no);
    const now = await list();
    expect(now.total).toBe(2);
    expect(await approve({ emails: now.emails.map(({ enrollment_id, step, text_version }) => ({ enrollment_id, step, text_version })) })).toEqual({ approved: 2 });
  });

  it("edits, refuses and puts back one person's email, never approving it (#332)", async () => {
    const [mb] = await db.insert(mailboxes).values({ workspaceId: ws, provider: "gmail", email: "they@x.example", encryptedRefreshToken: "x" }).returning();
    const table = await createTable(db, ws, { name: "leads" });
    await insertRows(db, ws, table.id, [{ email: "a@example.com" }, { email: "b@example.com" }]);
    const seq = await createSequence(db, ws, { tableId: table.id, mailboxIds: [mb!.id], name: "S", steps: [{ subject: "Hi", body: "Hello" }] });
    const send = async (method: string, path: string, body: object = {}, token = key) => {
      const res = await call(path, token, { method, body: JSON.stringify(body) });
      return { status: res.status, body: (await res.json()) as Record<string, unknown> };
    };
    const list = async () => (await (await call(`/v1/pending-emails?sequence_id=${seq.id}`, key)).json()) as { emails: { enrollment_id: string; to: string; step: number; text_version: string }[]; total: number; as_of: string };
    await send("POST", `/v1/sequences/${seq.id}/enroll`);
    await send("POST", `/v1/sequences/${seq.id}/start`);
    const old = await list();
    const a = old.emails.find((e) => e.to === "a@example.com")!;
    const path = `/v1/pending-emails/${a.enrollment_id}`;
    const edit = { step: 1, text_version: a.text_version, subject: "Hey", body: "Only for you" };

    expect((await send("PATCH", path, { body: "No version" })).status).toBe(400);
    expect((await send("PATCH", "/v1/pending-emails/not-an-id", edit)).status).toBe(404);
    const drafter = (await createApiKey(db, ws, "drafter", "replies")).key;
    expect((await send("PATCH", path, edit, drafter)).status).toBe(403);
    expect(await send("PATCH", path, edit)).toMatchObject({ status: 200, body: { email: { subject: "Hey", body: "Only for you", edited: true, step: 1 } } });
    expect(await send("PATCH", path, edit)).toMatchObject({ status: 409, body: { error: expect.stringContaining("changed after you read it") } });
    expect((await list()).total).toBe(2);
    expect((await send("POST", "/v1/pending-emails/approve", { sequence_id: seq.id, as_of: old.as_of, total: old.total, text_version: a.text_version })).body).toEqual({ approved: 1, text_changed: true });

    expect((await send("POST", `${path}/refuse`, { step: 1 })).body).toEqual({ enrollment_id: a.enrollment_id, to: "a@example.com", stopped: true });
    expect((await list()).total).toBe(0);
    const { recipients } = (await (await call(`/v1/sequences/${seq.id}/recipients`, key)).json()) as { recipients: object[] };
    expect(recipients[0]).toMatchObject({ email: "a@example.com", state: "stopped", refused: true, lastError: "You chose not to send" });
    expect((await send("POST", `${path}/restore`)).body).toMatchObject({ stopped: false });
    expect((await list()).emails).toMatchObject([{ to: "a@example.com", subject: "Hey" }]);

    await send("POST", `/v1/sequences/${seq.id}/pause`);
    const { stepsVersion } = ((await (await call(`/v1/sequences/${seq.id}`, key)).json()) as { sequence: { stepsVersion: string } }).sequence;
    const steps = [{ subject: "Hi", body: "Changed" }];
    expect((await send("POST", `/v1/sequences/${seq.id}/check-update`, { steps })).body).toEqual({ waitingAgain: 1 });
    expect((await send("PATCH", `/v1/sequences/${seq.id}`, { steps, steps_version: stepsVersion })).body).toMatchObject({ sequence: { waitingAgain: 1 } });
    expect((await send("PATCH", `/v1/sequences/${seq.id}`, { steps, steps_version: stepsVersion })).status).toBe(409);
  });
});
