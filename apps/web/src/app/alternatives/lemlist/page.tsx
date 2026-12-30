import type { Metadata } from "next";
import { ListPage, type AlternativesList } from "@/components/compare/list-page";
import { tools } from "@/components/compare/tools";
import { lemlistSources, outreachSources } from "@/lib/sources";

export const metadata: Metadata = {
  // Targets "lemlist alternatives" and "lemlist pricing".
  title: "8 lemlist alternatives compared: prices and limits | Meerko",
  description:
    "Eight lemlist alternatives with who each one suits, what it costs and one real limit: Meerko (ours), Reply.io, La Growth Machine, Apollo, Woodpecker, Snov.io, Smartlead and Instantly.",
  alternates: { canonical: "/alternatives/lemlist" },
};

// lemlist's prices were checked 30 Dec 2026 on Monthly (the page opens on Yearly). The page shows the visitor's
// currency; these are the US dollar prices it serves by default. The other tools' facts are in components/compare/tools.ts.
const list: AlternativesList = {
  slug: "lemlist",
  name: "lemlist",
  lead: "Here are eight tools to use instead of lemlist, with who each one suits, what it costs and one real limit. Some do email, LinkedIn and calls like lemlist does, and others mostly send email. After the list, we say when lemlist is still the better choice.",
  links: [["lemlist vs Instantly", "/compare/lemlist-vs-instantly"]],
  ours: { tool: tools.meerko, nextTo: "It has no LinkedIn, SMS or calls, and it sends less. What it adds is that your own AI assistant does the work, and that you can run the code yourself." },
  groups: [
    {
      id: "all-channels",
      title: "Email, LinkedIn and calls",
      rule: "The closest to lemlist's Multichannel plan.",
      entries: [
        { tool: tools.reply, nextTo: "$10 less per user than lemlist's Multichannel. On the email plans it's the other way round: lemlist doesn't charge per user, and Reply.io does." },
        { tool: tools.lgm, nextTo: "Teammates who don't send are free, while lemlist's Multichannel is paid per user. It lists no SMS, which lemlist has." },
      ],
    },
    {
      id: "some-channels",
      title: "Email and part of the rest",
      rule: "These run email and one more channel. The others are done by hand, or not there.",
      entries: [
        { tool: tools.apollo, nextTo: "Contact data is in the plan, with 2,500 credits a month on Basic. lemlist sells it as an add-on from $20 a month." },
        { tool: tools.woodpecker, nextTo: "Email and LinkedIn for $68 with unlimited team members, against $109 for each user. You lose the built-in calls and SMS." },
        { tool: tools.snov, nextTo: "$20 less than lemlist's Email plan, with email finding included. It allows 5,000 recipients a month; lemlist's plan allows 50,000 emails." },
      ],
    },
    {
      id: "email-first",
      title: "Mostly email",
      rule: "For people on lemlist's Email plan, or who never used the other channels.",
      entries: [
        { tool: tools.smartlead, nextTo: "$30 less than lemlist's Email plan, but with 6,000 emails a month instead of 50,000. For more than that, its $94 plan allows 90,000." },
        { tool: tools.instantly, nextTo: "$22 less than lemlist's Email plan for 5,000 emails a month. At $107 it allows 125,000." },
      ],
    },
  ],
  stayIf: [
    { text: "You use LinkedIn, SMS or calls in the same sequence as email.", sources: [lemlistSources.pricing] },
    { text: "You have a big team that only sends email: the Email plan is $69 with unlimited users and 50,000 emails a month.", sources: [lemlistSources.pricing] },
    { text: "You use its database of more than 650 million leads.", sources: [lemlistSources.pricing] },
  ],
  leftOut: { text: "We left out Outreach because it doesn't publish prices, so we couldn't fill in the same fields.", sources: [outreachSources.pricing] },
  pricing: {
    plans: [
      { name: "Email", price: "$69/mo", detail: "Unlimited users and senders, 50,000 emails a month, email and phone finder, lemAgent, MCP and CLI." },
      { name: "Multichannel", price: "$109/mo", detail: "Per user: 5 senders per user, unlimited emails and messages, LinkedIn, SMS and calls." },
      { name: "Enterprise", price: "Custom", detail: "Custom roles and permissions, SSO/SAML, a dedicated account manager." },
      { name: "Lead data add-on", price: "$20/mo", detail: "2,000 credits a month: 400 emails or 80 phone numbers, from 25+ providers." },
    ],
    note: "Monthly billing, from lemlist's pricing page. Quarterly billing saves 10% and yearly 20% ($55/mo Email, $87 per user/mo Multichannel, $16/mo lead data). Buying-intent signals are a separate $29/mo add-on.",
    source: lemlistSources.pricing,
  },
  faq: [
    [
      "What is the best alternative to lemlist?",
      "It depends on how you work. Meerko, which we make, is for people who work in Claude or ChatGPT, or who want open source, and it only sends email. For the same channels as lemlist, Reply.io is the closest: email, LinkedIn, calls and SMS for $99 per user a month. For email and LinkedIn without a price per user, Woodpecker is $68 a month. For email only, Smartlead starts at $39.",
    ],
    [
      "How much does lemlist cost?",
      "On monthly billing, lemlist's pricing page lists Email at $69 a month, Multichannel at $109 per user a month and custom Enterprise pricing. Yearly billing saves 20% ($55 and $87). Lead data is a $20 a month add-on.",
    ],
    ["Is there a free version of lemlist?", "Its pricing page lists no free plan. It offers a 14-day free trial of the Multichannel features, except in-app calls, with 200 credits."],
    [
      "Does lemlist include leads?",
      "lemlist lists a database of more than 650 million leads and an email and phone finder. Finding contact data uses credits: the $20 a month add-on gives 2,000, which lemlist says is 400 emails or 80 phone numbers.",
    ],
    [
      "Is there an open-source alternative to lemlist?",
      "Meerko is open source under AGPL-3.0. You can host it yourself for $0 with your own server and data providers, or use Meerko Cloud, which starts with 200 free credits. It only covers email: there is no LinkedIn, SMS or calling.",
    ],
    [
      "How do I move from lemlist to Meerko?",
      "Export your leads from lemlist as a CSV file and import it into a Meerko table. Columns Meerko doesn't know become new columns. Sequences don't move with the file, so ask your AI assistant to write them again and check them before you start.",
    ],
  ],
  guides: ["lemlist-mcp"],
};

export default function LemlistAlternativesPage() {
  return <ListPage list={list} />;
}
