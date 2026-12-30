import type { Metadata } from "next";
import { ListPage, type AlternativesList } from "@/components/compare/list-page";
import { tools } from "@/components/compare/tools";
import { outreachSources, replySources } from "@/lib/sources";

export const metadata: Metadata = {
  // Targets "reply.io alternatives" and "reply.io pricing".
  title: "8 Reply.io alternatives compared: prices and limits | Meerko",
  description:
    "Eight Reply.io alternatives with who each one suits, what it costs and one real limit: Meerko (ours), lemlist, Klenty, La Growth Machine, Apollo, Woodpecker, Smartlead and Instantly.",
  alternates: { canonical: "/alternatives/reply-io" },
};

// Reply's prices were checked 30 Dec 2026 with the toggle on Monthly (the page opens on Annually). Email Volume's price
// moves with its active-contacts slider; $59 is the slider's minimum. The other tools' facts are in components/compare/tools.ts.
const list: AlternativesList = {
  slug: "reply-io",
  name: "Reply.io",
  lead: "Here are eight tools to use instead of Reply.io, with who each one suits, what it costs and one real limit. Some do email, LinkedIn and calls like Reply.io does, and others mostly send email. After the list, we say when Reply.io is still the better choice.",
  links: [["Outreach.io alternative", "/alternatives/outreach"]],
  ours: { tool: tools.meerko, nextTo: "It has no LinkedIn, SMS or calls. What it adds is that your own AI assistant does the work, and that you can run the code yourself." },
  groups: [
    {
      id: "all-channels",
      title: "Email, LinkedIn and calls",
      rule: "The closest to Reply.io's Multichannel plan.",
      entries: [
        { tool: tools.lemlist, nextTo: "$10 more per user than Multichannel. Its email plan has unlimited users, while Reply.io's cheapest email plan is paid per user." },
        { tool: tools.klenty, nextTo: "One price for the whole team instead of $99 for each person, so it gets cheaper from the second user." },
        { tool: tools.lgm, nextTo: "You pay for the people who send, not for everyone who helps. It lists no SMS, which Reply.io includes in Multichannel." },
      ],
    },
    {
      id: "some-channels",
      title: "Email and part of the rest",
      rule: "These run email and one more channel. The others are done by hand, or not there.",
      entries: [
        { tool: tools.apollo, nextTo: "More about finding people: 2,500 credits a month on Basic, against 50 live data credits on Reply.io's plans." },
        { tool: tools.woodpecker, nextTo: "Email and LinkedIn for $31 a month less than one Multichannel user, but without built-in calls or SMS." },
      ],
    },
    {
      id: "email-first",
      title: "Mostly email",
      rule: "For people who used Reply.io for email and don't miss the rest.",
      entries: [
        { tool: tools.smartlead, nextTo: "$20 less than Email Volume, with room for 2,000 contacts instead of 1,000." },
        { tool: tools.instantly, nextTo: "$12 less than Email Volume for the same 1,000 contacts, but emails stop at 5,000 a month. Reply.io doesn't cap them." },
      ],
    },
  ],
  stayIf: [
    { text: "You use email, LinkedIn, calls and SMS together, and $99 per user fits your budget.", sources: [replySources.pricing] },
    { text: "You send to a small list and want unlimited emails: Email Volume has no monthly email cap.", sources: [replySources.pricing] },
    { text: "You need its direct sync with Salesforce, HubSpot, Pipedrive, Copper or Close.", sources: [replySources.pricing] },
  ],
  leftOut: { text: "We left out Outreach because it doesn't publish prices, so we couldn't fill in the same fields.", sources: [outreachSources.pricing] },
  pricing: {
    plans: [
      { name: "Email Volume", price: "$59/mo", detail: "Per user, for 1,000 active contacts a month, with unlimited emails and mailboxes. 5,000 contacts cost $99." },
      { name: "Multichannel", price: "$99/mo", detail: "Per user: email with 5 mailboxes, LinkedIn, calls and SMS, and partly automated WhatsApp." },
      { name: "Jason AI SDR", price: "$500/mo", detail: "Starting price: contact search, intent signals, AI personalization and AI-generated responses." },
    ],
    note: "Monthly billing, from Reply.io's pricing page. Billed annually, Email Volume starts at $49 and Multichannel at $89 per user a month. On Email Volume, LinkedIn is $69 and calls and SMS $29 more per account a month.",
    source: replySources.pricing,
  },
  faq: [
    [
      "What is the best alternative to Reply.io?",
      "It depends on how you work. Meerko, which we make, is for people who work in Claude or ChatGPT, or who want open source, and it only sends email. For the same channels as Reply.io, lemlist is the closest: email, LinkedIn, SMS and calls for $109 per user a month. If you pay for several users, Klenty costs $120 a month for the whole team, billed quarterly. For email only, Smartlead starts at $39.",
    ],
    [
      "How much does Reply.io cost?",
      "On monthly billing, Reply.io's pricing page lists Email Volume from $59 per user a month (1,000 active contacts), Multichannel at $99 per user a month and the Jason AI SDR from $500 a month. Annual billing saves up to 17%.",
    ],
    ["Does Reply.io have a free trial?", "Yes. Its pricing page offers a 14-day free trial with its B2B database, multichannel sequences and reports."],
    [
      "Is there a free alternative to Reply.io?",
      "Meerko Cloud, which we make, starts with 200 free credits and lets you send from 1 mailbox. You can also host Meerko yourself for $0 if you bring your own server and data providers. Apollo has a free plan with 75 credits and 2 sequences.",
    ],
    [
      "Is there an open-source alternative to Reply.io?",
      "Meerko is open source under AGPL-3.0. You can host it yourself or use Meerko Cloud. It only covers email: there is no LinkedIn, SMS or calling.",
    ],
    [
      "How do I move from Reply.io to Meerko?",
      "Export your contacts from Reply.io as a CSV file and import it into a Meerko table. Columns Meerko doesn't know become new columns. Sequences don't move with the file, so ask your AI assistant to write them again and check them before you start.",
    ],
  ],
};

export default function ReplyAlternativesPage() {
  return <ListPage list={list} />;
}
