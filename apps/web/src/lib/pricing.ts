import { site } from "./site";

// The plan card and the pricing FAQ, shown on the home page and /pricing. Figures match packages/core (credits.ts,
// billing.ts: PRO_PRICES and the PLAN_ limits) and core-infrastructure apps/meerko/app/stripe.tf; the web app can't import
// core, so change them together. One plan to buy, Pro, that everybody starts for free, plus credit packs as the add-on.
// Self-hosting and volume deals are one row each under the card, not plans: there's nothing to buy for the first, and
// no enterprise tier yet for the second.

export const proPrices = { month: 49, year: 490 } as const;
export type BillingPeriod = keyof typeof proPrices;

/** What a year paid at once saves, in whole percent. */
export const yearSaving = Math.round(100 * (1 - proPrices.year / (12 * proPrices.month)));

/** Pro's price as the card shows it. Paid yearly, it's the price of one month and what the year costs. */
export function planPrice(period: BillingPeriod) {
  if (period === "month") return { amount: `$${proPrices.month}`, per: "/month" };
  return { amount: `$${Math.round(proPrices.year / 12)}`, per: `/month, $${proPrices.year} billed yearly` };
}

/** The credits a new Cloud workspace starts with (core credits.ts). */
export const FREE_CREDITS = 200;

export const plan = {
  credits: "4,900 credits every month.",
  cta: `Start free with ${FREE_CREDITS} credits`,
  href: site.signupUrl,
  note: "No card needed. Pay when you need more.",
  /** Everybody gets these, from the free credits on. */
  features: ["Finds leads and scores how well they fit", "Finds and checks work emails", "Sends and follows up from your own mailbox", "Drafts answers to replies"],
  /** Only on Pro. */
  paidFeatures: ["Unlimited mailboxes", "Phone numbers", "Your own data provider keys, 0 credits", "Email support"],
  free: `Not ready to pay? Your ${FREE_CREDITS} credits never expire, and you can keep sending from 1\u00a0mailbox for free.`,
  // Sign in (or up), then upgrade from settings, where Checkout starts (monthly or yearly).
  proHref: `${site.signupUrl}?next=${encodeURIComponent("/app/workspace#billing")}`,
};

/** The tools one plan replaces, by job: slugs of their pages under /alternatives (lib/content.ts). */
export const replacedTools = [
  { job: "Lead data", tools: ["clay", "apollo", "zoominfo"] },
  { job: "Email finder", tools: ["hunter", "snov", "rocketreach"] },
  { job: "Sending tool", tools: ["instantly", "lemlist", "smartlead"] },
];

export const pricingFaq = [
  ["Is self-hosting really free?", "Yes. Meerko is AGPL-3.0: run the whole stack on your own infra and bring your own provider keys. You pay us nothing; you pay your data providers directly."],
  ["What uses credits?", "Only data that costs us money: finding and verifying emails, and lead search. Sending, reply detection and drafts don't."],
  ["Do misses cost anything?", "No. If no email is found, or the lookup fails, you aren't charged."],
  ["Can I use my own Icypeas key on Cloud?", "On Pro, yes. Add it in Connections (or with `meerko keys set icypeas`) and lookups run on your key, with no credits charged. On Free, lookups use Meerko's keys and your credits. Self-hosted, your own keys are always free."],
  ["What happens when I run out?", "Lookups stop until you add credits. Top up in Settings on any plan, in packs of 1,000 credits for $10. Sequences, reply detection and drafts keep running."],
  ["Do credits expire?", "Free and bought credits never expire. Pro's monthly credits roll over one month: what you don't use in the month they arrive is still yours the month after, then it lapses. Spending always uses the credits that lapse soonest first."],
  ["Is there a yearly plan?", "Yes: Pro is $490 a year, about $41 a month, with the same 4,900 credits arriving each month."],
  ["How do I cancel Pro?", "In Settings → Manage billing. Pro runs to the end of the month or year you paid for, then you're back on Free. Pro's monthly credits end with it; credits you bought stay."],
  ["Can I move from Cloud to self-hosted?", "Any time. It's the same code: ask us for an export of your workspace and load it into your own Postgres."],
];
