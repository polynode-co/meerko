// Every way a lead search ends is an event, so "find_leads was called and no leads_searched followed" can be read in
// analytics: a free count (leads_counted), a search that saved leads (leads_searched), one that matched nobody
// (leads_search_empty) and one that failed (leads_search_failed, with a reason).
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApiKey, grantCredits, IcypeasError, type IcypeasClient } from "@meerko/core";
import { createDb, eq, workspaces, type Db } from "@meerko/db";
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
  const events = () => captured.map((e) => ({ event: e.event, ...e.properties }));

  it("records a search that failed for credits, with the reason", async () => {
    found = { total: 2, leads: [person, person] };
    expect((await post("/v1/search/people", { query, limit: 5 })).status).toBe(402);
    expect(events()).toEqual([{ event: "leads_search_failed", kind: "people", step: "search", reason: "insufficient_credits", status: 402 }]);
  });

  it("records a count as leads_counted, not as a search", async () => {
    found = { total: 415, leads: [] };
    expect((await post("/v1/search/people/count", { query })).status).toBe(200);
    expect(events()).toEqual([{ event: "leads_counted", kind: "people", total: 415, filters: ["currentJobTitle", "location"] }]);
  });

  it("records a search that saved leads as leads_searched", async () => {
    await grantCredits(db, ws, 10, "test");
    found = { total: 2, leads: [person, person] };
    expect((await post("/v1/search/people", { query, limit: 5, table_name: "CTOs" })).status).toBe(201);
    expect(events()).toEqual([
      { event: "leads_searched", kind: "people", limit: 5, total: 2, inserted: 2, credits_spent: 2, capped_by_credits: false, dead_domains: 0, filters: ["currentJobTitle", "location"] },
    ]);
  });

  it("records a search that matched nobody as leads_search_empty, which is not the leads-found milestone", async () => {
    found = { total: 0, leads: [] };
    expect((await post("/v1/search/people", { query, limit: 5 })).status).toBe(201);
    expect(events()).toMatchObject([{ event: "leads_search_empty", kind: "people", total: 0, inserted: 0, credits_spent: 0 }]);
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
});
