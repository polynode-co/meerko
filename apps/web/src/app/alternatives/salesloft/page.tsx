import type { Metadata } from "next";
import { ComparePage, type Comparison } from "@/components/compare/compare-page";
import { FREE_CREDITS, proPrices } from "@/lib/pricing";
import { site } from "@/lib/site";
import { salesloftSources as S } from "@/lib/sources";

export const metadata: Metadata = {
  // Targets "salesloft alternative" (110/mo, DataForSEO, US, Dec 2026; polynode-co/meerko#222).
  title: "Open-source Salesloft alternative for founders (2026) | Meerko",
  description: `Looking for a Salesloft alternative without a sales team? Salesloft's packages, dialer and forecasting next to Meerko, which finds leads and sends sequences from your own inbox, run from Claude or ChatGPT. Cloud from $${proPrices.month}/mo.`,
  alternates: { canonical: "/alternatives/salesloft" },
};

// Every Salesloft cell cites one of its own pages, checked 28 Dec 2026. Salesloft publishes no prices (quotes come from a
// call), so this page has no price table for it. Its pages don't say whether it has its own contact database, so neither
// does this one. MCP: the help article says reads only; a July 2026 post announced write-back, so recheck that row.
const salesloft: Comparison = {
  slug: "salesloft",
  name: "Salesloft",
  checkedOn: "28 Dec 2026",
  billing: "Salesloft prices by quote, per user; Meerko's prices are per month on monthly billing.",
  pitch: `A good Salesloft alternative for founders who run outbound from an AI agent is Meerko: an open-source outbound engine you run from Claude, ChatGPT or your coding agent. It finds leads and verifies their work emails, writes and sends sequences from your own mailboxes, checks for replies and drafts answers you approve. Salesloft is a sales engagement and forecasting platform for sales teams, priced per user. If you manage reps who call, need coaching and forecast a pipeline, Salesloft is stronger; if you're a founder without an SDR, self-host Meerko for free, or start on Meerko Cloud with ${FREE_CREDITS} free credits and Pro from $${proPrices.month}/mo.`,
  links: [
    ["Meerko in Claude", "/claude"],
    ["Meerko in ChatGPT", "/chatgpt"],
    ["How sequences work", "/docs/sequences"],
    ["Sign up", site.signupUrl],
  ],
  rows: [
    { label: "Built for", meerko: "Founders and small teams who run outbound from an AI agent", them: "Sales teams: account executives, sales reps, frontline managers, RevOps and sales leaders", source: S.pricing },
    { label: "Pricing", meerko: `Published: free to start, Pro $${proPrices.month}/mo (4,900 credits a month)`, them: "Per user, by quote after a 15-minute call; no prices on the pricing page", source: S.pricing },
    { label: "Finding leads", meerko: "People and company search, with work emails found and verified; misses are free", them: "A Buyer Identification Agent, and AI agents that research accounts", source: S.cadence },
    { label: "Outreach", meerko: "Email sequences", them: "Cadences with email, phone and social steps", source: S.cadence },
    { label: "Mailboxes", meerko: "Your own Gmail, Outlook or IMAP; unlimited mailboxes on Pro", them: "Connects to Gmail, Office 365, Exchange or SMTP/IMAP", source: S.email },
    {
      label: "AI assistant",
      meerko: "MCP server on every plan; your agent also finds leads, sends sequences and drafts replies you approve",
      them: "MCP server for Claude Desktop and ChatGPT, read-only: no updates, writes or deletes",
      source: S.mcp,
    },
  ],
  faq: [
    [
      "What is a good alternative to Salesloft?",
      "It depends on who does the selling. If you have a team of reps who call and email, with managers who coach and forecast, Salesloft is built for that. If you're a founder without an SDR, Meerko is an open-source alternative: Claude, ChatGPT or your coding agent finds leads and verifies their work emails, sends sequences from your own mailboxes and drafts the replies, which you approve.",
    ],
    [
      "How much does Salesloft cost?",
      "Salesloft doesn't list prices on its pricing page. It says pricing is per user, for packages and add-ons, and that a quote starts with a 15-minute call. The price depends on the package, the add-ons and how many people use it.",
    ],
    [
      "Does Salesloft work with Claude and ChatGPT?",
      "Yes, for reading data. Salesloft's help center says its MCP server supports Claude Desktop and ChatGPT and allows only reads. Meerko's MCP server comes with every plan, including Free, and also lets your agent build lists, send sequences from your mailboxes and draft replies.",
    ],
    [
      "Can Meerko replace Salesloft for a sales team?",
      "Not if you rely on its dialer, call coaching or forecasting: Meerko does none of those. It covers finding leads, email sequences and replies, run from an AI agent.",
    ],
    [
      "Did Salesloft merge with Clari?",
      "Yes. Salesloft's company page dates the merger to December 2025, and its packages now include Clari Forecast.",
    ],
    [
      "Is there an open-source alternative to Salesloft?",
      `Meerko is open source under AGPL-3.0. Self-host it for free with your own provider keys, or use Meerko Cloud, which starts free with ${FREE_CREDITS} credits.`,
    ],
  ],
  theyWin: [
    { text: "Calling and texting: an add-on dialer inside Salesloft, with pre-recorded voicemails and calls that managers can join live.", source: S.pricing },
    { text: "Team coaching: Conversation Intelligence in every package, and an add-on agent that surfaces coaching opportunities from calls.", source: S.pricing },
    { text: "Forecasting and pipeline inspection for sales leaders, with Clari Forecast and Inspect.", source: S.pricing },
    { text: "Multichannel cadences: phone and social steps alongside email, and a mobile app to run them.", source: S.cadence },
  ],
};

export default function SalesloftAlternativePage() {
  return <ComparePage c={salesloft} />;
}
