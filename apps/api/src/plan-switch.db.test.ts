// Switching Pro between monthly and annual in the Stripe customer portal (#157). The portal is set up (core-infrastructure
// apps/meerko/app/stripe.tf) to keep the billing anchor: monthly → annual applies at once, invoiced pro rata as a
// `subscription_update`, with the year starting on the monthly period's start; annual → monthly waits for the paid year
// to end. These fixtures follow what Stripe did on a test clock in the dev sandbox.
import { randomBytes } from "node:crypto";
import Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addMonths, runAnnualCreditsTick, signInWithGoogle, STRIPE_API_VERSION, type BillingConfig } from "@meerko/core";
import { and, createDb, creditLedger, eq, sql, users, workspaces, type Db } from "@meerko/db";
import { createApp } from "./app.ts";

describe.skipIf(!process.env.DATABASE_URL)("switching Pro between monthly and annual (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const run = randomBytes(4).toString("hex");
  const email = `switch-${run}@billing-test.example`;
  const webhookSecret = "whsec_test";
  const prices = { pro: "price_pro", credits: "price_credits", proAnnual: "price_pro_annual" };

  const objects = new Map<string, Record<string, unknown>>();
  const fakeStripe = (async (input: string | URL) => {
    const id = new URL(String(input)).pathname.split("/").pop()!;
    const obj = objects.get(id);
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "request-id": "req_test" } });
    return obj ? json(obj) : json({ error: { type: "invalid_request_error", message: `No such object: ${id}` } }, 404);
  }) as typeof fetch;
  const stripe = new Stripe("sk_test_fake", { apiVersion: STRIPE_API_VERSION, httpClient: Stripe.createFetchHttpClient(fakeStripe), maxNetworkRetries: 0 });
  const billing: BillingConfig = { stripe, webhookSecret, prices, appUrl: "https://app.example" };
  const app = createApp(db, { billing, credits: { enabled: true }, appUrl: "https://app.example" });

  let workspaceId = "";
  const customer = `cus_${run}`;
  const subId = `sub_${run}`;
  beforeAll(async () => {
    workspaceId = (await signInWithGoogle(db, { sub: `sub-${run}`, email, emailVerified: true, name: "Switch Test" }, "open")).workspaceId;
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
  /** The subscription as Stripe reports it after a change, delivered as `customer.subscription.updated`. */
  const subscription = async (interval: "month" | "year", start: Date, end: Date) => {
    const sub = {
      id: subId,
      object: "subscription",
      customer,
      status: "active",
      cancel_at_period_end: false,
      cancel_at: null,
      metadata: { workspace_id: workspaceId, kind: "pro" },
      items: {
        object: "list",
        data: [{ id: "si_1", object: "subscription_item", current_period_start: start.getTime() / 1000, current_period_end: end.getTime() / 1000, price: { id: interval === "year" ? prices.proAnnual : prices.pro, object: "price", recurring: { interval } } }],
      },
    };
    objects.set(subId, sub);
    expect((await deliver("customer.subscription.updated", sub)).status).toBe(200);
  };
  const paidInvoice = async (id: string, billing_reason: string) => {
    objects.set(id, {
      id,
      object: "invoice",
      customer,
      status: "paid",
      billing_reason,
      parent: { type: "subscription_details", subscription_details: { subscription: subId, metadata: { workspace_id: workspaceId } } },
    });
    expect((await deliver("invoice.paid", { id, object: "invoice" })).status).toBe(200);
  };
  const grants = async () =>
    (
      await db
        .select({ n: sql<number>`count(*)::int` })
        .from(creditLedger)
        .where(and(eq(creditLedger.workspaceId, workspaceId), eq(creditLedger.reason, "pro_monthly"), sql`${creditLedger.delta} > 0`))
    )[0]!.n;
  const plan = async () => (await db.select({ plan: workspaces.plan, interval: workspaces.billingInterval }).from(workspaces).where(eq(workspaces.id, workspaceId)))[0];

  const start = new Date("2026-03-10T09:00:00Z");

  it("monthly → annual: the switch invoice grants nothing; the year's later months come on their dates, once", async () => {
    await subscription("month", start, addMonths(start, 1));
    await paidInvoice(`in_create_${run}`, "subscription_create");
    expect(await grants()).toBe(1);

    // Ten days in, the owner switches to annual: Stripe keeps the anchor, so the year runs from the monthly start.
    await subscription("year", start, addMonths(start, 12));
    await paidInvoice(`in_switch_${run}`, "subscription_update");
    await paidInvoice(`in_switch_${run}`, "subscription_update"); // redelivered
    expect(await plan()).toEqual({ plan: "pro", interval: "year" });
    expect(await grants()).toBe(1); // month 1 is the monthly invoice's grant, not a second one

    await runAnnualCreditsTick(db, new Date(addMonths(start, 1).getTime() + 3_600_000));
    await runAnnualCreditsTick(db, new Date(addMonths(start, 1).getTime() + 3_600_000));
    expect(await grants()).toBe(2);
    await runAnnualCreditsTick(db, new Date(addMonths(start, 12).getTime() - 1000));
    expect(await grants()).toBe(12); // one per month of the year, no more
  });

  it("annual → monthly at the end of the paid year: monthly renewals grant, the annual schedule stops", async () => {
    const next = addMonths(start, 12);
    await subscription("month", next, addMonths(next, 1));
    await paidInvoice(`in_cycle_${run}`, "subscription_cycle");
    expect(await plan()).toEqual({ plan: "pro", interval: "month" });
    expect(await grants()).toBe(13);
    await runAnnualCreditsTick(db, new Date(addMonths(next, 2).getTime()));
    expect(await grants()).toBe(13);
  });
});
