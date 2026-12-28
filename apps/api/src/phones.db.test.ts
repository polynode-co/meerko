import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  createApiKey,
  createTable,
  GenerectClient,
  getBalance,
  grantCredits,
  IcypeasClient,
  insertRows,
  queryRows,
  SecretBox,
  setPlan,
  setProviderKey,
  type BillingConfig,
} from "@meerko/core";
import { createDb, eq, workspaces, type Db } from "@meerko/db";
import { createApp } from "./app.ts";

describe.skipIf(!process.env.DATABASE_URL)("Phone numbers on Icypeas (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  let phones: string[] = [];
  let sent: { path: string; key: string | null; body: unknown }[] = [];
  let generectCalls = 0;
  const icypeas = (apiKey: string) =>
    new IcypeasClient({
      apiKey,
      fetch: (async (url: string, init: RequestInit) => {
        sent.push({ path: new URL(url).pathname, key: new Headers(init.headers).get("authorization"), body: JSON.parse(String(init.body)) });
        return Response.json({ success: true, status: phones.length ? "FOUND" : "NOT_FOUND", phones, searchId: "s1" });
      }) as typeof fetch,
    });
  const generect = () =>
    new GenerectClient({
      apiKey: "g",
      fetch: (async () => {
        generectCalls += 1;
        return Response.json({});
      }) as unknown as typeof fetch,
    });
  const secretBox = new SecretBox(randomBytes(32).toString("base64"));
  const common = { secretBox, icypeasForKey: icypeas, generect: generect(), generectForKey: generect };
  // As on Meerko Cloud: billing and metering on, Meerko's own keys.
  const cloud = createApp(db, { ...common, billing: {} as BillingConfig, credits: { enabled: true }, icypeas: icypeas("meerko-key") });
  // Self-hosted, with no key on the server.
  const selfHosted = createApp(db, common);
  let ws: string;
  let key: string;

  beforeAll(async () => {
    ws = (await db.insert(workspaces).values({ name: `phones-${randomBytes(4).toString("hex")}` }).returning())[0]!.id;
    key = (await createApiKey(db, ws, "test")).key;
    await grantCredits(db, ws, 500, "test");
  });
  beforeEach(async () => {
    phones = ["+33600000000", "+33100000000"];
    sent = [];
    generectCalls = 0;
    await setPlan(db, ws, "pro");
  });
  afterAll(async () => {
    await db.delete(workspaces).where(eq(workspaces.id, ws));
  });

  const newTable = async (row: Record<string, unknown> = { linkedin_url: "https://www.linkedin.com/in/ana-ruiz-example" }) => {
    const tableId = (await createTable(db, ws, { name: `leads-${randomBytes(3).toString("hex")}` })).id;
    await insertRows(db, ws, tableId, [{ first_name: "Ana", last_name: "Ruiz", company: "Acme", ...row }]);
    return tableId;
  };
  const findPhones = (app: ReturnType<typeof createApp>, tableId: string) =>
    app.request(`/v1/tables/${tableId}/enrich`, {
      method: "POST",
      body: JSON.stringify({ fields: ["phone"], limit: 10 }),
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    });

  it("charges 40 credits per number found and saves it as unverified", async () => {
    const tableId = await newTable();
    const before = await getBalance(db, ws);
    const res = await findPhones(cloud, tableId);
    expect(await res.json()).toMatchObject({ found: { phone: 1 }, creditsSpent: 40 });
    expect(sent).toEqual([{ path: "/api/sync/phone-search", key: "meerko-key", body: { profileUrl: "https://www.linkedin.com/in/ana-ruiz-example" } }]);
    expect((await queryRows(db, ws, tableId))[0]!.data).toMatchObject({ phone: "+33600000000", phone_type: "unknown", phone_verification: "unverified" });
    expect(await getBalance(db, ws)).toBe(before - 40);
  });

  it("charges nothing on a miss, and doesn't ask Generect", async () => {
    phones = [];
    const tableId = await newTable();
    const before = await getBalance(db, ws);
    const res = await findPhones(cloud, tableId);
    expect(await res.json()).toMatchObject({ found: { phone: 0 }, notFound: 1, creditsSpent: 0, remaining: 0 });
    const { data } = (await queryRows(db, ws, tableId))[0]!;
    expect(data).toMatchObject({ phone_type: "not_found" });
    expect(data.phone_verification).toBeUndefined();
    expect(generectCalls).toBe(0);
    expect(await getBalance(db, ws)).toBe(before);
  });

  it("marks a row with no profile URL or email as missing input, without a lookup", async () => {
    const tableId = await newTable({});
    const res = await findPhones(cloud, tableId);
    expect(await res.json()).toMatchObject({ processed: 1, found: { phone: 0 }, notFound: 0, errors: 0, creditsSpent: 0 });
    expect((await queryRows(db, ws, tableId))[0]!.data).toMatchObject({ phone_type: "missing_input" });
    expect(sent).toHaveLength(0);
    expect(generectCalls).toBe(0);
  });

  it("needs Pro on Meerko Cloud, even with an own key saved earlier", async () => {
    await setProviderKey(db, secretBox, ws, "icypeas", "own-key-1234");
    await setPlan(db, ws, "free");
    const res = await findPhones(cloud, await newTable());
    expect(res.status).toBe(402);
    const { error } = await res.json();
    expect(error).toContain("Pro plan");
    expect(error).toContain("Icypeas");
    expect(error).not.toContain("Generect");
    expect(sent).toHaveLength(0);
  });

  it("runs on the workspace's own Icypeas key with no credits, on Pro and self-hosted", async () => {
    await setProviderKey(db, secretBox, ws, "icypeas", "own-key-1234");
    const before = await getBalance(db, ws);
    for (const app of [cloud, selfHosted]) {
      expect(await (await findPhones(app, await newTable())).json()).toMatchObject({ found: { phone: 1 }, creditsSpent: 0 });
      expect(sent.at(-1)!.key).toBe("own-key-1234");
    }
    expect(await getBalance(db, ws)).toBe(before);
  });

  it("an own Generect key doesn't find phones: without an Icypeas key it says which one to add", async () => {
    await cloud.request("/v1/provider-keys/icypeas", { method: "DELETE", headers: { authorization: `Bearer ${key}` } });
    await setProviderKey(db, secretBox, ws, "generect", "gen-own-5678");
    const res = await findPhones(selfHosted, await newTable());
    expect(res.status).toBe(503);
    expect((await res.json()).error).toContain("add your Icypeas key");
    expect(generectCalls).toBe(0);
  });
});
