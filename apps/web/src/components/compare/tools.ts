import { FREE_CREDITS, proPrices } from "@/lib/pricing";
import { apolloSources, instantlySources, klentySources, lemlistSources, lgmSources, meerkoSources, replySources, smartleadSources, snovSources, woodpeckerSources } from "@/lib/sources";
import type { Source } from "@/components/site/marketing";

// The tools on /alternatives/reply-io and /alternatives/lemlist, with the same fields for each, Meerko included.
// Every fact is from the company's own pages (lib/sources.ts), read on LISTS_CHECKED_ON with billing set to monthly.
// A fact we couldn't confirm there is left out.

export const LISTS_CHECKED_ON = "30 Dec 2026";

export interface Fact {
  text: string;
  sources: Source[];
}

export interface ListedTool {
  /** Its #anchor on the page. */
  id: string;
  name: string;
  /** Under public/logos. None is Meerko's own mark. */
  logo?: string;
  /** Where its prices are. */
  pricing: Source;
  /** Our page about it, if there is one: label and address. */
  more?: [label: string, href: string];
  /** The table's three cells. */
  channels: string;
  from: string;
  limitShort: string;
  suits: Fact;
  doesNotSuit: Fact;
  costs: Fact;
  limit: Fact;
}

export const tools = {
  lemlist: {
    id: "lemlist",
    name: "lemlist",
    logo: "/logos/lemlist.png",
    pricing: lemlistSources.pricing,
    more: ["lemlist alternatives", "/alternatives/lemlist"],
    channels: "Email, LinkedIn, SMS, calls",
    from: "$109 per user (email only: $69)",
    limitShort: "WhatsApp and phone numbers cost extra",
    suits: { text: "A sales team that wants email, LinkedIn, SMS and calls in one sequence, with a lead database next to it.", sources: [lemlistSources.pricing] },
    doesNotSuit: { text: "A larger team on a small budget. The plan with LinkedIn and calls is paid for each user.", sources: [lemlistSources.pricing] },
    costs: { text: "Multichannel is $109 per user a month. The Email plan is $69 a month with unlimited users and 50,000 emails.", sources: [lemlistSources.pricing] },
    limit: { text: "WhatsApp is $20 more per user a month, a new phone number is $15 a month, and finding emails or phones uses paid credits.", sources: [lemlistSources.pricing] },
  },
  reply: {
    id: "reply-io",
    name: "Reply.io",
    logo: "/logos/reply-io.png",
    pricing: replySources.pricing,
    more: ["Reply.io alternatives", "/alternatives/reply-io"],
    channels: "Email, LinkedIn, SMS, calls",
    from: "$99 per user (email only: $59)",
    limitShort: "5 mailboxes per user on Multichannel",
    suits: { text: "A sales team that wants email, LinkedIn, calls and SMS at one price per user.", sources: [replySources.pricing] },
    doesNotSuit: { text: "Someone with a growing list on the email plan. Its price goes up with your active contacts: $59 for 1,000, $99 for 5,000.", sources: [replySources.pricing] },
    costs: { text: "Multichannel is $99 per user a month. Email Volume starts at $59 per user a month for 1,000 active contacts.", sources: [replySources.pricing] },
    limit: { text: "Multichannel includes 5 mailboxes per user. On Email Volume, LinkedIn is $69 more a month for each account.", sources: [replySources.pricing] },
  },
  klenty: {
    id: "klenty",
    name: "Klenty",
    logo: "/logos/klenty.png",
    pricing: klentySources.pricing,
    channels: "Email, LinkedIn, SMS, calls, WhatsApp",
    from: "$120, unlimited users, billed quarterly",
    limitShort: "LinkedIn steps need a Chrome plugin",
    suits: { text: "A sales team that calls a lot and doesn't want to pay for each person. Every plan has unlimited users.", sources: [klentySources.pricing] },
    doesNotSuit: { text: "Someone who wants to pay month by month. The pricing page offers quarterly and annual billing only.", sources: [klentySources.pricing] },
    costs: { text: "Multi-Channel starts at $120 a month billed quarterly, or $100 billed annually, for 8,000 active prospects.", sources: [klentySources.pricing] },
    limit: { text: "LinkedIn steps are tasks you complete with its Chrome plugin. The power and parallel dialer is another $100 a month.", sources: [klentySources.linkedin, klentySources.pricing] },
  },
  lgm: {
    id: "la-growth-machine",
    name: "La Growth Machine",
    logo: "/logos/la-growth-machine.png",
    pricing: lgmSources.pricing,
    channels: "Email, LinkedIn, calls",
    from: "$138 per sender (no calls: $69)",
    limitShort: "CRM sync only on the $207 plan",
    suits: { text: "A founder or small sales team that starts on LinkedIn and follows up by email. You pay for each sender, and teammates join free.", sources: [lgmSources.pricing] },
    doesNotSuit: { text: "Someone who mostly sends email. Basic has 1 sending inbox for each sender.", sources: [lgmSources.pricing] },
    costs: { text: "Basic is $69 per sender a month, with LinkedIn and email. Pro is $138 and adds calls. Ultimate is $207.", sources: [lgmSources.pricing] },
    limit: { text: "HubSpot and Pipedrive sync comes only with Ultimate.", sources: [lgmSources.pricing] },
  },
  apollo: {
    id: "apollo",
    name: "Apollo",
    logo: "/logos/apollo.png",
    pricing: apolloSources.pricing,
    more: ["Meerko next to Apollo", "/alternatives/apollo"],
    channels: "Email, calls; LinkedIn by hand",
    from: "$65 per user",
    limitShort: "250 emails a day and 1 mailbox per user on Basic",
    suits: { text: "Someone who needs contact data first and wants to write to those people from the same tool.", sources: [apolloSources.pricing] },
    doesNotSuit: { text: "A team that wants LinkedIn steps to run on their own. Apollo gives you a task, and you do it by hand.", sources: [apolloSources.linkedin] },
    costs: { text: "Basic is $65 per user a month with 2,500 credits, and Professional is $99. There is a free plan with 75 credits and 2 sequences.", sources: [apolloSources.pricing] },
    limit: { text: "Basic allows 1 mailbox per user and 250 emails a day. A phone number costs 8 credits, an email 1.", sources: [apolloSources.pricing] },
  },
  woodpecker: {
    id: "woodpecker",
    name: "Woodpecker",
    logo: "/logos/woodpecker.png",
    pricing: woodpeckerSources.pricing,
    more: ["Meerko next to Woodpecker", "/alternatives/woodpecker"],
    channels: "Email, LinkedIn; calls and SMS by hand",
    from: "$68 (email only: $39)",
    limitShort: "CRM sync and API cost $20 more",
    suits: { text: "A small team or agency that wants email and LinkedIn in one campaign. Team members and email accounts are unlimited.", sources: [woodpeckerSources.pricing] },
    doesNotSuit: { text: "A team that sells by phone. Calls and SMS are manual tasks in a campaign.", sources: [woodpeckerSources.pricing] },
    costs: { text: "Email starts at $39 a month for 5,000 emails. LinkedIn adds $29 a month for each account.", sources: [woodpeckerSources.markdown] },
    limit: { text: "HubSpot and Pipedrive sync, the API and the MCP server are an add-on for $20 a month.", sources: [woodpeckerSources.markdown] },
  },
  snov: {
    id: "snov",
    name: "Snov.io",
    logo: "/logos/snov.png",
    pricing: snovSources.pricing,
    more: ["Meerko next to Snov.io", "/alternatives/snov"],
    channels: "Email; LinkedIn sold separately",
    from: "$118 (email only: $49)",
    limitShort: "LinkedIn is $69 a month for each account",
    suits: { text: "A small team that wants to find emails, check them and send from one place, with unlimited team seats.", sources: [snovSources.pricing] },
    doesNotSuit: { text: "Someone who wants LinkedIn included. It is a separate subscription with its own renewal.", sources: [snovSources.linkedin] },
    costs: { text: "Starter is $49 a month with 1,500 credits and 5,000 recipients. LinkedIn is $69 a month per account at full price.", sources: [snovSources.pricing, snovSources.linkedin] },
    limit: { text: "Starter stops at 5,000 recipients a month. The next plan, Pro, starts at $119.", sources: [snovSources.pricing] },
  },
  smartlead: {
    id: "smartlead",
    name: "Smartlead",
    logo: "/logos/smartlead.png",
    pricing: smartleadSources.pricing,
    more: ["Meerko next to Smartlead", "/alternatives/smartlead"],
    channels: "Email; LinkedIn and calls as add-ons",
    from: "$39",
    limitShort: "No CRM or API on the $39 plan",
    suits: { text: "An agency or team that sends a lot of cold email from many mailboxes. Email accounts are unlimited on every plan.", sources: [smartleadSources.markdown] },
    doesNotSuit: { text: "Someone who wants LinkedIn and calls included. Both are add-ons.", sources: [smartleadSources.channels] },
    costs: { text: "Base is $39 a month for 2,000 contacts and 6,000 emails. Pro is $94 for 30,000 contacts and 90,000 emails.", sources: [smartleadSources.pricing] },
    limit: { text: "Base has no CRM access, API or webhooks. Verified prospect emails are $59 more a month on Base and Pro.", sources: [smartleadSources.markdown] },
  },
  instantly: {
    id: "instantly",
    name: "Instantly",
    logo: "/logos/instantly.png",
    pricing: instantlySources.pricing,
    more: ["Meerko next to Instantly", "/alternatives/instantly"],
    channels: "Email; calls and SMS in its CRM",
    from: "$47",
    limitShort: "1,000 contacts on the $47 plan",
    suits: { text: "Someone who sends cold email at volume and wants unlimited email accounts and warm-up in the price.", sources: [instantlySources.pricing] },
    doesNotSuit: { text: "Someone who needs LinkedIn. Instantly doesn't send LinkedIn messages itself; it connects to other tools that do.", sources: [instantlySources.linkedin] },
    costs: { text: "Growth is $47 a month for 1,000 uploaded contacts and 5,000 emails. Hypergrowth is $107 for 25,000 contacts and 125,000 emails.", sources: [instantlySources.pricing] },
    limit: { text: "The CRM starts with Hypergrowth, and the lead database runs on a separate credits subscription.", sources: [instantlySources.markdown] },
  },
  meerko: {
    id: "meerko",
    name: "Meerko",
    pricing: meerkoSources.pricing,
    channels: "Email",
    from: `$${proPrices.month}, or $0 if you host it`,
    limitShort: "Email only, and not for high volume",
    suits: { text: "People who work in Claude, ChatGPT or a coding agent, or who want open source. You find leads, write and answer replies from your assistant, and approve what goes out.", sources: [meerkoSources.sequences, meerkoSources.selfHosting] },
    doesNotSuit: { text: "Anyone who needs LinkedIn, SMS or calls, or who sends very high volumes. For those, pick another tool on this page.", sources: [meerkoSources.sequences] },
    costs: { text: `You start with ${FREE_CREDITS} free credits and 1 mailbox. There is no free trial of Pro, which is $${proPrices.month} a month with 4,900 credits and unlimited mailboxes. Hosting it yourself costs $0, plus your own server and data providers. For email alone, Smartlead, Instantly and Woodpecker's email plan cost less than Pro.`, sources: [meerkoSources.pricing, smartleadSources.pricing, instantlySources.pricing, woodpeckerSources.pricing] },
    limit: { text: "A new mailbox starts at 10 emails a day and climbs to its limit, 50 unless you change it, over 21 days. Meerko doesn't book meetings into your calendar.", sources: [meerkoSources.mailboxes] },
  },
} satisfies Record<string, ListedTool>;
