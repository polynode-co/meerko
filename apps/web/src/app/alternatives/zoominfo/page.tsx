import type { Metadata } from "next";
import { ComparePage, type Comparison } from "@/components/compare/compare-page";
import { FREE_CREDITS, proPrices } from "@/lib/pricing";
import { site } from "@/lib/site";
import { zoominfoSources } from "@/lib/sources";

export const metadata: Metadata = {
  // Targets "zoominfo alternative" (polynode-co/meerko#192).
  title: "Open-source ZoomInfo alternative for AI-run outbound (2026) | Meerko",
  description: `Looking for a ZoomInfo alternative you run from Claude or ChatGPT? ZoomInfo's packages and data next to Meerko, which finds and verifies work emails and sends from your own inbox. Cloud from $${proPrices.month}/mo.`,
  alternates: { canonical: "/alternatives/zoominfo" },
};

// ZoomInfo cells cite its pricing page (packages, feature table and FAQ), checked 21 Dec 2026, in USD, or its MCP docs.
// ZoomInfo doesn't publish a database size on that page, so this page states none.
const zoominfo: Comparison = {
  slug: "zoominfo",
  name: "ZoomInfo",
  checkedOn: "21 Dec 2026",
  billing: "ZoomInfo sells annual packages; Meerko's prices are per month on monthly billing.",
  pitch: `A good ZoomInfo alternative for founders who run outbound from an AI agent is Meerko: an open-source outbound engine you run from Claude, ChatGPT or your coding agent. It finds contacts and verifies their work emails, sends sequences from your own mailboxes, checks for replies and drafts answers you approve. ZoomInfo is an enterprise go-to-market data platform: contact and company data, intent signals, agents and conversation intelligence, sold as annual packages. If you need that depth of data, ZoomInfo is stronger; if you need a list and the emails sent this week, self-host Meerko for free, or start on Meerko Cloud with ${FREE_CREDITS} free credits and Pro from $${proPrices.month}/mo.`,
  links: [
    ["Meerko in Claude", "/claude"],
    ["Meerko in ChatGPT", "/chatgpt"],
    ["Find and verify emails", "/docs/emails"],
    ["ZoomInfo MCP guide", "/guides/zoominfo-mcp"],
    ["Sign up", site.signupUrl],
  ],
  rows: [
    { label: "Paid plans from", meerko: `$${proPrices.month}/mo (Pro, 4,900 credits a month)`, them: "$3K a year (Starter package); Enterprise through sales", source: zoominfoSources.pricing },
    { label: "Try it free", meerko: `${FREE_CREDITS} credits once, 1 mailbox`, them: "A free trial; no free plan among its packages", source: zoominfoSources.pricing },
    { label: "Paying for data", meerko: "5 credits per email found, 1 per verification; misses are free", them: "ZoomInfo credits per contact or company added; updates and re-pulls free for 12 months", source: zoominfoSources.pricing },
    { label: "Lead data", meerko: "People and company search, with work emails found and verified", them: "Contacts and direct dials, company profiles, technographics, hierarchy, intent and buying signals", source: zoominfoSources.pricing },
    { label: "Outreach", meerko: "Sequences from your own Gmail, Outlook or IMAP; unlimited mailboxes on Pro", them: "Agents and playbooks for follow-up emails and campaign orchestration, paid with Workflow credits", source: zoominfoSources.pricing },
    {
      label: "AI assistant",
      meerko: "Every plan: MCP server, CLI and REST API; your agent also sends, reads replies and drafts answers",
      them: "An MCP server for Claude, ChatGPT and other clients; a ZoomInfo license is required",
      source: zoominfoSources.mcp,
    },
  ],
  pricing: {
    plans: [
      { name: "Starter", price: "$3K/yr", detail: "Starting price. Every capability, signals and standard datasets, agents, apps and audiences, and Chorus conversation intelligence." },
      { name: "Enterprise", price: "Custom", detail: "Starter plus SCIM, Data Passport Control, a security review, priority onboarding, custom intent topics and a higher API rate limit." },
    ],
    note: "From ZoomInfo's pricing page. Both packages have unlimited users and are paid with credits (ZoomInfo credits for data, Workflow credits for agents and workflows) or unmetered data access; the size of a package is quoted by ZoomInfo's sales team.",
    source: zoominfoSources.pricing,
  },
  faq: [
    [
      "What is a good alternative to ZoomInfo?",
      "It depends on what you need. If you want a deep B2B database with direct dials, intent signals, company hierarchies and conversation intelligence, ZoomInfo covers that. If you're a founder running outbound from an AI agent, Meerko is an open-source alternative: Claude, ChatGPT or your coding agent finds contacts and verifies their work emails, sends sequences from your own mailboxes and drafts the replies, which you approve.",
    ],
    [
      "How much does ZoomInfo cost?",
      "ZoomInfo's pricing page says Starter packages start at $3K a year, with Enterprise priced through sales. Both packages have unlimited users; you pay with credits or for unmetered data access, and ZoomInfo sizes the package for your team.",
    ],
    [
      "How do ZoomInfo credits work?",
      "ZoomInfo credits pay for the contacts and companies you add, with signals included, and Workflow credits pay for work such as drafting emails, researching accounts, running agents and pushing ad audiences. A contact or company is paid for once, then free to view, update and sync for 12 months.",
    ],
    [
      "Does ZoomInfo work with Claude and ChatGPT?",
      "Yes, for ZoomInfo customers. Its MCP server connects to Claude, ChatGPT and other MCP clients and needs a ZoomInfo license; its tools search and enrich data and research accounts, but don't send email. Meerko's MCP server comes with every plan, including Free, and also sends sequences from your mailboxes and drafts replies.",
    ],
    [
      "Is there an open-source alternative to ZoomInfo?",
      `Meerko is open source under AGPL-3.0. Self-host it for free with your own provider keys, or use Meerko Cloud, which starts free with ${FREE_CREDITS} credits. It's built for finding and emailing leads, not to replace ZoomInfo's intent and company data.`,
    ],
  ],
  theyWin: [
    { text: "Deeper data: direct dials, technographics, company hierarchy, intent and buying signals, and vertical datasets.", source: zoominfoSources.pricing },
    { text: "Pay once per contact or company, with updates and re-pulls free for 12 months, and unlimited users on every package.", source: zoominfoSources.pricing },
    { text: "Beyond prospecting: Chorus call recording and insights, WebSights website visitors, and ad audiences pushed to LinkedIn and Meta.", source: zoominfoSources.pricing },
    { text: "Enterprise controls: SCIM provisioning, Data Passport Control, a security review, and Do Not Call and suppression lists.", source: zoominfoSources.pricing },
  ],
  guides: ["zoominfo-mcp"],
};

export default function ZoomInfoAlternativePage() {
  return <ComparePage c={zoominfo} />;
}
