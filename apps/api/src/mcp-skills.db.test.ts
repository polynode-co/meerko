import { randomBytes } from "node:crypto";
import { PostHog } from "posthog-node";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApiKey } from "@meerko/core";
import { createDb, eq, workspaces, type Db } from "@meerko/db";
import type { Analytics } from "./analytics.ts";
import { createApp } from "./app.ts";

// The hosted /mcp with the skills flag on and off (#252): who reaches the 2026-07-28 server, and that nobody else
// notices it.
describe.skipIf(!process.env.DATABASE_URL)("hosted MCP skills (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  let ws: string;
  let key: string;

  beforeAll(async () => {
    ws = (await db.insert(workspaces).values({ name: `skills-${randomBytes(4).toString("hex")}` }).returning())[0]!.id;
    key = (await createApiKey(db, ws, "skills")).key;
  });
  afterAll(async () => {
    await db.delete(workspaces).where(eq(workspaces.id, ws));
  });

  const REVISION = "2026-07-28";
  const EXTENSION = "io.modelcontextprotocol/skills";
  type App = ReturnType<typeof createApp>;

  const post = async (app: App, path: string, method: string, params: Record<string, unknown>, headers: Record<string, string>) => {
    const res = await app.request(path, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json", accept: "application/json, text/event-stream", ...headers },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: res.status, body: (await res.json()) as any };
  };
  const modern = (app: App, method: string, params: Record<string, unknown> = {}, path = "/mcp") => {
    const name = params.name ?? params.uri;
    const _meta = {
      "io.modelcontextprotocol/protocolVersion": REVISION,
      "io.modelcontextprotocol/clientInfo": { name: "test", version: "0" },
      "io.modelcontextprotocol/clientCapabilities": {},
    };
    return post(app, path, method, { ...params, _meta }, { "mcp-protocol-version": REVISION, "mcp-method": method, ...(typeof name === "string" ? { "mcp-name": name } : {}) });
  };
  const init = { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "test", version: "0" } };

  const posthog = new PostHog("phc_test", { disabled: true });
  const analytics: Analytics = { posthog, common: { app_env: "test" }, capture: async () => {}, captureException: async () => {} };
  const on = () => createApp(db, { mcpSkills: true, analytics });
  const off = () => createApp(db, { mcpSkills: false, analytics });

  it("on: a 2026-07-28 client discovers, lists and reads the skills, and calls tools", async () => {
    const app = on();
    const { capabilities } = (await modern(app, "server/discover")).body.result;
    expect(capabilities.extensions).toHaveProperty([EXTENSION]);
    const { skills } = (await modern(app, "skills/list")).body.result;
    expect(skills).toHaveLength(5);
    expect((await modern(app, "resources/read", { uri: skills[0].uri })).body.result.contents[0].text).toMatch(/^---\nname: /);
    const call = (await modern(app, "tools/call", { name: "get_workspace", arguments: {} })).body.result;
    expect(call.isError).toBeFalsy();
    expect(call.content[0].text).toContain(ws);
  });

  it("on: MCP Events keep working on 2026-07-28", async () => {
    const app = on();
    expect((await modern(app, "server/discover")).body.result.capabilities.events).toEqual({});
    expect((await modern(app, "events/list")).body.result).toMatchObject({ resultType: "complete", events: [{ name: "routine.due" }] });
  });

  it("on or off, clients on earlier revisions get the same answers", async () => {
    for (const [method, params] of [["initialize", init], ["tools/list", {}], ["prompts/list", {}], ["events/list", {}], ["skills/list", {}]] as const) {
      const [a, b] = [await post(on(), "/mcp", method, params, {}), await post(off(), "/mcp", method, params, {})];
      expect(a, method).toEqual(b);
      expect(JSON.stringify(a), method).not.toContain(EXTENSION);
    }
  });

  it("off: 2026-07-28 is refused, so the client falls back to initialize", async () => {
    for (const method of ["server/discover", "skills/list"]) {
      const { status, body } = await modern(off(), method);
      expect(status, method).toBe(400);
      expect(body.result, method).toBeUndefined();
    }
  });

  it("on: analytics records the tool call, and never the caller's IP or key", async () => {
    // `before_send` sees each event as it would leave the server; returning null keeps it from being sent.
    const events: unknown[] = [];
    const recording = new PostHog("phc_test", { before_send: (event) => (events.push(event), null) });
    const app = createApp(db, { mcpSkills: true, analytics: { ...analytics, posthog: recording } });
    const _meta = {
      "io.modelcontextprotocol/protocolVersion": REVISION,
      "io.modelcontextprotocol/clientInfo": { name: "test", version: "0" },
      "io.modelcontextprotocol/clientCapabilities": {},
    };
    for (const [method, params] of [["server/discover", {}], ["tools/list", {}], ["tools/call", { name: "list_tables", arguments: {} }]] as [string, Record<string, unknown>][]) {
      await post(app, "/mcp", method, { ...params, _meta }, {
        "mcp-protocol-version": REVISION,
        "mcp-method": method,
        ...(params.name ? { "mcp-name": String(params.name) } : {}),
        "x-forwarded-for": "203.0.113.7",
      });
    }
    await recording.shutdown();
    const sent = JSON.stringify(events);
    expect(sent).toContain("$mcp_tool_call");
    expect(sent).not.toContain("203.0.113.7");
    expect(sent).not.toContain(key);
  });

  it("the drafter serves no skills", async () => {
    const { body } = await modern(on(), "skills/list", {}, "/mcp/drafter");
    expect(body.result).toBeUndefined();
  });

  it("a signed-out client is asked to sign in on either revision", async () => {
    const res = await on().request("/mcp", { method: "POST", headers: { "content-type": "application/json", "mcp-protocol-version": REVISION }, body: "{}" });
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain("oauth-protected-resource/mcp");
  });
});
