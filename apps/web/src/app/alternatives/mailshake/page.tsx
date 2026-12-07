import type { Metadata } from "next";
import { ComparePage, type Comparison } from "@/components/compare/compare-page";
import { mailshakeSources } from "@/lib/sources";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  // Targets "mailshake alternative" (polynode-co/strategy#92).
  title: "Mailshake Alternative: Open-Source, Run From Your AI Agent | Meerko",
  description:
    "Looking for a Mailshake alternative? Mailshake's plans and limits next to Meerko, the open-source outbound engine you run from Claude, ChatGPT or your coding agent.",
  alternates: { canonical: "/alternatives/mailshake" },
};

// Every Mailshake cell cites Mailshake's pricing page, checked 7 Dec 2026 with the toggle on Monthly.
// Its FAQ says billing is per user, and each user connects one mail account.
const mailshake: Comparison = {
  slug: "mailshake",
  name: "Mailshake",
  pitch:
    "Looking for a Mailshake alternative because you run outbound from an AI agent? Mailshake is a cold email and sales engagement tool with sequences, a data finder and a phone dialer. Meerko is an open-source outbound engine you run from Claude, ChatGPT or your coding agent: it finds and verifies emails, sends from your own mailboxes and drafts replies you approve. Self-host it for free or use Meerko Cloud from $49/mo.",
  links: [
    ["Meerko in Claude", "/claude"],
    ["Meerko in ChatGPT", "/chatgpt"],
    ["Sequences docs", "/docs/sequences"],
    ["Sign up", site.signupUrl],
  ],
  checkedOn: "7 Dec 2026",
  rows: [
    { label: "Paid plans from", meerko: "$49/mo (Pro)", them: "$29/mo (Starter, 1,500 sends a month)", source: mailshakeSources.pricing },
    { label: "Free to start", meerko: "Free plan: 200 credits once, 1 mailbox", them: "No free trial; payment up front", source: mailshakeSources.pricing },
    { label: "Mailboxes", meerko: "Your own Gmail, Outlook or IMAP; unlimited on Pro", them: "Any provider; 1 on Starter, 2 on Email Outreach, 10 on Sales Engagement", source: mailshakeSources.pricing },
    { label: "Lead data", meerko: "Found and verified emails, pay per result", them: "50 data finder credits (2,500 on Sales Engagement); Data Finder add-on $19/mo", source: mailshakeSources.pricing },
    { label: "Channels", meerko: "Email", them: "Email; phone dialer on Sales Engagement", source: mailshakeSources.pricing },
    { label: "Writing and replies", meerko: "Your own assistant writes and drafts replies, you approve", them: "SHAKESpeare AI email writer; unified inbox from Email Outreach", source: mailshakeSources.pricing },
  ],
  pricing: {
    plans: [
      { name: "Starter", price: "$29/mo", detail: "1 email address, 1,500 sends a month, 50 data finder credits, warmup and verification." },
      { name: "Email Outreach", price: "$49/mo", detail: "2 email addresses, unlimited sends, email rotation, unified inbox, Salesforce, Pipedrive and HubSpot." },
      { name: "Sales Engagement", price: "$99/mo", detail: "10 email addresses, 2,500 data finder credits, 5 phone numbers and a power dialer." },
      { name: "Agency", price: "Custom", detail: "Everything in Sales Engagement with unlimited email addresses. Talk to sales." },
    ],
    note: "Monthly billing as listed on Mailshake's pricing page; its FAQ says billing is based on how many users you buy. Billed yearly, the plans are $25, $45 and $85 a month. Data Finder is a $19/mo add-on and ready-to-use mailboxes $12/mo.",
    source: mailshakeSources.pricing,
  },
  faq: [
    [
      "What is a good Mailshake alternative?",
      "If you want to run outbound from an AI assistant, Meerko is an open-source option: Claude, ChatGPT or your coding agent finds and verifies emails, writes the sequence, sends it from your own mailboxes and drafts replies for you to approve. If you want a dialer and a team inbox in one web app, Mailshake covers that.",
    ],
    [
      "How much does Mailshake cost?",
      "On monthly billing, Mailshake's pricing page lists Starter at $29, Email Outreach at $49 and Sales Engagement at $99 a month, with custom Agency pricing. Yearly billing brings them to $25, $45 and $85. Billing is per user.",
    ],
    [
      "Does Mailshake have a free trial?",
      "No. Mailshake's pricing FAQ says it collects payment up front, and offers onboarding, deliverability training and support resources instead.",
    ],
    [
      "Is there an open-source alternative to Mailshake?",
      "Meerko is open source under AGPL-3.0. Self-host it for free with your own provider keys, or use Meerko Cloud, which starts free with 200 credits and runs from Claude, ChatGPT or your coding agent.",
    ],
  ],
  theyWin: [
    { text: "A built-in power dialer with phone numbers and unlimited North American minutes on Sales Engagement.", source: mailshakeSources.pricing },
    { text: "Email warmup on every plan, and ready-to-use mailboxes as an add-on.", source: mailshakeSources.pricing },
    { text: "1,000+ integrations via Zapier, plus native Salesforce, Pipedrive and HubSpot.", source: mailshakeSources.pricing },
  ],
};

export default function MailshakeAlternativePage() {
  return <ComparePage c={mailshake} />;
}
