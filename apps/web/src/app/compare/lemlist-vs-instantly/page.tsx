import type { Metadata } from "next";
import { VersusPage, type Versus } from "@/components/compare/versus-page";
import { FREE_CREDITS, proPrices } from "@/lib/pricing";
import { site } from "@/lib/site";
import { instantlySources, lemlistSources } from "@/lib/sources";

export const metadata: Metadata = {
  // Targets "lemlist vs instantly" (50/mo) and "instantly vs lemlist" (40) (DataForSEO, US, Dec 2026).
  title: "lemlist vs Instantly: which fits your outbound? (2026) | Meerko",
  description:
    "lemlist vs Instantly compared on sending, warm-up, lead data, channels, MCP and monthly prices, from each vendor's own pages, plus an open-source option.",
  alternates: { canonical: "/compare/lemlist-vs-instantly" },
};

// Prices as on /alternatives/lemlist and /alternatives/instantly (change them there and here together). Every fact on
// this page was checked on the vendors' pricing pages and MCP docs on 28 Dec 2026.
const lemlistVsInstantly: Versus = {
  slug: "lemlist-vs-instantly",
  checkedOn: "28 Dec 2026",
  intro:
    "The short answer to lemlist vs Instantly: pick lemlist if you want LinkedIn, SMS and calls next to email, and Instantly if you want to send cold email at volume from many accounts. Both include warm-up, sell lead data and host an MCP server, so an AI agent can run either one, with the campaigns sending on their platform. If you'd rather your agent ran outbound on open-source code, from your own inbox, Meerko is a third option.",
  links: [
    ["Meerko in Claude", "/claude"],
    ["Meerko in ChatGPT", "/chatgpt"],
    ["Sequences docs", "/docs/sequences"],
    ["Sign up", site.signupUrl],
  ],
  rows: [
    { label: "Paid plans from", a: "$69/mo (Email)", aSource: lemlistSources.pricing, b: "$47/mo (Growth)", bSource: instantlySources.pricing },
    { label: "Entry plan volume", a: "50,000 emails a month", aSource: lemlistSources.pricing, b: "5,000 emails and 1,000 uploaded contacts a month", bSource: instantlySources.pricing },
    { label: "Email accounts", a: "Unlimited senders on Email, 5 per user on Multichannel", aSource: lemlistSources.pricing, b: "Unlimited", bSource: instantlySources.pricing },
    { label: "Warm-up", a: "lemwarm, included in all plans", aSource: lemlistSources.pricing, b: "Unlimited email warmup on the outreach plans", bSource: instantlySources.pricing },
    { label: "Channels", a: "Email; LinkedIn, SMS and calls on Multichannel", aSource: lemlistSources.pricing, b: "Email; its pricing page lists no other channels", bSource: instantlySources.pricing },
    { label: "Lead data", a: "650M+ lead database; data add-on from $20/mo", aSource: lemlistSources.pricing, b: "450M+ lead database, via Instantly Credits from $47/mo", bSource: instantlySources.pricing },
    { label: "Replies", a: "Inbox your assistant can also read and answer from", aSource: lemlistSources.mcpTools, b: "CRM with Unibox, from Hypergrowth", bSource: instantlySources.pricing },
    { label: "From an AI assistant", a: "Hosted MCP server at app.lemlist.com/mcp", aSource: lemlistSources.mcpSetup, b: "Hosted MCP server at mcp.instantly.ai", bSource: instantlySources.mcp },
  ],
  a: {
    name: "lemlist",
    logo: "/logos/lemlist.png",
    alternative: "/alternatives/lemlist",
    pickIf: [
      { text: "You want LinkedIn, SMS and calls in the same sequences as email (Multichannel).", source: lemlistSources.pricing },
      { text: "You're a team that emails a lot from the start: Email has unlimited users and 50,000 emails a month.", source: lemlistSources.pricing },
    ],
    pricing: {
      plans: [
        { name: "Email", price: "$69/mo", detail: "Unlimited users and senders, 50,000 emails a month, warm-up, MCP and CLI." },
        { name: "Multichannel", price: "$109/mo", detail: "Per user: 5 senders per user, unlimited emails and messages, LinkedIn, SMS and calls." },
        { name: "Enterprise", price: "Custom", detail: "Priced by lemlist's sales team." },
        { name: "Lead data add-on", price: "$20/mo", detail: "2,000 credits a month, enough for 400 emails." },
      ],
      note: "Monthly billing. Quarterly billing saves 10% and yearly 20% ($55/mo Email, $87 per user/mo Multichannel, $16/mo lead data).",
      source: lemlistSources.pricing,
    },
  },
  b: {
    name: "Instantly",
    logo: "/logos/instantly.png",
    alternative: "/alternatives/instantly",
    pickIf: [
      { text: "You only need email, and want a lower entry price ($47/mo) with unlimited accounts and warmup.", source: instantlySources.pricing },
      { text: "You send at volume: outreach plans go up to 500,000 emails a month before Enterprise.", source: instantlySources.pricing },
    ],
    pricing: {
      plans: [
        { name: "Growth", price: "$47/mo", detail: "Unlimited email accounts and warmup, 5,000 emails and 1,000 uploaded contacts a month." },
        { name: "Hypergrowth", price: "$107/mo", detail: "125,000 emails and 25,000 uploaded contacts a month, CRM with Unibox." },
        { name: "Light Speed", price: "$358/mo", detail: "500,000 emails and 100,000 uploaded contacts a month." },
        { name: "Enterprise", price: "Custom", detail: "More than 500,000 emails a month." },
      ],
      note: "Outreach plans, monthly billing. Leads are a separate subscription: Instantly Credits from $47/mo (1,500–2,000 credits and the 450M+ lead database). Instantly also sells bundles of both.",
      source: instantlySources.pricing,
    },
  },
  faq: [
    [
      "Is lemlist or Instantly cheaper?",
      "Instantly has the lower entry price: Growth is $47 a month against $69 for lemlist's Email plan, on monthly billing. The volume differs, though: Growth covers 5,000 emails a month and lemlist's Email plan 50,000. Instantly's next plan, Hypergrowth, is $107 for 125,000.",
    ],
    [
      "Do lemlist and Instantly include email warm-up?",
      "Yes. lemlist says lemwarm is included in all its plans, and Instantly lists unlimited email warmup on its outreach plans.",
    ],
    [
      "Do lemlist and Instantly include lead data?",
      "Both have a B2B lead database, paid for with credits. lemlist lists 650M+ leads and a data add-on from $20 a month; Instantly lists 450M+ leads on its separate Instantly Credits plans, from $47 a month.",
    ],
    [
      "Can Claude or ChatGPT run lemlist or Instantly?",
      "Yes. Both vendors host an MCP server, so an assistant can build campaigns, add leads and read replies in your account. The campaigns still send from lemlist or Instantly.",
    ],
    [
      "Is there an open-source alternative to lemlist and Instantly?",
      `Meerko is open source under AGPL-3.0. Your AI agent uses it to find and verify emails, send sequences from your own Gmail, Outlook or IMAP mailbox and draft replies you approve. It sends email only and has no warm-up network. Self-host it for free, or start on Meerko Cloud with ${FREE_CREDITS} free credits; Pro is $${proPrices.month}/mo.`,
    ],
  ],
  guides: ["lemlist-mcp", "instantly-mcp"],
};

export default function LemlistVsInstantlyPage() {
  return <VersusPage v={lemlistVsInstantly} />;
}
