import { randomBytes } from "node:crypto";
import Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addMonths, createSession, runAnnualCreditsTick, signInWithGoogle, stripeFromEnv, STRIPE_API_VERSION, type BillingConfig } from "@meerko/core";
import { and, createDb, creditLedger, eq, sql, users, workspaces, type Db } from "@meerko/db";
import { createApp } from "./app.ts";

describe.skipIf(!process.env.DATABASE_URL)("annual Pro (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const run = randomBytes(4).toString("hex");
  const email = `annual-${run}@billing-test.example`;
  const webhookSecret = "whsec_test";
  const prices = { pro: "price_pro", credits: "price_credits", proAnnual: "price_pro_annual" };

  const objects = new Map<string, Record<string, unknown>>();
  const calls: { method: string; path: string; body: string }[] = [];
  const fakeStripe = (async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    calls.push({ method, path: url.pathname, body: decodeURIComponent(String(init?.body ?? "")) });
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "request-id": "req_test" } });
    if (method === "POST" && url.pathname === "/v1/customers") return json({ id: `cus_${run}`, object: "customer" });
    if (method === "POST" && url.pathname === "/v1/checkout/sessions") return json({ id: "cs_new", object: "checkout.session", url: "https://checkout.stripe.test/cs_new" });
    const id = url.pathname.split("/").pop()!;
    const obj = objects.get(id);
    return obj ? json(obj) : json({ error: { type: "invalid_request_error", message: `No such object: ${id}` } }, 404);
  }) as typeof fetch;
  const stripe = new Stripe("sk_test_fake", { apiVersion: STRIPE_API_VERSION, httpClient: Stripe.createFetchHttpClient(fakeStripe), maxNetworkRetries: 0 });
  // Read from the environment as in production, with a coupon variable that's no longer used still set.
  const billing: BillingConfig = {
    ...stripeFromEnv({
      STRIPE_SECRET_KEY: "sk_test_fake",
      STRIPE_WEBHOOK_SECRET: webhookSecret,
      STRIPE_PRICE_PRO: prices.pro,
      STRIPE_PRICE_CREDITS: prices.credits,
      STRIPE_PRICE_PRO_ANNUAL: prices.proAnnual,
      STRIPE_COUPON_FOUNDING: "old_coupon",
      MEERKO_APP_URL: "https://app.example",
    })!,
    stripe,
  };
  const app = createApp(db, { billing, credits: { enabled: true }, appUrl: "https://app.example" });

  let workspaceId = "";
  let session = "";
  const customer = `cus_${run}`;
  beforeAll(async () => {
    const signedIn = await signInWithGoogle(db, { sub: `sub-${run}`, email, emailVerified: true, name: "Annual Test" }, "open");
    workspaceId = signedIn.workspaceId;
    session = (await createSession(db, signedIn.userId, workspaceId)).token;
  });
  afterAll(async () => {
    await db.delete(workspaces).where(eq(workspaces.id, workspaceId));
    await db.delete(users).where(eq(users.email, email));
  });

  const authed = (path: string, init: RequestInit = {}) =>
    app.request(`https://api.example${path}`, { ...init, headers: { authorization: `Bearer ${session}`, "content-type": "application/json" } });
  const checkout = async (interval?: "month" | "year") => {
    calls.length = 0;
    const res = await authed("/v1/billing/checkout", { method: "POST", body: JSON.stringify({ kind: "pro", ...(interval ? { interval } : {}) }) });
    expect(res.status).toBe(200);
    return calls.find((c) => c.path === "/v1/checkout/sessions")!.body;
  };
  const deliver = (type: string, object: Record<string, unknown>) => {
    const payload = JSON.stringify({ id: `evt_${randomBytes(4).toString("hex")}`, object: "event", type, data: { object } });
    const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: webhookSecret });
    return app.request("https://api.example/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": signature } });
  };

  it("shows both prices", async () => {
    const body = await (await authed("/v1/billing")).json();
    expect(body).toMatchObject({ prices: { month: 49, year: 490 }, interval: null });
  });

  it("sells monthly Pro unless the checkout asks for a year", async () => {
    const monthly = await checkout();
    expect(monthly).toContain("line_items[0][price]=price_pro");
    expect(monthly).not.toContain("price_pro_annual");
    expect(monthly).not.toContain("discounts");
    expect(monthly).toContain("allow_promotion_codes=true");
  });

  it("sends no discount on an annual checkout, even with STRIPE_COUPON_FOUNDING set", async () => {
    // A coupon Stripe would accept, so only the code can be what leaves it out.
    objects.set("old_coupon", { id: "old_coupon", object: "coupon", valid: true, max_redemptions: 50, times_redeemed: 0, percent_off: 50 });
    const annual = await checkout("year");
    expect(annual).toContain("line_items[0][price]=price_pro_annual");
    expect(annual).not.toContain("discounts");
    expect(annual).toContain("allow_promotion_codes=true");
    expect(calls.some((c) => c.path.startsWith("/v1/coupons"))).toBe(false);
  });

  it("grants annual Pro's credits every month of the paid year, once each", async () => {
    const start = new Date("2026-01-31T10:00:00Z");
    const end = addMonths(start, 12);
    const sub = {
      id: `sub_${run}`,
      object: "subscription",
      customer,
      status: "active",
      cancel_at_period_end: false,
      cancel_at: null,
      metadata: { workspace_id: workspaceId, kind: "pro" },
      items: {
        object: "list",
        data: [{ id: "si_1", object: "subscription_item", current_period_start: start.getTime() / 1000, current_period_end: end.getTime() / 1000, price: { id: prices.proAnnual, object: "price", recurring: { interval: "year" } } }],
      },
    };
    objects.set(sub.id, sub);
    await deliver("customer.subscription.created", sub);
    const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId));
    expect(ws).toMatchObject({ plan: "pro", billingInterval: "year" });
    expect((await (await authed("/v1/billing")).json()).interval).toBe("year");

    // Count the grants, not the balance: these months are in the past, so a credit-expiry pass elsewhere may lapse them.
    const grants = async () =>
      (
        await db
          .select({ n: sql<number>`count(*)::int`, credits: sql<number>`coalesce(sum(${creditLedger.delta}), 0)::int` })
          .from(creditLedger)
          .where(and(eq(creditLedger.workspaceId, workspaceId), eq(creditLedger.reason, "pro_monthly"), sql`${creditLedger.delta} > 0`))
      )[0]!;
    const before = await grants();
    // 31 Jan + 1 month is 28 Feb; by 1 Apr, months 2 and 3 (Feb 28, Mar 31) are due. Month 1 came with the invoice.
    await runAnnualCreditsTick(db, new Date("2026-04-01T00:00:00Z"));
    await runAnnualCreditsTick(db, new Date("2026-04-01T00:00:00Z"));
    expect((await grants()).n).toBe(before.n + 2);
    // Each month's credits follow monthly Pro's rule: they roll over one month, then lapse.
    const [feb] = await db
      .select({ expiresAt: creditLedger.expiresAt })
      .from(creditLedger)
      .where(and(eq(creditLedger.workspaceId, workspaceId), sql`${creditLedger.externalRef} like ${"%:m2"}`));
    expect(feb!.expiresAt?.toISOString().slice(0, 10)).toBe("2026-04-28");
    // By the end of the year, all 11 later months, never a 12th.
    await runAnnualCreditsTick(db, new Date(addMonths(start, 11).getTime() + 86_400_000));
    await runAnnualCreditsTick(db, new Date(end.getTime() - 1000));
    expect(await grants()).toEqual({ n: before.n + 11, credits: before.credits + 11 * 4900 });
  });
});
