// Every way a lead search ends is an event, so "find_leads was called and no leads_searched followed" can be read in
// analytics: a free count (leads_counted), a search that saved leads (leads_searched), one that matched nobody
// (leads_search_empty) and one that failed (leads_search_failed, with a reason).
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApiKey, createSession, grantCredits, IcypeasError, type IcypeasClient } from "@meerko/core";
import { createDb, eq, memberships, users, workspaces, type Db } from "@meerko/db";
import type { Analytics, CaptureInput } from "./analytics.ts";
import { createApp } from "./app.ts";

describe.skipIf(!process.env.DATABASE_URL)("lead search events (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const run = randomBytes(4).toString("hex");
  const captured: CaptureInput[] = [];
  const analytics: Analytics = {
    posthog: null,
    common: { app_env: "test" },
    capture: async (input) => void captured.push(input),
    captureException: async () => {},
  };
  const person = { firstname: "Ana", lastname: "Ruiz", lastJobTitle: "CTO", lastCompanyName: "Acme", lastCompanyWebsite: "acme.es" };
  let found: { total: number; leads: (typeof person)[] } | Error = { total: 0, leads: [] };
  const answer = async () => {
    if (found instanceof Error) throw found;
    return found;
  };
  const icypeas = { countPeople: async () => (await answer()).total, findPeople: answer } as unknown as IcypeasClient;
  const app = createApp(db, { analytics, icypeas, credits: { enabled: true } });
  const noProvider = createApp(db, { analytics });
  let ws: string;
  let key: string;

  beforeAll(async () => {
    ws = (await db.insert(workspaces).values({ name: `lead-events-${run}` }).returning())[0]!.id;
    key = (await createApiKey(db, ws, "test")).key;
  });
  afterAll(async () => {
    await db.delete(workspaces).where(eq(workspaces.id, ws));
  });
  beforeEach(() => {
    captured.length = 0;
  });

  const query = { currentJobTitle: { include: ["CTO"] }, location: { include: ["ES"] } };
  const post = (path: string, body: unknown, on = app) =>
    on.request(path, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  /** The events without what varies per run, which the "about" test below checks. */
  const events = () =>
    captured.map((e) => {
      const { duration_ms, provider, own_key, filter_kinds, channel, table_id, ...rest } = e.properties!;
      return { event: e.event, ...rest };
    });

  it("records a search that failed for credits, with the reason", async () => {
    found = { total: 2, leads: [person, person] };
    expect((await post("/v1/search/people", { query, limit: 5 })).status).toBe(402);
    expect(events()).toEqual([{ event: "leads_search_failed", kind: "people", step: "search", reason: "insufficient_credits", status: 402 }]);
  });

  it("records a count as leads_counted, not as a search", async () => {
    found = { total: 415, leads: [] };
    expect((await post("/v1/search/people/count", { query })).status).toBe(200);
    expect(events()).toEqual([{ event: "leads_counted", kind: "people", total: 415, empty: false, filters: ["currentJobTitle", "location"] }]);
  });

  it("records a search that saved leads as leads_searched", async () => {
    await grantCredits(db, ws, 10, "test");
    found = { total: 2, leads: [person, person] };
    expect((await post("/v1/search/people", { query, limit: 5, table_name: "CTOs" })).status).toBe(201);
    expect(events()).toEqual([
      { event: "leads_searched", kind: "people", limit: 5, total: 2, returned: 2, inserted: 2, empty: false, credits_spent: 2, capped_by_credits: false, dead_domains: 0, filters: ["currentJobTitle", "location"] },
    ]);
  });

  it("records a search that matched nobody as leads_search_empty, which is not the leads-found milestone", async () => {
    found = { total: 0, leads: [] };
    expect((await post("/v1/search/people", { query, limit: 5 })).status).toBe(201);
    expect(events()).toMatchObject([{ event: "leads_search_empty", kind: "people", total: 0, returned: 0, inserted: 0, empty: true, credits_spent: 0 }]);
  });

  it("records why a count or a search failed, without the error's text", async () => {
    found = new IcypeasError("upstream timed out", "timeout");
    expect((await post("/v1/search/people/count", { query })).status).toBe(502);
    expect((await post("/v1/search/people", { query, limit: 5 })).status).toBe(502);
    expect((await post("/v1/search/people", { query: "CTOs in Spain" })).status).toBe(400);
    expect((await post("/v1/search/people", { query, table_id: "00000000-0000-4000-8000-000000000000" })).status).toBe(404);
    expect((await post("/v1/search/companies/count", { query }, noProvider)).status).toBe(503);
    expect(events()).toEqual([
      { event: "leads_search_failed", kind: "people", step: "count", reason: "provider_error", status: 502 },
      { event: "leads_search_failed", kind: "people", step: "search", reason: "provider_error", status: 502 },
      { event: "leads_search_failed", kind: "people", step: "search", reason: "invalid_query", status: 400 },
      { event: "leads_search_failed", kind: "people", step: "search", reason: "table_not_found", status: 404 },
      { event: "leads_search_failed", kind: "companies", step: "count", reason: "no_provider_key", status: 503 },
    ]);
  });

  it("says how long each took, who answered, what kind of filters it had and where it came from, with no filter values", async () => {
    await grantCredits(db, ws, 10, "test");
    found = { total: 1, leads: [person] };
    await post("/v1/search/people/count", { query });
    const res = await post("/v1/search/people", { query, limit: 5 });
    found = new IcypeasError("upstream timed out", "timeout");
    await post("/v1/search/people", { query, limit: 5 });
    expect(captured.map((e) => e.event)).toEqual(["leads_counted", "leads_searched", "leads_search_failed"]);
    for (const e of captured) {
      expect(e.properties).toMatchObject({ duration_ms: expect.any(Number), provider: "icypeas", own_key: false, filter_kinds: ["location", "title"], channel: "api" });
    }
    const body = await res.json();
    expect(captured[1]!.properties!.table_id).toBe(body.tableId);
    // Analytics only: the API's answer is unchanged.
    expect(body).not.toHaveProperty("returned");
    const sent = JSON.stringify(captured);
    for (const value of ["CTO", '"ES"', "Ana", "Ruiz", "Acme", "acme.es"]) expect(sent).not.toContain(value);
  });

  it("has no provider when there was none to ask", async () => {
    await post("/v1/search/companies/count", { query }, noProvider);
    expect(captured[0]!.properties).toMatchObject({ provider: null, own_key: null, filter_kinds: ["location", "title"] });
  });

  it("tells the dashboard, the MCP with its client, the CLI and an API key apart", async () => {
    found = { total: 3, leads: [] };
    const user = (await db.insert(users).values({ email: `lead-events-${run}@acme.example` }).returning())[0]!.id;
    try {
      await db.insert(memberships).values({ userId: user, workspaceId: ws, role: "owner" });
      const { token } = await createSession(db, user, ws);
      const count = (bearer: string, headers: Record<string, string> = {}) =>
        app.request("/v1/search/people/count", { method: "POST", headers: { authorization: `Bearer ${bearer}`, "content-type": "application/json", ...headers }, body: JSON.stringify({ query }) });
      await count(token);
      await count(key);
      await count(key, { "x-meerko-channel": "cli" });
      await app.request("/mcp", {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json", accept: "application/json, text/event-stream", "user-agent": "claude-code/2.1.0 (cli)" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "find_leads", arguments: { type: "people", query, count_only: true } } }),
      });
      expect(captured.map((e) => [e.properties!.channel, e.properties!.client_name])).toEqual([["web", undefined], ["api", undefined], ["cli", undefined], ["mcp", "claude_code"]]);
    } finally {
      await db.delete(users).where(eq(users.id, user));
    }
  });
});
