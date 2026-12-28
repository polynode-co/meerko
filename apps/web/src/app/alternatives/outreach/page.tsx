import type { Metadata } from "next";
import { ComparePage, type Comparison } from "@/components/compare/compare-page";
import { FREE_CREDITS, proPrices } from "@/lib/pricing";
import { site } from "@/lib/site";
import { outreachSources as S } from "@/lib/sources";

export const metadata: Metadata = {
  // Targets "outreach alternative" (polynode-co/meerko#225). "Outreach.io" so it isn't read as the generic word.
  title: "Open-source Outreach.io alternative for founders (2026) | Meerko",
  description: `Looking for an Outreach alternative without an SDR team? Outreach.io's sales engagement platform next to Meerko, which finds leads and sends sequences from your own inbox, run from Claude or ChatGPT. Open source, Cloud from $${proPrices.month}/mo.`,
  alternates: { canonical: "/alternatives/outreach" },
};

// Every Outreach cell cites one of its own pages, checked 28 Dec 2026 (outreach.io now redirects to outreach.ai; support
// and developer docs are still on outreach.io). Outreach publishes no prices, so this page has no price table for it.
const outreach: Comparison = {
  slug: "outreach",
  name: "Outreach.io",
  checkedOn: "28 Dec 2026",
  pitch: `A good Outreach alternative for founders who run outbound from an AI agent, without an SDR team, is Meerko: an open-source outbound engine you run from Claude, ChatGPT or your coding agent. It finds leads and verifies their work emails, sends sequences from your own inbox, checks for replies and drafts answers you approve. Outreach (outreach.io, now at outreach.ai) is an enterprise sales engagement platform: sequences, calling, coaching, deal management and forecasting for whole revenue teams. If you manage a team of reps, Outreach is stronger; if you do the selling yourself, self-host Meerko for free, or start on Meerko Cloud with ${FREE_CREDITS} free credits and Pro from $${proPrices.month}/mo.`,
  links: [
    ["Meerko in Claude", "/claude"],
    ["Meerko in ChatGPT", "/chatgpt"],
    ["How sequences work", "/docs/sequences"],
    ["Sign up", site.signupUrl],
  ],
  rows: [
    { label: "Built for", meerko: "Founders and small teams running outbound from an AI agent", them: "Revenue teams: sales leaders, account executives, SDRs and RevOps", source: S.pricing },
    { label: "Pricing", meerko: `Published: free to start, Pro $${proPrices.month}/mo (4,900 credits a month)`, them: "Not published; a fee per user plus AI credits, quoted by sales", source: S.pricing },
    { label: "Lead data", meerko: "People and company search, with work emails found and verified", them: "Smart Data Enrichment, through the third-party data providers you connect", source: S.enrichment },
    { label: "Sending", meerko: "Sequences from your own Gmail, Outlook or IMAP; unlimited mailboxes on Pro", them: "Sequences from each user's own mailbox, such as Gmail or Office 365, with a mailbox limit per user", source: S.mailbox },
    { label: "Channels", meerko: "Email", them: "Email, calls, LinkedIn and SMS", source: S.engagement },
    {
      label: "AI assistant",
      meerko: "MCP server on every plan: find leads, send sequences and draft replies",
      them: "MCP server for Claude, ChatGPT and others: search records, build sequences and enroll prospects; needs a licensed seat and Amplify",
      source: S.mcp,
    },
  ],
  faq: [
    [
      "What is a good alternative to Outreach.io?",
      "It depends on your team. If you manage reps and need calling, coaching, deal management and forecasting in one place, Outreach covers that. If you're a founder without an SDR team, Meerko is an open-source alternative: Claude, ChatGPT or your coding agent finds leads and verifies their work emails, sends sequences from your own mailboxes and drafts the replies, which you approve.",
    ],
    [
      "How much does Outreach.io cost?",
      `Outreach doesn't publish prices. Its pricing page describes a fee per user plus AI credits for what its agents do, in packages quoted by its sales team. Meerko's prices are public: free to start, and Pro is $${proPrices.month}/mo.`,
    ],
    [
      "Is Outreach.io a good fit for a founder or a very small team?",
      "It can be more platform than you need. Outreach is built for revenue teams with several roles, and you buy it through sales. If you write and send the emails yourself, a tool for finding leads, sending a sequence and answering replies may be enough.",
    ],
    [
      "Does Outreach.io work with Claude and ChatGPT?",
      "Yes, for Outreach customers. Its MCP server needs a licensed seat and the Amplify package, and an admin has to turn it on. Its tools search accounts, prospects, emails and meetings, create sequences and enroll prospects; its tool list has none for answering an email. Meerko's MCP server comes with every plan, including Free, and also finds new leads and drafts replies.",
    ],
    [
      "Is there an open-source alternative to Outreach.io?",
      `Meerko is open source under AGPL-3.0. Self-host it for free with your own provider keys, or use Meerko Cloud, which starts free with ${FREE_CREDITS} credits. It covers finding leads, email sequences and replies, not calling, coaching or forecasting.`,
    ],
  ],
  theyWin: [
    { text: "Team workflows: shared playbooks, templates, tasks and A/B testing, with analytics for managers.", source: S.engagement },
    { text: "Calling: a built-in dialer, call transcription, live coaching and scorecards.", source: S.pricing },
    { text: "Forecasting: automated rollups, AI projections and a scenario planner.", source: S.forecasting },
    { text: "Deal and pipeline management, with account planning and relationship maps.", source: S.pricing },
  ],
};

export default function OutreachAlternativePage() {
  return <ComparePage c={outreach} />;
}
