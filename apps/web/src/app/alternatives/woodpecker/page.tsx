import type { Metadata } from "next";
import { ComparePage, type Comparison } from "@/components/compare/compare-page";
import { FREE_CREDITS, proPrices } from "@/lib/pricing";
import { site } from "@/lib/site";
import { woodpeckerSources } from "@/lib/sources";

export const metadata: Metadata = {
  // Targets "woodpecker alternative" (polynode-co/meerko#124).
  title: "Open-source Woodpecker alternative & Woodpecker pricing (2026) | Meerko",
  description: `Looking for a Woodpecker alternative you run from Claude or ChatGPT? Woodpecker's plans next to Meerko, the open-source outbound engine: self-host free or Cloud from $${proPrices.month}/mo.`,
  alternates: { canonical: "/alternatives/woodpecker" },
};

// Every Woodpecker cell cites Woodpecker's pricing page (plan cards, add-ons, feature list and FAQ), checked 7 Dec 2026
// with the toggle on Monthly, in USD. Plan prices move with the "emails sent" slider; the ones here are its 5,000 minimum.
const link = "text-lk-fg underline underline-offset-4 hover:text-lk-lime";

const woodpecker: Comparison = {
  slug: "woodpecker",
  name: "Woodpecker",
  checkedOn: "7 Dec 2026",
  pitch: (
    <>
      A good Woodpecker alternative for founders who run outbound from an AI agent is Meerko: an open-source outbound engine you
      run from{" "}
      <a href="/claude" className={link}>
        Claude
      </a>
      ,{" "}
      <a href="/chatgpt" className={link}>
        ChatGPT
      </a>{" "}
      or your coding agent. It finds and verifies emails, sends sequences from your own mailboxes and drafts replies you approve.
      Woodpecker is a cold email and LinkedIn outreach app with warm-up and deliverability tools built in. Self-host Meerko for
      free, or{" "}
      <a href={site.signupUrl} className={link}>
        start on Meerko Cloud
      </a>{" "}
      with {FREE_CREDITS} free credits and Pro from ${proPrices.month}/mo; the{" "}
      <a href="/docs/quick-start" className={link}>
        quick start
      </a>{" "}
      takes a few minutes.
    </>
  ),
  rows: [
    { label: "Paid plans from", meerko: `$${proPrices.month}/mo (Pro)`, them: "$39/mo (Email: 5,000 emails sent a month)", source: woodpeckerSources.pricing },
    { label: "Free to start", meerko: `Free plan: ${FREE_CREDITS} credits once, 1 mailbox`, them: "14-day free trial or 500 emails, whichever ends first; no credit card", source: woodpeckerSources.pricing },
    { label: "Mailboxes", meerko: "Your own Gmail, Outlook or IMAP; unlimited on Pro", them: "Unlimited email accounts on every plan, at no extra cost", source: woodpeckerSources.pricing },
    { label: "Lead data", meerko: "Found and verified emails, pay per result", them: "100 Lead Finder credits a month on Email (an email costs 1.5); free unlimited verification", source: woodpeckerSources.pricing },
    { label: "Channels", meerko: "Email", them: "Email and LinkedIn; manual call and SMS tasks", source: woodpeckerSources.pricing },
    {
      label: "AI assistant & API",
      meerko: "Every plan: MCP server, CLI and REST API, for Claude, ChatGPT or any MCP client",
      them: "Claude connector, MCP server, CLI, API and webhooks: a $20/mo add-on",
      source: woodpeckerSources.pricing,
    },
  ],
  pricing: {
    plans: [
      { name: "Email", price: "$39/mo", detail: "5,000 emails sent a month, 3 warm-ups, 100 Lead Finder credits; unlimited team members and email accounts." },
      { name: "Multichannel", price: "$68/mo", detail: "Email and LinkedIn in one campaign: 5,000 emails a month and 1 LinkedIn account." },
      { name: "LinkedIn", price: "$29/mo", detail: "LinkedIn outreach for 1 account: messages, InMail, connection requests and profile visits." },
      { name: "Scale", price: "Custom", detail: "Higher email or LinkedIn limits than the standard tiers, by a call with sales." },
    ],
    note: "Monthly billing as listed on Woodpecker's pricing page; annual billing saves 33%. Email and Multichannel cost more as the monthly email limit rises (50,000 emails is $79/mo on Email), and each extra LinkedIn account adds to the price. Add-ons include extra warm-ups ($5 per mailbox a month), ready-made mailboxes and domains, the integrations, API, MCP and CLI pack ($20/mo) and an agency panel.",
    source: woodpeckerSources.pricing,
  },
  faq: [
    [
      "What is a good alternative to Woodpecker?",
      "It depends on how you work. If you want cold email and LinkedIn in one app with warm-up and deliverability tools built in, Woodpecker covers that. If you run outbound from an AI agent, Meerko is an open-source alternative: Claude, ChatGPT or your coding agent finds and verifies leads, sends sequences from your own mailboxes and drafts the replies, which you approve.",
    ],
    [
      "How much does Woodpecker cost?",
      "On monthly billing, Woodpecker's pricing page lists Email from $39 a month (5,000 emails sent), Multichannel from $68 a month (email plus 1 LinkedIn account) and LinkedIn at $29 a month per account, with custom Scale plans above that. Annual billing saves 33%.",
    ],
    [
      "Does Woodpecker have a free trial?",
      "Yes. Woodpecker's pricing page offers a free trial of 14 days or 500 cold emails, whichever limit you reach first, with every feature and no credit card.",
    ],
    [
      "Does Woodpecker work with Claude?",
      "Yes. Woodpecker's pricing page lists a Claude connector, an MCP server and a CLI in its $20-a-month integrations add-on. Meerko's MCP server, CLI and REST API come with every plan, including Free, and work with Claude, ChatGPT and other MCP clients.",
    ],
    [
      "Is there an open-source alternative to Woodpecker?",
      `Meerko is open source under AGPL-3.0. Self-host it for free with your own provider keys, or use Meerko Cloud, which starts free with ${FREE_CREDITS} credits.`,
    ],
  ],
  theyWin: [
    { text: "Multichannel: LinkedIn messages, InMail and connection requests in the same campaign as email.", source: woodpeckerSources.pricing },
    { text: "Deliverability tools included: free warm-up, unlimited email verification, inbox rotation and domain audits.", source: woodpeckerSources.pricing },
    { text: "Sending setup inside the app: pre-configured mailboxes and domains, and dedicated servers, as add-ons.", source: woodpeckerSources.pricing },
    { text: "An agency panel with a sub-account per client, view-only client access and white label.", source: woodpeckerSources.pricing },
  ],
};

export default function WoodpeckerAlternativePage() {
  return <ComparePage c={woodpecker} />;
}
