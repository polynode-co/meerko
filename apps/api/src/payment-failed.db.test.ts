// A failed Pro renewal sends `payment_failed` to each owner of the paying workspace, once per renewal: the event behind
// the "Pro renewal payment failed" lifecycle email (#156).
import { randomBytes } from "node:crypto";
import Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { STRIPE_API_VERSION, STRIPE_EVENTS, type BillingConfig } from "@meerko/core";
import { createDb, eq, memberships, users, workspaces, type Db } from "@meerko/db";
import type { Analytics } from "./analytics.ts";
import { createApp } from "./app.ts";

describe.skipIf(!process.env.DATABASE_URL)("failed Pro renewals (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const run = randomBytes(4).toString("hex");
  const webhookSecret = "whsec_test";
  const customer = `cus_${run}`;

  const objects = new Map<string, Record<string, unknown>>();
  const fakeStripe = (async (input: string | URL) => {
    const id = new URL(String(input)).pathname.split("/").pop()!;
    const obj = objects.get(id);
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "request-id": "req_test" } });
    return obj ? json(obj) : json({ error: { type: "invalid_request_error", message: `No such object: ${id}` } }, 404);
  }) as typeof fetch;
  const stripe = new Stripe("sk_test_fake", { apiVersion: STRIPE_API_VERSION, httpClient: Stripe.createFetchHttpClient(fakeStripe), maxNetworkRetries: 0 });
  const billing: BillingConfig = { stripe, webhookSecret, prices: { pro: "price_pro", credits: "price_credits" }, appUrl: "https://app.example" };
  const captured: Parameters<Analytics["capture"]>[0][] = [];
  const analytics = {
    posthog: {},
    common: { app_env: "test" },
    capture: async (e: Parameters<Analytics["capture"]>[0]) => void captured.push(e),
    captureException: async () => {},
  } as unknown as Analytics;
  const app = createApp(db, { billing, analytics, credits: { enabled: true }, appUrl: "https://app.example" });

  let ws: string;
  const owners: string[] = [];
  beforeAll(async () => {
    ws = (await db.insert(workspaces).values({ name: `renewal-${run}`, stripeCustomerId: customer }).returning())[0]!.id;
    for (const n of [1, 2]) {
      const id = (await db.insert(users).values({ email: `owner${n}-${run}@acme.example` }).returning())[0]!.id;
      await db.insert(memberships).values({ userId: id, workspaceId: ws, role: "owner" });
      owners.push(id);
    }
  });
  afterAll(async () => {
    await db.delete(workspaces).where(eq(workspaces.id, ws));
    for (const id of owners) await db.delete(users).where(eq(users.id, id));
  });

  const deliver = (type: string, object: Record<string, unknown>) => {
    const payload = JSON.stringify({ id: `evt_${randomBytes(4).toString("hex")}`, object: "event", type, data: { object } });
    const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: webhookSecret });
    return app.request("https://api.example/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": signature } });
  };
  const invoice = (id: string, extra: Record<string, unknown>) => {
    objects.set(id, {
      id,
      object: "invoice",
      customer,
      status: "open",
      billing_reason: "subscription_cycle",
      attempt_count: 1,
      amount_due: 4900,
      currency: "usd",
      next_payment_attempt: Date.UTC(2026, 11, 16, 9) / 1000,
      parent: { type: "subscription_details", subscription_details: { subscription: "sub_1", metadata: { workspace_id: ws } } },
      ...extra,
    });
    return deliver("invoice.payment_failed", { id, object: "invoice" });
  };
  const failed = () => captured.filter((e) => e.event === "payment_failed");

  it("subscribes to invoice.payment_failed", () => {
    expect(STRIPE_EVENTS).toContain("invoice.payment_failed");
  });

  it("tells every owner on the renewal's first failed attempt, with the amount and the next try", async () => {
    expect((await invoice("in_cycle", {})).status).toBe(200);
    expect(failed().map((e) => e.distinctId).sort()).toEqual([...owners].sort());
    expect(failed()[0]).toMatchObject({ workspaceId: ws, properties: { invoice: "in_cycle", amount: "$49.00", next_attempt: "on 16 December 2026" } });
  });

  it("stays quiet for Stripe's retries, a renewal paid since, and a first checkout", async () => {
    captured.length = 0;
    await invoice("in_retry", { attempt_count: 2 });
    await invoice("in_paid", { status: "paid" });
    await invoice("in_create", { billing_reason: "subscription_create" });
    expect(failed()).toEqual([]);
  });

  // Both owners' accounts share the purchase, so it's counted once, on the first owner: the person `sign_up` is on.
  it("counts a purchase and a plan change once, as the workspace's first owner", async () => {
    captured.length = 0;
    objects.set("cs_pack", {
      id: "cs_pack",
      object: "checkout.session",
      mode: "payment",
      payment_status: "paid",
      customer,
      metadata: { workspace_id: ws, kind: "credits" },
      line_items: { object: "list", data: [{ id: "li_1", object: "item", quantity: 1, price: { id: "price_credits", object: "price" } }] },
    });
    await deliver("checkout.session.completed", { id: "cs_pack", object: "checkout.session", mode: "payment" });
    const sub = {
      id: "sub_1",
      object: "subscription",
      customer,
      status: "active",
      cancel_at_period_end: false,
      cancel_at: null,
      metadata: { workspace_id: ws, kind: "pro" },
      items: { object: "list", data: [{ id: "si_1", object: "subscription_item", current_period_end: 1_900_000_000 }] },
    };
    objects.set("sub_1", sub);
    await deliver("customer.subscription.created", sub);
    expect(captured.map((e) => [e.event, e.distinctId, e.workspaceId])).toEqual([
      ["credits_purchased", owners[0], ws],
      ["subscription_changed", owners[0], ws],
    ]);
  });
});
