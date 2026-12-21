import type { Metadata } from "next";
import { ComparePage, type Comparison } from "@/components/compare/compare-page";
import { FREE_CREDITS, proPrices } from "@/lib/pricing";
import { site } from "@/lib/site";
import { rocketreachSources } from "@/lib/sources";

export const metadata: Metadata = {
  // Targets "rocketreach alternative" (polynode-co/meerko#193).
  title: "Open-source RocketReach alternative & RocketReach pricing (2026) | Meerko",
  description: `Looking for a RocketReach alternative you run from Claude or ChatGPT? RocketReach's plans, lookups and exports next to Meerko, which finds verified emails and sends from your own inbox. Cloud from $${proPrices.month}/mo.`,
  alternates: { canonical: "/alternatives/rocketreach" },
};

// Every RocketReach cell cites its pricing page, unlimited lookups FAQ, MCP, Chrome extension or Sequences page, checked
// 21 Dec 2026, in USD, individual plans.
const rocketreach: Comparison = {
  slug: "rocketreach",
  name: "RocketReach",
  checkedOn: "21 Dec 2026",
  pitch: `A good RocketReach alternative for founders who run outbound from an AI agent is Meerko: an open-source outbound engine you run from Claude, ChatGPT or your coding agent. It finds and verifies work emails, then writes and sends sequences from your own mailboxes, checks for replies and drafts answers you approve. RocketReach is a contact lookup tool for emails and phone numbers, with a Chrome extension, an MCP server and its own email sequences from one connected mailbox. Self-host Meerko for free, or start on Meerko Cloud with ${FREE_CREDITS} free credits and Pro from $${proPrices.month}/mo.`,
  links: [
    ["Meerko in Claude", "/claude"],
    ["Meerko in ChatGPT", "/chatgpt"],
    ["Find and verify emails", "/docs/emails"],
    ["Sign up", site.signupUrl],
  ],
  rows: [
    { label: "Paid plans from", meerko: `$${proPrices.month}/mo (Pro, 4,900 credits a month)`, them: "$39/mo (Essentials, 100 lookups a month), or $19/mo billed annually", source: rocketreachSources.pricing },
    { label: "Free plan", meerko: `${FREE_CREDITS} credits once, 1 mailbox`, them: "Free account: search people and companies without credits, and connect the MCP server", source: rocketreachSources.mcp },
    { label: "Email lookups", meerko: "5 credits per email found, 1 per verification; misses are free", them: "Unlimited on annual plans, with a fair-use limit of 10,000 lookups a month", source: rocketreachSources.unlimited },
    { label: "Exports, bulk and API lookups", meerko: "Leads stay in your tables, readable through MCP, CLI and REST API on every plan", them: "Counted: 1,200 a year on Essentials, 3,600 on Pro + Phone, 20,000 on Ultimate + Phone (annual)", source: rocketreachSources.pricing },
    { label: "Sequences", meerko: "From your own Gmail, Outlook or IMAP; unlimited mailboxes on Pro", them: "One Gmail or Outlook mailbox per user; sent Monday to Friday in business hours", source: rocketreachSources.sequences },
    {
      label: "AI assistant & API",
      meerko: "Every plan: MCP server, CLI and REST API; your agent also sends, reads replies and drafts answers",
      them: "MCP on free and paid plans, for Claude, ChatGPT and about 30 AI platforms: search, lookup and email verification",
      source: rocketreachSources.mcp,
    },
  ],
  pricing: {
    plans: [
      { name: "Essentials", price: "$39/mo", detail: "Verified personal and professional emails, 100 lookups and 100 exports a month, up to 500 emails a day, MCP and API." },
      { name: "Pro + Phone", price: "$79/mo", detail: "Adds mobile and direct phone numbers, 250 lookups and exports a month, technographics, Autopilot and CRM integrations." },
      { name: "Ultimate + Phone", price: "$169/mo", detail: "1,000 lookups and exports a month, Salesforce and HubSpot custom mapping, intent data and healthcare data." },
    ],
    note: "Monthly billing for individuals as listed on RocketReach's pricing page, in US dollars. Billed annually, Essentials is $19, Pro + Phone $52 and Ultimate + Phone $115 a month, with unlimited email lookups (fair use) and 1,200, 3,600 or 20,000 exports a year. Team plans are priced per seat; Enterprise is custom, through sales.",
    source: rocketreachSources.pricing,
  },
  faq: [
    [
      "What is a good alternative to RocketReach?",
      "It depends on what you need. If you mainly look up emails and phone numbers, from a large database or a Chrome extension while you browse, RocketReach covers that. If you run outbound from an AI agent, Meerko is an open-source alternative: Claude, ChatGPT or your coding agent finds and verifies work emails, sends sequences from your own mailboxes and drafts the replies, which you approve.",
    ],
    [
      "How much does RocketReach cost?",
      "On monthly billing, RocketReach's pricing page lists Essentials at $39, Pro + Phone at $79 and Ultimate + Phone at $169 a month for individuals. Billed annually, they cost $19, $52 and $115 a month. Team plans are priced per seat, and Enterprise is custom.",
    ],
    [
      "What's the difference between a RocketReach lookup and an export?",
      "In RocketReach's words, a lookup pulls a person's contact data and stores it in RocketReach, while an export downloads it as a CSV or moves it to another system such as a CRM. API lookups, bulk lookups and list uploads use exports. Annual plans have unlimited lookups, with a fair-use limit of 10,000 a month, but a fixed number of exports a year.",
    ],
    [
      "Does RocketReach work with Claude and ChatGPT?",
      "Yes. RocketReach has an MCP server on free and paid plans, with a Claude connector and a ChatGPT plugin, for searching people and companies, looking up contacts and verifying emails with your RocketReach credits. Meerko's MCP server, CLI and REST API also come with every plan, and its tools let your agent send sequences from your mailboxes and draft replies too.",
    ],
    [
      "Is there an open-source alternative to RocketReach?",
      `Meerko is open source under AGPL-3.0. Self-host it for free with your own provider keys, or use Meerko Cloud, which starts free with ${FREE_CREDITS} credits.`,
    ],
  ],
  theyWin: [
    { text: "Lookup coverage: RocketReach says it searches 700M+ professional profiles and 60M+ companies.", source: rocketreachSources.mcp },
    { text: "A Chrome extension that finds contacts on social networks and company websites while you browse.", source: rocketreachSources.extension },
    { text: "Unlimited email lookups on annual plans (fair use), and mobile and direct phone numbers on Pro + Phone and above.", source: rocketreachSources.pricing },
    { text: "Salesforce, Outreach, HubSpot, Salesloft and Bullhorn integrations, plus intent data on Ultimate.", source: rocketreachSources.pricing },
  ],
};

export default function RocketReachAlternativePage() {
  return <ComparePage c={rocketreach} />;
}
