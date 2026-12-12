import { randomBytes } from "node:crypto";
import Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chargeCredits, getBalance, signInWithGoogle, STRIPE_API_VERSION, STRIPE_EVENTS, type BillingConfig } from "@meerko/core";
import { createDb, creditLedger, eq, users, workspaces, type Db } from "@meerko/db";
import { createApp } from "./app.ts";

describe.skipIf(!process.env.DATABASE_URL)("refunds and disputes take back unused pack credits (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const run = randomBytes(4).toString("hex");
  const email = `refunds-${run}@billing-test.example`;
  const webhookSecret = "whsec_test";
  const prices = { pro: "price_pro", credits: "price_credits" };

  // Stripe's API, faked: objects by id, and Checkout sessions listed by payment intent.
  const objects = new Map<string, Record<string, unknown>>();
  const fakeStripe = (async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "request-id": "req_test" } });
    if ((init?.method ?? "GET") === "GET" && url.pathname === "/v1/checkout/sessions") {
      const pi = url.searchParams.get("payment_intent");
      const data = [...objects.values()].filter((o) => o.object === "checkout.session" && o.payment_intent === pi);
      return json({ object: "list", data, has_more: false, url: "/v1/checkout/sessions" });
    }
    const id = url.pathname.split("/").pop()!;
    const obj = objects.get(id);
    return obj ? json(obj) : json({ error: { type: "invalid_request_error", message: `No such object: ${id}` } }, 404);
  }) as typeof fetch;
  const stripe = new Stripe("sk_test_fake", { apiVersion: STRIPE_API_VERSION, httpClient: Stripe.createFetchHttpClient(fakeStripe), maxNetworkRetries: 0 });
  const billing: BillingConfig = { stripe, webhookSecret, prices, appUrl: "https://app.example" };
  const app = createApp(db, { billing, credits: { enabled: true }, appUrl: "https://app.example" });

  let workspaceId = "";
  const customer = `cus_${run}`;
  beforeAll(async () => {
    workspaceId = (await signInWithGoogle(db, { sub: `sub-${run}`, email, emailVerified: true, name: "Refund Test" }, "open")).workspaceId;
  });
  afterAll(async () => {
    await db.delete(workspaces).where(eq(workspaces.id, workspaceId));
    await db.delete(users).where(eq(users.email, email));
  });

  const deliver = (type: string, object: Record<string, unknown>) => {
    const payload = JSON.stringify({ id: `evt_${randomBytes(4).toString("hex")}`, object: "event", type, data: { object } });
    const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: webhookSecret });
    return app.request("https://api.example/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": signature } });
  };
  /** A paid credit pack checkout and its charge, delivered so the credits are granted. */
  const buyPacks = async (tag: string, packs: number) => {
    objects.set(`cs_${tag}`, {
      id: `cs_${tag}`,
      object: "checkout.session",
      mode: "payment",
      payment_status: "paid",
      payment_intent: `pi_${tag}`,
      customer,
      metadata: { workspace_id: workspaceId, kind: "credits" },
      line_items: { object: "list", data: [{ id: `li_${tag}`, object: "item", quantity: packs, price: { id: prices.credits, object: "price" } }] },
    });
    objects.set(`ch_${tag}`, { id: `ch_${tag}`, object: "charge", amount: packs * 1210, amount_refunded: 0, payment_intent: `pi_${tag}` });
    expect((await deliver("checkout.session.completed", { id: `cs_${tag}`, object: "checkout.session", mode: "payment" })).status).toBe(200);
  };
  const refund = (tag: string, amountRefunded: number) => {
    objects.set(`ch_${tag}`, { ...objects.get(`ch_${tag}`)!, amount_refunded: amountRefunded });
    return deliver("charge.refunded", { id: `ch_${tag}`, object: "charge" });
  };
  const dispute = (id: string, tag: string, status: string, amount: number) => {
    objects.set(id, { id, object: "dispute", charge: `ch_${tag}`, amount, status });
    return deliver(status === "won" || status === "lost" || status === "warning_closed" ? "charge.dispute.closed" : "charge.dispute.created", { id, object: "dispute" });
  };
  const spend = (amount: number) => db.transaction((tx) => chargeCredits(tx, workspaceId, amount, "test_spend"));

  it("subscribes to the refund and dispute events it handles", () => {
    expect(STRIPE_EVENTS).toEqual(expect.arrayContaining(["charge.refunded", "charge.dispute.created", "charge.dispute.closed"]));
  });

  it("takes back the refunded share of a pack, partial then full, once per refund", async () => {
    await buyPacks("a", 2); // 200 free + 2000
    expect(await getBalance(db, workspaceId)).toBe(2200);

    // Half the payment refunded (tax included in the amount): half the pack's credits go.
    expect((await refund("a", 1210)).status).toBe(200);
    expect(await getBalance(db, workspaceId)).toBe(1200);
    expect((await refund("a", 1210)).status).toBe(200); // redelivered
    expect(await getBalance(db, workspaceId)).toBe(1200);

    // The rest refunded later: only what the first refund didn't take.
    await refund("a", 2420);
    await refund("a", 2420);
    expect(await getBalance(db, workspaceId)).toBe(200);
    const rows = await db.select({ delta: creditLedger.delta, reason: creditLedger.reason }).from(creditLedger).where(eq(creditLedger.workspaceId, workspaceId));
    expect(rows.filter((r) => r.reason === "refund").map((r) => r.delta).sort()).toEqual([-1000, -1000]);
  });

  it("never takes Pro's monthly credits or credits already spent, and never goes below zero", async () => {
    await buyPacks("b", 1); // 1200
    await db.insert(creditLedger).values({ workspaceId, delta: 4900, reason: "pro_monthly", externalRef: `stripe:in_${run}`, expiresAt: new Date(Date.now() + 30 * 86_400_000), remaining: 4900 });
    // Spending takes the monthly credits first, so the pack is still whole.
    await spend(900);
    expect(await getBalance(db, workspaceId)).toBe(5200);
    await refund("b", 1210);
    expect(await getBalance(db, workspaceId)).toBe(4200); // the pack's 1000 go, monthly credits stay

    await buyPacks("c", 1); // 5200: 4000 monthly left, 1200 that don't lapse
    await spend(4500); // all the monthly credits and 500 more: 700 left
    expect(await getBalance(db, workspaceId)).toBe(700);
    await refund("c", 1210);
    expect(await getBalance(db, workspaceId)).toBe(0); // wanted 1000, only 700 unused
  });

  it("takes credits while a dispute is open, gives them back when we win, keeps them gone when we lose", async () => {
    await buyPacks("d", 1);
    const start = await getBalance(db, workspaceId);
    await dispute("dp_won", "d", "needs_response", 1210);
    await dispute("dp_won", "d", "needs_response", 1210); // redelivered
    expect(await getBalance(db, workspaceId)).toBe(start - 1000);
    await dispute("dp_won", "d", "won", 1210);
    await dispute("dp_won", "d", "won", 1210);
    expect(await getBalance(db, workspaceId)).toBe(start);

    await buyPacks("e", 1);
    const before = await getBalance(db, workspaceId);
    await dispute("dp_lost", "e", "needs_response", 1210);
    await dispute("dp_lost", "e", "lost", 1210);
    expect(await getBalance(db, workspaceId)).toBe(before - 1000);
  });

  it("ignores inquiries and charges that aren't credit packs", async () => {
    await buyPacks("f", 1);
    const before = await getBalance(db, workspaceId);
    await dispute("dp_inquiry", "f", "warning_needs_response", 1210);
    await dispute("dp_inquiry", "f", "warning_closed", 1210);
    // A Pro invoice's charge: no Checkout session for credits behind it.
    objects.set("ch_pro", { id: "ch_pro", object: "charge", amount: 4900, amount_refunded: 4900, payment_intent: "pi_pro" });
    expect((await deliver("charge.refunded", { id: "ch_pro", object: "charge" })).status).toBe(200);
    expect(await getBalance(db, workspaceId)).toBe(before);
  });
});
