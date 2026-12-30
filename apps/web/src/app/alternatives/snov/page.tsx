import type { Metadata } from "next";
import { ComparePage, type Comparison } from "@/components/compare/compare-page";
import { FREE_CREDITS, proPrices } from "@/lib/pricing";
import { site } from "@/lib/site";
import { snovSources } from "@/lib/sources";

export const metadata: Metadata = {
  // Targets "snov.io alternative" (polynode-co/meerko#179).
  title: "Open-source Snov.io alternative & Snov.io pricing (2026) | Meerko",
  description: `Looking for a Snov.io alternative you run from Claude or ChatGPT? Snov.io's email finder, drip campaigns and plans next to Meerko, the open-source outbound engine: self-host free or Cloud from $${proPrices.month}/mo.`,
  alternates: { canonical: "/alternatives/snov" },
};

// Every Snov.io cell cites Snov.io's pricing page (Sales Suite plan cards, the "Compare plans" table and the FAQ), checked
// 30 Dec 2026, in USD. The cards load on Annual; the prices here are the monthly ones from the comparison table.
const snov: Comparison = {
  slug: "snov",
  name: "Snov.io",
  checkedOn: "30 Dec 2026",
  pitch: `A good Snov.io alternative for founders who run outbound from an AI agent is Meerko: an open-source outbound engine you run from Claude, ChatGPT or your coding agent. Like Snov.io it finds and verifies emails and sends drip sequences, but your assistant does the work: it sends from your own mailboxes and drafts the replies, which you approve. Snov.io is a web app with an email finder, a B2B database, warm-up, LinkedIn automation and a CRM. Self-host Meerko for free, or start on Meerko Cloud with ${FREE_CREDITS} free credits and Pro from $${proPrices.month}/mo.`,
  links: [
    ["Meerko in Claude", "/claude"],
    ["Meerko in ChatGPT", "/chatgpt"],
    ["Finding emails", "/docs/emails"],
    ["Sign up", site.signupUrl],
  ],
  rows: [
    { label: "Paid plans from", meerko: `$${proPrices.month}/mo (Pro, 4,900 credits)`, them: "$49/mo (Starter, 1,500 credits and 5,000 recipients)", source: snovSources.pricing },
    { label: "Free to start", meerko: `Free plan: ${FREE_CREDITS} credits once, 1 mailbox`, them: "Trial plan: 50 credits and 100 recipients, renewed every month", source: snovSources.pricing },
    { label: "Email found / verified", meerko: "5 credits / 1 credit; misses are free", them: "1 credit each", source: snovSources.pricing },
    { label: "Sending", meerko: "Your own Gmail, Outlook or IMAP; unlimited mailboxes on Pro", them: "Unlimited senders and follow-ups; billed per recipient first contacted each month", source: snovSources.pricing },
    { label: "Credits", meerko: "Monthly on Pro, roll over one month; packs at $10 per 1,000", them: "Expire every 30 days; roll over on annual plans or with plan renewal", source: snovSources.pricing },
    {
      label: "AI assistant",
      meerko: "Every plan: MCP server, CLI and REST API, for Claude, ChatGPT or any MCP client",
      them: "MCP access for Claude and ChatGPT, plus its own in-app AI Assistant",
      source: snovSources.pricing,
    },
  ],
  pricing: {
    plans: [
      { name: "Trial", price: "$0", detail: "50 credits, 100 recipients, 25 enrichment tokens and 1 warm-up a month; no bulk search, A/B tests, API or export." },
      { name: "Starter", price: "$49/mo", detail: "1,500 credits and 5,000 recipients a month, unlimited warm-ups and team seats." },
      { name: "Pro S", price: "$119/mo", detail: "5,000 credits and 25,000 recipients a month, unlimited warm-ups." },
      { name: "Pro M to Ultra", price: "$219–$799/mo", detail: "20,000 to 100,000 credits and 50,000 to 200,000 recipients a month; custom plans above that." },
    ],
    note: "Monthly billing as listed in Snov.io's plan comparison; annual billing saves 25% (Starter is $36.75 a month paid yearly). LinkedIn Automation is separate at $69 per LinkedIn account a month, and done-for-you Google mailboxes are $5 a month each.",
    source: snovSources.pricing,
  },
  faq: [
    [
      "What is a good alternative to Snov.io?",
      "It depends on how you work. If you want an email finder, B2B database, warm-up, LinkedIn automation and a CRM in one web app, Snov.io covers that. If you run outbound from an AI agent, Meerko is an open-source alternative: Claude, ChatGPT or your coding agent finds and verifies leads, sends sequences from your own mailboxes and drafts the replies, which you approve.",
    ],
    [
      "How much does Snov.io cost?",
      "On monthly billing, Snov.io's pricing page lists Starter at $49 a month (1,500 credits, 5,000 recipients), Pro S at $119, Pro M at $219, Pro L at $419 and Ultra at $799, with a free Trial plan that renews monthly. Annual billing saves 25%.",
    ],
    [
      "How does Snov.io count credits and recipients?",
      "Credits pay for the email finder, the verifier and saving prospects: 1 credit each. Recipients pay for campaigns: 1 recipient when you first contact a lead, with follow-ups to that lead free for the rest of the billing period. Meerko charges 5 credits per found email and 1 per verification, misses are free, and sending costs no credits.",
    ],
    [
      "Does Snov.io work with Claude or ChatGPT?",
      "Yes. Snov.io's pricing page lists MCP access for connecting Claude and ChatGPT to your Snov.io account. Meerko's MCP server, CLI and REST API come with every plan, including Free, and Meerko itself is built to be run from an assistant.",
    ],
    [
      "Is there an open-source alternative to Snov.io?",
      `Meerko is open source under AGPL-3.0. Self-host it for free with your own provider keys, or use Meerko Cloud, which starts free with ${FREE_CREDITS} credits.`,
    ],
  ],
  theyWin: [
    { text: "Cheaper per email at volume: 1 credit per search or verification, with up to 100,000 credits a month on the plans it lists.", source: snovSources.pricing },
    { text: "Its own B2B prospect and company database, with Chrome extensions for LinkedIn and company websites.", source: snovSources.pricing },
    { text: "Deliverability tools built in: email warm-up, placement tests, DNS and blacklist checks, and done-for-you mailboxes.", source: snovSources.pricing },
    { text: "LinkedIn automation in the same campaigns as email, and a built-in sales CRM with pipelines and deals.", source: snovSources.pricing },
  ],
};

export default function SnovAlternativePage() {
  return <ComparePage c={snov} />;
}
