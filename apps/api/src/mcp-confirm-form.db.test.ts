import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApiKey, SecretBox } from "@meerko/core";
import { createDb, dataTables, enrollments, eq, mailboxes, sequenceMailboxes, sequences, sequenceSteps, tableRows, workspaces, type Db } from "@meerko/db";
import { FORM_KEY } from "@meerko/mcp/confirm";
import { createApp } from "./app.ts";

// The confirmation form (#253) on the hosted /mcp, against the real API. Starting a sequence only marks it active here:
// no worker runs, so nothing is emailed.
describe.skipIf(!process.env.DATABASE_URL)("hosted MCP confirmation form (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const REVISION = "2026-07-28";
  const run = randomBytes(4).toString("hex");
  const secretBox = new SecretBox(randomBytes(32).toString("base64"));
  type App = ReturnType<typeof createApp>;
  /** A new instance each time, as on Cloud Run: the answer may reach another one than the question left from. */
  const on = () => createApp(db, { mcpSkills: false, mcpConfirmForm: true, secretBox });
  const off = () => createApp(db, { mcpSkills: false, mcpConfirmForm: false, secretBox });

  let ws: string;
  let key: string;
  let table: string;
  let sequence: string;

  beforeAll(async () => {
    ws = (await db.insert(workspaces).values({ name: `confirm-${run}` }).returning())[0]!.id;
    key = (await createApiKey(db, ws, "confirm")).key;
    // rowCount doesn't go down when rows are deleted, so it can be more than the table holds. The form counts the rows.
    table = (await db.insert(dataTables).values({ workspaceId: ws, name: "Leads", rowCount: 5 }).returning())[0]!.id;
    const row = (await db.insert(tableRows).values({ tableId: table, data: { email: "ana@acme.example" } }).returning())[0]!.id;
    const mailbox = (await db.insert(mailboxes).values({ workspaceId: ws, provider: "gmail", email: `box-${run}@brand.example`, encryptedRefreshToken: "x" }).returning())[0]!.id;
    sequence = (await db.insert(sequences).values({ workspaceId: ws, tableId: table, name: "Fintech CTOs", windowEndHour: 11 }).returning())[0]!.id;
    await db.insert(sequenceMailboxes).values({ sequenceId: sequence, mailboxId: mailbox });
    await db.insert(sequenceSteps).values({ sequenceId: sequence, position: 0, subject: "Hi", body: "Hello" });
    await db.insert(enrollments).values({ sequenceId: sequence, rowId: row, mailboxId: mailbox, email: "ana@acme.example" });
  });
  afterAll(async () => {
    await db.delete(workspaces).where(eq(workspaces.id, ws));
  });

  const modern = async (app: App, method: string, params: Record<string, unknown> = {}, path = "/mcp") => {
    const _meta = {
      "io.modelcontextprotocol/protocolVersion": REVISION,
      "io.modelcontextprotocol/clientInfo": { name: "test", version: "0" },
      "io.modelcontextprotocol/clientCapabilities": { elicitation: {} },
    };
    const res = await app.request(path, {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        "mcp-protocol-version": REVISION,
        "mcp-method": method,
        ...(typeof params.name === "string" ? { "mcp-name": params.name } : {}),
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: { ...params, _meta } }),
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: res.status, body: (await res.json()) as any };
  };
  const status = async () => (await db.select({ status: sequences.status }).from(sequences).where(eq(sequences.id, sequence)))[0]?.status;
  const answer = (requestState: string, action: string) => ({ requestState, inputResponses: { [FORM_KEY]: { action } } });

  it("starts a sequence only once the form is approved, on any instance", async () => {
    const start = { name: "start_sequence", arguments: { sequence_id: sequence } };
    const asked = (await modern(on(), "tools/call", start)).body.result;
    expect(asked.resultType).toBe("input_required");
    const { message } = asked.inputRequests[FORM_KEY].params;
    expect(message).toMatch(new RegExp(`^Start sequence "Fintech CTOs": 1 person, first emails \\S+ 9:00-11:00 \\(Europe/Madrid\\) at the earliest, from box-${run}@brand\\.example\\?`));
    // The workspace approves each email by default, and keeps doing so.
    expect(message).toContain("Each email still waits for your approval");
    expect(await status()).toBe("draft");

    expect((await modern(on(), "tools/call", { ...start, ...answer(asked.requestState, "decline") })).body.result.content[0].text).toContain('"declined": true');
    expect(await status()).toBe("draft");

    expect((await modern(on(), "tools/call", { ...start, ...answer(asked.requestState, "accept") })).body.result.isError).toBeFalsy();
    expect(await status()).toBe("active");
    const pending = (await modern(on(), "tools/call", { name: "list_sequences", arguments: { view: "pending" } })).body.result.content;
    expect(JSON.parse(pending[0].text)).toHaveLength(1);
    expect(JSON.parse(pending[1].text)).toEqual({ total: 1, as_of: expect.any(String) });
  });

  it("says how many approved emails wait again after a text change, and approves no text but the one read (#324)", async () => {
    const tool = async (name: string, args: Record<string, unknown>) => (await modern(on(), "tools/call", { name, arguments: args })).body.result;
    const text = async (name: string, args: Record<string, unknown>) => JSON.parse((await tool(name, args)).content[0].text);
    const pending = () => text("list_sequences", { view: "pending", sequence_id: sequence });
    const approve = async (args: Record<string, unknown>) => {
      const asked = await tool("approve_emails", args);
      return JSON.parse((await modern(on(), "tools/call", { name: "approve_emails", arguments: args, ...answer(asked.requestState, "accept") })).body.result.content[0].text);
    };
    const [seen] = await pending();
    const read = { sequence_id: sequence, text_version: seen.text_version };
    expect(await approve(read)).toEqual({ approved: 1 });

    await tool("manage_sequence", { action: "pause", sequence_id: sequence });
    const steps = [{ subject: "Hi", body: "Changed" }];
    expect(await text("manage_sequence", { action: "update", sequence_id: sequence, steps })).toMatchObject({ steps: [{ body: "Changed" }], waitingAgain: 1 });
    await db.update(sequences).set({ status: "active" }).where(eq(sequences.id, sequence));
    expect(await approve(read)).toEqual({ approved: 0, text_changed: true });
    const [now] = await pending();
    expect(now.body).toBe("Changed");
    expect(await approve({ enrollment_ids: [now.enrollment_id], text_version: now.text_version })).toEqual({ approved: 1 });
  });

  it("deletes a table only once the form is approved", async () => {
    await db.update(sequences).set({ status: "paused" }).where(eq(sequences.id, sequence));
    const del = { name: "delete_data", arguments: { kind: "table", table_id: table } };
    const there = async () => (await db.select({ id: dataTables.id }).from(dataTables).where(eq(dataTables.id, table))).length;
    const asked = (await modern(on(), "tools/call", del)).body.result;
    expect(asked.inputRequests[FORM_KEY].params.message).toBe('Delete table "Leads" for good, with its 1 row?\nAlso deleted: 1 sequence (Fintech CTOs).');
    await modern(on(), "tools/call", { ...del, ...answer(asked.requestState, "cancel") });
    expect(await there()).toBe(1);
    await modern(on(), "tools/call", { ...del, ...answer(asked.requestState, "accept") });
    expect(await there()).toBe(0);
  });

  it("serves no skills on its own, and nothing on 2026-07-28 with both flags off or to the drafter", async () => {
    const { capabilities } = (await modern(on(), "server/discover")).body.result;
    expect(capabilities.extensions).toBeUndefined();
    expect((await modern(on(), "skills/list")).body.result).toBeUndefined();
    expect((await modern(off(), "server/discover")).status).toBe(400);
    expect((await modern(on(), "server/discover", {}, "/mcp/drafter")).body.result).toBeUndefined();
  });
});
