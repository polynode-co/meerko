// What an enrichment call sends to analytics: the outcome per field on `rows_enriched`, and one
// `enrichment_provider_used` per provider and field, with no row data in either.
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, expect, describe, it } from "vitest";
import { createApiKey, createTable, GenerectClient, grantCredits, insertRows, type IcypeasClient } from "@meerko/core";
import { createDb, eq, workspaces, type Db } from "@meerko/db";
import type { Analytics, CaptureInput } from "./analytics.ts";
import { createApp } from "./app.ts";

describe.skipIf(!process.env.DATABASE_URL)("enrichment events (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const captured: CaptureInput[] = [];
  const analytics: Analytics = { posthog: null, common: { app_env: "test" }, capture: async (e) => void captured.push(e), captureException: async () => {} };
  const icypeas = {
    emailSearch: async ({ firstname }: { firstname: string }) => {
      if (firstname === "Down") throw new Error("upstream failed for down@acme.example");
      return firstname === "Ana" ? { status: "FOUND", emails: [{ email: "ana@acme.example", certainty: "ultra_sure" }] } : { status: "NOT_FOUND", emails: [] };
    },
  } as unknown as IcypeasClient;
  const generect = new GenerectClient({ apiKey: "k", fetch: (async () => Response.json({ data: { valid_email: null } })) as unknown as typeof fetch });
  const app = createApp(db, { analytics, icypeas, generect, credits: { enabled: true } });
  let ws: string;
  let key: string;

  beforeAll(async () => {
    ws = (await db.insert(workspaces).values({ name: `enrich-events-${randomBytes(4).toString("hex")}` }).returning())[0]!.id;
    key = (await createApiKey(db, ws, "test")).key;
    await grantCredits(db, ws, 100, "test");
  });
  afterAll(async () => {
    await db.delete(workspaces).where(eq(workspaces.id, ws));
  });

  it("records found, missed and failed lookups per field and per provider", async () => {
    const tableId = (await createTable(db, ws, { name: "leads" })).id;
    await insertRows(db, ws, tableId, ["Ana", "Nobody", "Down"].map((first_name) => ({ first_name, last_name: "Ruiz", domain: "acme.example" })));
    const res = await app.request(`/v1/tables/${tableId}/enrich`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ fields: ["email"], limit: 10 }),
    });
    expect(res.status).toBe(200);

    const shared = { table_id: tableId, channel: "api" };
    expect(captured.map((e) => ({ event: e.event, ...e.properties }))).toEqual([
      expect.objectContaining({ event: "rows_enriched", fields: ["email"], limit: 10, processed: 3, credits_spent: 5, email_credits_spent: 5, emails_found: 1, emails_not_found: 2, emails_failed: 0, duration_ms: expect.any(Number), ...shared }),
      { event: "enrichment_provider_used", provider: "icypeas", field: "email", lookups: 3, found: 1, not_found: 1, failed: 1, skipped: 0, lookup_ms: [expect.any(Number), expect.any(Number), expect.any(Number)], own_key: false, ...shared },
      { event: "enrichment_provider_used", provider: "generect", field: "email", lookups: 2, found: 0, not_found: 2, failed: 0, skipped: 0, lookup_ms: [expect.any(Number), expect.any(Number)], own_key: false, ...shared },
    ]);
    const sent = JSON.stringify(captured);
    for (const value of ["acme.example", "Ana", "Ruiz"]) expect(sent).not.toContain(value);
  });
});
