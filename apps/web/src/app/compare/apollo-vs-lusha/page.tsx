import type { Metadata } from "next";
import { VersusPage, type Versus } from "@/components/compare/versus-page";
import { FREE_CREDITS, proPrices } from "@/lib/pricing";
import { site } from "@/lib/site";
import { apolloSources, lushaSources } from "@/lib/sources";

export const metadata: Metadata = {
  // Targets "apollo vs lusha" and "lusha vs apollo" (polynode-co/meerko#223).
  title: "Apollo vs Lusha: data, outreach and pricing compared (2026) | Meerko",
  description:
    "Apollo vs Lusha side by side: contact data, browser extension, email outreach, AI assistants and monthly prices, from each vendor's own pages. Plus an open-source option if you're choosing Lusha vs Apollo for an AI agent.",
  alternates: { canonical: "/compare/apollo-vs-lusha" },
};

// Checked 28 Dec 2026 on each vendor's own pages, monthly billing, in USD. Plan facts are the same as on
// /alternatives/apollo and /alternatives/lusha: change them there and here together. Apollo's pricing page shows a
// month's credits under "Monthly billing" and a year's under "Annual billing" (75 and 900 on Free).
const apolloVsLusha: Versus = {
  slug: "apollo-vs-lusha",
  checkedOn: "28 Dec 2026",
  intro: `Apollo vs Lusha comes down to how much outreach you want in the same tool. Apollo pairs a contact database with sequences, a dialer and deal management. Lusha centers on contact data you reveal from its browser extension, with simpler email sequences included. If you're a founder running outbound from an AI agent, both connect to Claude and ChatGPT, and Meerko is a third, open-source option: your agent finds and verifies work emails, then sends the outreach from your own inbox.`,
  links: [
    ["Meerko in Claude", "/claude"],
    ["Meerko in ChatGPT", "/chatgpt"],
    ["Find and verify emails", "/docs/emails"],
    ["Sign up", site.signupUrl],
  ],
  rows: [
    { label: "Paid plans from", a: "$65/mo per seat (Basic, 2,500 credits a month)", aSource: apolloSources.pricing, b: "$49.90/mo (Starter, 1 seat, 400 credits a month)", bSource: lushaSources.pricing },
    { label: "Free plan", a: "75 credits a month, 2 sequences", aSource: apolloSources.pricing, b: "40 credits a month, email sequences included", bSource: lushaSources.pricing },
    { label: "Contact data (vendor's own count)", a: "240M+ contacts, 30M+ companies", aSource: apolloSources.data, b: "515M+ contacts, 29M+ companies", bSource: lushaSources.data },
    { label: "Cost of a contact", a: "1 credit per email, 8 per phone number", aSource: apolloSources.pricing, b: "1 credit per verified email, 5 per phone number", bSource: lushaSources.pricing },
    { label: "Unused credits", a: "Expire at the end of each billing cycle", aSource: apolloSources.pricing, b: "On monthly Pro and Premium, roll over up to twice the monthly limit; not on Free or Starter", bSource: lushaSources.pricing },
    { label: "Browser extension", a: "Chrome, on every plan: company websites, your CRM and Gmail", aSource: apolloSources.extension, b: "Chrome, on every plan: LinkedIn, CRMs, any website and Gmail", bSource: lushaSources.pricing },
    { label: "Email outreach", a: "Unlimited sequences from Basic; 250 emails a day on Free and Basic, unlimited on Professional", aSource: apolloSources.pricing, b: "Engage, at no extra charge: up to 1,000 emails a day", bSource: lushaSources.engage },
    { label: "Mailboxes you send from", a: "Gmail on Free; Microsoft or any other provider on paid plans", aSource: apolloSources.pricing, b: "Gmail or Outlook", bSource: lushaSources.engage },
    { label: "In Claude and ChatGPT", a: "MCP on every plan: search, enrich, and build and manage sequences", aSource: apolloSources.mcpProduct, b: "MCP on every plan: contacts, companies, buying signals and lookalikes", bSource: lushaSources.mcp },
  ],
  a: {
    name: "Apollo",
    logo: "/logos/apollo.png",
    alternative: "/alternatives/apollo",
    pickIf: [
      { text: "You want contact data, sequences and deal management in one platform.", source: apolloSources.pricing },
      { text: "You need more credits at the entry price: 2,500 a month on Basic.", source: apolloSources.pricing },
      { text: "You want to build and run sequences from Claude or ChatGPT inside Apollo.", source: apolloSources.mcpProduct },
    ],
    pricing: {
      plans: [
        { name: "Free", price: "$0", detail: "75 credits a month, 2 sequences and the browser extension. No time limit." },
        { name: "Basic", price: "$65/mo", detail: "Per seat: 2,500 credits a month, unlimited sequences and CRM integrations." },
        { name: "Professional", price: "$99/mo", detail: "Per seat: 4,000 credits a month, A/B testing and more mailboxes per user." },
        { name: "Organization", price: "Custom", detail: "Billed annually only, through sales, with custom credits." },
      ],
      note: "Per seat, monthly billing, before tax. Billed annually, Basic is $49 and Professional $79 a seat a month, with the year's credits upfront. All seats on an account are on the same plan.",
      source: apolloSources.pricing,
    },
  },
  b: {
    name: "Lusha",
    logo: "/logos/lusha.png",
    alternative: "/alternatives/lusha",
    pickIf: [
      { text: "You mostly need emails and phone numbers while you browse LinkedIn, your CRM or company sites.", source: lushaSources.extension },
      { text: "You look up a lot of phone numbers: 5 credits each, and unused credits roll over on monthly Pro and Premium.", source: lushaSources.pricing },
      { text: "You're a team of two on a small budget: Pro includes 2 seats for $69.90 a month.", source: lushaSources.pricing },
    ],
    pricing: {
      plans: [
        { name: "Free", price: "$0", detail: "40 credits a month, 1 seat, the browser extension and email sequences." },
        { name: "Starter", price: "$49.90/mo", detail: "400 credits a month, 1 seat, adds lookalikes and bulk enrichment." },
        { name: "Pro", price: "$69.90/mo", detail: "600 credits a month, 2 seats included, adds the API, signals and webhooks." },
        { name: "Premium", price: "$399.90/mo", detail: "3,400 credits a month, 5 seats included, adds team management and credit allocation." },
      ],
      note: "Monthly billing, in US dollars before tax. Billed annually, Starter is $37.45, Pro $52.45 and Premium $299.95 a month, with the year's credits upfront. Scale is custom, through sales. Each plan's price is its entry price; more credits cost more.",
      source: lushaSources.pricing,
    },
  },
  faq: [
    [
      "Is Apollo or Lusha better?",
      "It depends on the job. Apollo fits if you want contact data, sequences, a dialer and deal management in one platform. Lusha fits if you mainly want emails and phone numbers from a browser extension, with simple email sequences included. Both have a free plan, so you can test each one's data on your own market first.",
    ],
    [
      "Is Lusha cheaper than Apollo?",
      "Lusha's entry price is lower: Starter is $49.90 a month against $65 a seat for Apollo's Basic, on monthly billing. Apollo's plan includes more credits, 2,500 a month against 400. Both charge 1 credit for an email; a phone number costs 8 credits on Apollo and 5 on Lusha.",
    ],
    [
      "Does Lusha send emails like Apollo?",
      "Yes, both send email sequences. Lusha Engage comes at no extra charge, needs a Gmail or Outlook account and sends up to 1,000 emails a day. Apollo includes 2 sequences on Free and unlimited sequences from Basic, with A/B testing from Professional.",
    ],
    [
      "Do Apollo and Lusha work with Claude and ChatGPT?",
      "Yes. Both offer an MCP server on every plan, including Free. Apollo's lets your assistant search, enrich contacts and manage Apollo sequences. Lusha's gives it contacts, companies, buying signals and lookalikes.",
    ],
    [
      "Is there an open-source alternative to Apollo and Lusha?",
      `Meerko is open source under AGPL-3.0. Your AI agent finds and verifies work emails, sends sequences from your own Gmail, Outlook or IMAP mailbox and drafts replies you approve. It has no browser extension. Self-host it for free, or use Meerko Cloud: ${FREE_CREDITS} free credits to start, and Pro at $${proPrices.month} a month.`,
    ],
  ],
  guides: ["apollo-mcp"],
};

export default function ApolloVsLushaPage() {
  return <VersusPage v={apolloVsLusha} />;
}
