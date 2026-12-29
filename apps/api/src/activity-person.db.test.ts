// Whose activity the analytics events are: everything a person does, over MCP or straight at /v1, with OAuth or an API
// key, lands on the user id their `sign_up` has. And every MCP tool call is a `$mcp_tool_call`, whatever the client
// sends around it. Checked on what posthog-node puts on the wire.
import { randomBytes } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { PostHog } from "posthog-node";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApiKey, createSession, type IcypeasClient } from "@meerko/core";
import { apiKeys, createDb, eq, inArray, memberships, users, workspaces, type Db } from "@meerko/db";
import { createAnalytics, type Analytics } from "./analytics.ts";
import { createApp } from "./app.ts";

type Sent = { event: string; distinct_id: string; properties: Record<string, unknown> };

describe.skipIf(!process.env.DATABASE_URL)("whose activity events are (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const run = randomBytes(4).toString("hex");
  const sent: Sent[] = [];
  const readBody = async (body: unknown): Promise<string> => {
    const bytes = Buffer.from(await new Response(body as BodyInit).arrayBuffer());
    return (bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes).toString("utf8");
  };
  const posthog = new PostHog("phc_test", {
    host: "https://posthog.example",
    flushAt: 1,
    flushInterval: 0,
    fetch: (async (_url: string, init: { body?: unknown }) => {
      sent.push(...((JSON.parse(await readBody(init.body)) as { batch?: Sent[] }).batch ?? []));
      return Response.json({ results: {} });
    }) as never,
  });
  const analytics: Analytics = {
    ...createAnalytics({}),
    posthog,
    capture: async ({ distinctId, event, properties }) => {
      posthog.capture({ distinctId, event, properties });
      await posthog.flush();
    },
  };
  const icypeas = { countPeople: async () => 7 } as unknown as IcypeasClient;
  const app = createApp(db, { analytics, icypeas });

  let ws: string;
  let empty: string;
  let owner: string;
  let member: string;
  let memberKey: string;
  let oldKey: string;
  let orphanKey: string;
  const email = (who: string) => `${who}-${run}@acme.example`;

  beforeAll(async () => {
    ws = (await db.insert(workspaces).values({ name: `person-${run}` }).returning())[0]!.id;
    empty = (await db.insert(workspaces).values({ name: `nobody-${run}` }).returning())[0]!.id;
    owner = (await db.insert(users).values({ email: email("owner") }).returning())[0]!.id;
    member = (await db.insert(users).values({ email: email("member") }).returning())[0]!.id;
    await db.insert(memberships).values([
      { userId: owner, workspaceId: ws, role: "owner" },
      { userId: member, workspaceId: ws, role: "member" },
    ]);
    // Made the way people make them: from the dashboard, signed in.
    const { token } = await createSession(db, member, ws);
    const res = await app.request("/v1/api-keys", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ name: "script" }) });
    memberKey = (await res.json()).key;
    oldKey = (await createApiKey(db, ws, "from before created_by")).key;
    orphanKey = (await createApiKey(db, empty, "no members")).key;
  });
  afterAll(async () => {
    await db.delete(workspaces).where(inArray(workspaces.id, [ws, empty]));
    await db.delete(users).where(inArray(users.id, [owner, member]));
  });
  beforeEach(() => {
    sent.length = 0;
  });

  const mcp = (key: string, body: unknown, headers: Record<string, string> = {}, path = "/mcp") =>
    app.request(path, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json", accept: "application/json, text/event-stream", ...headers },
      body: JSON.stringify(body),
    });
  const call = (name: string, args: unknown = {}, id = 1) => ({ jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } });
  const toolCalls = () => sent.filter((e) => e.event === "$mcp_tool_call");
  const count = (key: string) =>
    app.request("/v1/search/people/count", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ query: { currentJobTitle: { include: ["CTO"] } } }),
    });

  it("counts a direct /v1 call as the person who made the key", async () => {
    expect((await count(memberKey)).status).toBe(200);
    expect(sent.map((e) => [e.event, e.distinct_id])).toEqual([["leads_counted", member]]);
  });

  it("falls back to the workspace's owner for older keys, and to the workspace when it has nobody", async () => {
    await count(oldKey);
    await count(orphanKey);
    expect(sent.map((e) => e.distinct_id)).toEqual([owner, empty]);
  });

  it("falls back to the owner once the key's maker is deleted, and the key keeps working", async () => {
    const gone = (await db.insert(users).values({ email: email("gone") }).returning())[0]!.id;
    const { id, key } = await createApiKey(db, ws, "leaver", "full", gone);
    await db.delete(users).where(eq(users.id, gone));
    expect((await db.select({ by: apiKeys.createdBy }).from(apiKeys).where(eq(apiKeys.id, id)))[0]!.by).toBeNull();
    expect((await count(key)).status).toBe(200);
    expect(sent.map((e) => e.distinct_id)).toEqual([owner]);
  });

  it("gives a key no more rights than before: still no user behind it", async () => {
    const me = await app.request("/v1/me", { headers: { authorization: `Bearer ${memberKey}` } });
    expect((await me.json()).user).toBeNull();
    const keys = await app.request("/v1/api-keys", { method: "POST", headers: { authorization: `Bearer ${memberKey}`, "content-type": "application/json" }, body: JSON.stringify({ name: "x" }) });
    expect(keys.status).toBe(403);
  });

  it("records a tool call from a client that never sent initialize, on the same person as what the tool did", async () => {
    expect((await mcp(memberKey, call("find_leads", { type: "people", query: { currentJobTitle: { include: ["CTO"] } }, count_only: true }), { "user-agent": "Perplexity-MCP/1.0" })).status).toBe(200);
    expect(toolCalls()).toHaveLength(1);
    expect(toolCalls()[0]).toMatchObject({ distinct_id: member, properties: { $mcp_tool_name: "find_leads", $mcp_is_error: false, $mcp_client_user_agent: "Perplexity-MCP/1.0" } });
    expect(sent.filter((e) => e.event === "leads_counted").map((e) => e.distinct_id)).toEqual([member]);
  });

  it("marks the person on a tool call, and not when their client only loads the tool list", async () => {
    await mcp(memberKey, { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} });
    expect(sent.map((e) => e.event)).toContain("$mcp_tools_list");
    expect(JSON.stringify(sent)).not.toContain("mcp_tool_called_at");
    await mcp(memberKey, call("get_workspace"));
    expect(toolCalls()[0]).toMatchObject({ distinct_id: member, properties: { $set_once: { mcp_tool_called_at: expect.stringMatching(/^\d{4}-/) } } });
  });

  it("records each call of a JSON-RPC batch", async () => {
    await mcp(memberKey, [call("get_workspace", {}, 1), call("list_tables", {}, 2)]);
    expect(toolCalls().map((e) => e.properties.$mcp_tool_name).sort()).toEqual(["get_workspace", "list_tables"]);
  });

  it("records the calls that fail: in the tool, on bad arguments, and to a tool that isn't there", async () => {
    await mcp(memberKey, call("query_rows", { table_id: "00000000-0000-4000-8000-000000000000" }));
    await mcp(memberKey, call("query_rows", { table_id: 5 }));
    await mcp(memberKey, call("no_such_tool"));
    expect(toolCalls().map((e) => [e.properties.$mcp_tool_name, e.properties.$mcp_is_error])).toEqual([["query_rows", true], ["query_rows", true]]);
    // The SDK's own event for a name the server doesn't have.
    expect(sent.filter((e) => e.event === "$mcp_unknown_tool").map((e) => [e.properties.$mcp_tool_name, e.distinct_id])).toEqual([["no_such_tool", member]]);
  });

  it("records calls on the drafts-only connector", async () => {
    await mcp(memberKey, call("list_replies"), {}, "/mcp/drafter");
    expect(toolCalls().map((e) => [e.properties.$mcp_tool_name, e.distinct_id])).toEqual([["list_replies", member]]);
  });
});
