import { randomBytes } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { apiKeys, createDb, dataTables, eq, mailboxes, sequences, tableRows, workspaces, type Db } from "@meerko/db";
import { getOnboarding } from "./onboarding.ts";

// Needs Postgres: `pnpm db:up && pnpm db:migrate`, then run with DATABASE_URL set.
describe.skipIf(!process.env.DATABASE_URL)("getOnboarding (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const created: string[] = [];
  let ws: string;
  const ticked = async () => {
    const o = await getOnboarding(db, ws);
    return { done: o.steps.filter((s) => s.done).map((s) => s.id), next: o.next_step, count: o.done_count };
  };

  beforeEach(async () => {
    ws = (await db.insert(workspaces).values({ name: `onboarding-${randomBytes(4).toString("hex")}` }).returning())[0]!.id;
    created.push(ws);
  });
  afterAll(async () => {
    for (const id of created) await db.delete(workspaces).where(eq(workspaces.id, id));
  });

  it("starts with nothing done and asks to connect an AI", async () => {
    expect(await ticked()).toEqual({ done: [], next: "connect_ai", count: 0 });
  });

  it("ticks each step from the workspace's data", async () => {
    // An API key counts once it has been used, not when it's made.
    const key = (await db.insert(apiKeys).values({ workspaceId: ws, name: "k", keyHash: randomBytes(16).toString("hex"), prefix: "mk_" }).returning())[0]!;
    expect((await ticked()).done).toEqual([]);
    await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, key.id));
    expect(await ticked()).toEqual({ done: ["connect_ai"], next: "find_leads", count: 1 });

    const table = (await db.insert(dataTables).values({ workspaceId: ws, name: "Leads", rowCount: 2 }).returning())[0]!;
    await db.insert(tableRows).values([{ tableId: table.id, data: { first_name: "Ada", email: "" } }, { tableId: table.id, data: { first_name: "Grace" } }]);
    expect(await ticked()).toEqual({ done: ["connect_ai", "find_leads"], next: "find_emails", count: 2 });

    await db.insert(tableRows).values({ tableId: table.id, data: { first_name: "Alan", email: "alan@acme.example" } });
    expect((await ticked()).next).toBe("connect_mailbox");

    await db.insert(mailboxes).values({ workspaceId: ws, provider: "gmail_imap", email: `box-${randomBytes(4).toString("hex")}@acme.example`, encryptedPassword: "x" });
    expect((await ticked()).next).toBe("start_sequence");

    // A draft isn't started.
    const seq = (await db.insert(sequences).values({ workspaceId: ws, tableId: table.id, name: "First" }).returning())[0]!;
    expect((await ticked()).next).toBe("start_sequence");
    await db.update(sequences).set({ status: "paused" }).where(eq(sequences.id, seq.id));
    expect(await ticked()).toEqual({ done: ["connect_ai", "find_leads", "find_emails", "connect_mailbox", "start_sequence"], next: null, count: 5 });
  });

  it("reads icp_set from the workspace's ICP, without ticking any of the five steps", async () => {
    expect((await getOnboarding(db, ws)).milestones.icp_set).toBe(false);
    await db.update(workspaces).set({ icp: { titles: ["Founder"] } }).where(eq(workspaces.id, ws));
    const o = await getOnboarding(db, ws);
    expect(o.milestones).toMatchObject({ icp_set: true, ai_client_connected: false });
    expect(o.done_count).toBe(0);
  });

  it("skips connecting an AI for leads found in the dashboard, but leaves it unticked", async () => {
    await db.insert(dataTables).values({ workspaceId: ws, name: "Leads", rowCount: 1 });
    expect(await ticked()).toEqual({ done: ["find_leads"], next: "find_emails", count: 1 });
  });
});
