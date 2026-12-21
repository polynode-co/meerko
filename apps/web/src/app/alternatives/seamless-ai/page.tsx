import type { Metadata } from "next";
import { ComparePage, type Comparison } from "@/components/compare/compare-page";
import { FREE_CREDITS, proPrices } from "@/lib/pricing";
import { site } from "@/lib/site";
import { seamlessSources as S } from "@/lib/sources";

export const metadata: Metadata = {
  // Targets "seamless ai alternative" (polynode-co/meerko#194).
  title: "Open-source Seamless.AI alternative for AI agents (2026) | Meerko",
  description: `Looking for a Seamless.AI alternative you run from Claude or ChatGPT? Seamless.AI's contact search, credits and Gmail sending next to Meerko, which finds and verifies work emails and sends from your own inbox. Open source, Cloud from $${proPrices.month}/mo.`,
  alternates: { canonical: "/alternatives/seamless-ai" },
};

// Every Seamless.AI cell cites one of its own product pages, checked 21 Dec 2026. Seamless.AI publishes no plan prices
// (its pricing link opens a sales form), so this page has no price table for it and quotes no prices.
const seamless: Comparison = {
  slug: "seamless-ai",
  name: "Seamless.AI",
  checkedOn: "21 Dec 2026",
  pitch: `A good Seamless.AI alternative for founders who run outbound from an AI agent is Meerko: an open-source outbound engine you run from Claude, ChatGPT or your coding agent. It finds and verifies work emails, sends sequences from your own Gmail, Outlook or IMAP mailboxes, checks for replies and drafts answers you approve, with prices on the page. Seamless.AI is a contact search platform for emails and phone numbers, with a free Chrome extension, a large database, an MCP server and sending from Gmail. Self-host Meerko for free, or start on Meerko Cloud with ${FREE_CREDITS} free credits and Pro from $${proPrices.month}/mo.`,
  links: [
    ["Meerko in Claude", "/claude"],
    ["Meerko in ChatGPT", "/chatgpt"],
    ["Find and verify emails", "/docs/emails"],
    ["Sign up", site.signupUrl],
  ],
  rows: [
    { label: "Pricing", meerko: `Published: free to start, Pro $${proPrices.month}/mo (4,900 credits a month)`, them: "Not published; plans, credits and users are priced through sales", source: S.pricing },
    { label: "Credits", meerko: "5 credits per email found, 1 per verification; misses are free", them: "One pool for search, enrich, AI assistant, Autopilot and API; credits return for invalid emails or bad data", source: S.credits },
    { label: "Sending", meerko: "Sequences from your own Gmail, Outlook or IMAP; unlimited mailboxes on Pro", them: "Connect: email from Seamless.AI after connecting a Gmail account, calls through Twilio", source: S.connect },
    {
      label: "AI assistant",
      meerko: "MCP server on every plan, for Claude, ChatGPT and other MCP clients; sends only after you approve",
      them: "MCP server for Claude, ChatGPT and other MCP clients; write and send actions ask you first",
      source: S.mcp,
    },
    { label: "API", meerko: "REST API and CLI on every plan", them: "REST API, with access depending on plan or as an add-on through sales", source: S.api },
  ],
  faq: [
    [
      "What is a good alternative to Seamless.AI?",
      "It depends on what you need. If you want a large database of contacts and mobile numbers with a browser extension, Seamless.AI covers that. If you run outbound from an AI agent and want published prices and open-source code, Meerko is an alternative: Claude, ChatGPT or your coding agent finds and verifies work emails, sends sequences from your own mailboxes and drafts the replies, which you approve.",
    ],
    [
      "How much does Seamless.AI cost?",
      "Seamless.AI doesn't publish plan prices. Its pricing link opens a form to talk to sales about users, bulk credits and add-ons. You can sign up free, and its Chrome extension is free.",
    ],
    [
      "Does Seamless.AI find phone numbers?",
      "Yes. Seamless.AI says it has over 414 million verified mobile numbers and finds cell phones and direct dials. Meerko doesn't look up phone numbers: it finds and verifies work emails and sends email sequences.",
    ],
    [
      "Does Seamless.AI work with Claude and ChatGPT?",
      "Yes. Seamless.AI has an MCP server for Claude, ChatGPT and other MCP clients, where searching is free and enriching a contact uses credits. Meerko's MCP server, CLI and REST API come with every plan, and its tools let your agent send sequences from your own mailboxes and draft replies.",
    ],
    [
      "Is there an open-source alternative to Seamless.AI?",
      `Meerko is open source under AGPL-3.0. Self-host it for free with your own provider keys, or use Meerko Cloud, which starts free with ${FREE_CREDITS} credits.`,
    ],
  ],
  theyWin: [
    { text: "A bigger database: over 1.3 billion verified contacts and 414 million verified mobile numbers, by its own count.", source: S.extension },
    { text: "Phone numbers and direct dials, which Meerko doesn't look up, and calling through Twilio.", source: S.connect },
    { text: "A free Chrome extension that finds emails and phone numbers on LinkedIn and any website, and sends them to your CRM.", source: S.extension },
    { text: "Compliance listed: SOC 2 Type II, GDPR and CCPA, with a trust center.", source: S.mcp },
  ],
};

export default function SeamlessAlternativePage() {
  return <ComparePage c={seamless} />;
}
