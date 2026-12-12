// When credits run low or out on Meerko Cloud (billing on), every answer that says so carries the link to buy more,
// so an agent can hand it to the user (#152). Self-hosted installs (billing off) have nothing to buy: no link.
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApiKey, createTable, getBalance, GenerectClient, insertRows, type BillingConfig, type IcypeasClient } from "@meerko/core";
import { createDb, eq, workspaces, type Db } from "@meerko/db";
import { createApp } from "./app.ts";

describe.skipIf(!process.env.DATABASE_URL)("buy link when credits run out (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const run = randomBytes(4).toString("hex");
  const buyUrl = "https://app.example/app/workspace#billing";
  // Icypeas finds nobody, so an email falls through to a Generect that finds one. Neither is reached at a zero balance.
  const icypeasMiss = { emailSearch: async () => ({ status: "NOT_FOUND", emails: [] }) } as unknown as IcypeasClient;
  const generectFetch = (async () => Response.json({ data: { valid_email: "ana@acme.es", result: "valid", catch_all: false } })) as unknown as typeof fetch;
  const common = { credits: { enabled: true }, icypeas: icypeasMiss, generect: new GenerectClient({ apiKey: "k", fetch: generectFetch }), appUrl: "https://app.example" };
  const cloud = createApp(db, { ...common, billing: {} as BillingConfig });
  const selfHosted = createApp(db, common);
  let ws: string;
  let key: string;

  beforeAll(async () => {
    ws = (await db.insert(workspaces).values({ name: `buy-link-${run}` }).returning())[0]!.id;
    key = (await createApiKey(db, ws, "test")).key;
    expect(await getBalance(db, ws)).toBe(0);
  });
  afterAll(async () => {
    await db.delete(workspaces).where(eq(workspaces.id, ws));
  });

  const call = (app: typeof cloud, path: string, init: RequestInit = {}) =>
    app.request(path, { ...init, headers: { authorization: `Bearer ${key}`, "content-type": "application/json" } });
  const search = (app: typeof cloud) => call(app, "/v1/search/people", { method: "POST", body: JSON.stringify({ query: { currentJobTitle: { include: ["CTO"] } }, limit: 5 }) });
  const enrich = async (app: typeof cloud) => {
    const tableId = (await createTable(db, ws, { name: `leads-${randomBytes(3).toString("hex")}` })).id;
    await insertRows(db, ws, tableId, [{ first_name: "Ana", last_name: "Ruiz", domain: "acme.es", company: "Acme" }]);
    return call(app, `/v1/tables/${tableId}/enrich`, { method: "POST", body: JSON.stringify({ fields: ["email"], limit: 1 }) });
  };

  it("puts the link in a search's 402, in the message an agent reads and as buy_url", async () => {
    const res = await search(cloud);
    expect(res.status).toBe(402);
    expect(await res.json()).toEqual({ error: `Not enough credits: 0 available, at least 1 needed. Buy more credits: ${buyUrl}`, buy_url: buyUrl });
  });

  it("puts the link in an enrich that stopped for credits", async () => {
    const res = await enrich(cloud);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ stoppedReason: "insufficient_credits", buy_url: buyUrl });
  });

  it("puts the link in onboarding when credits are low", async () => {
    expect(await (await call(cloud, "/v1/onboarding")).json()).toMatchObject({ credits_low: true, buy_url: buyUrl });
  });

  it("gives no link when self-hosted", async () => {
    const searched = await search(selfHosted);
    expect(searched.status).toBe(402);
    expect(await searched.json()).toEqual({ error: "Not enough credits: 0 available, at least 1 needed" });
    const enriched = await (await enrich(selfHosted)).json();
    expect(enriched.stoppedReason).toBe("insufficient_credits");
    expect(enriched).not.toHaveProperty("buy_url");
    const onboarding = await (await call(selfHosted, "/v1/onboarding")).json();
    expect(onboarding.credits_low).toBe(true);
    expect(onboarding).not.toHaveProperty("buy_url");
  });
});
