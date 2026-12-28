import type { Metadata } from "next";
import { VersusPage, type Versus } from "@/components/compare/versus-page";
import { FREE_CREDITS, proPrices } from "@/lib/pricing";
import { site } from "@/lib/site";
import { apolloSources, zoominfoSources } from "@/lib/sources";

export const metadata: Metadata = {
  // Targets "apollo vs zoominfo" and "zoominfo vs apollo" (polynode-co/meerko#221).
  title: "Apollo vs ZoomInfo: data, outreach and pricing (2026) | Meerko",
  description:
    "Apollo vs ZoomInfo side by side: contact data, outreach, pricing and who each one fits, from their own pages, plus an open-source option for AI agents.",
  alternates: { canonical: "/compare/apollo-vs-zoominfo" },
};

// Same facts as /alternatives/apollo and /alternatives/zoominfo, plus both vendors' MCP docs. All checked 28 Dec 2026.
const apolloVsZoominfo: Versus = {
  slug: "apollo-vs-zoominfo",
  checkedOn: "28 Dec 2026",
  billing: "Apollo's prices are per seat per month on monthly billing; ZoomInfo's are per year.",
  intro: `Apollo vs ZoomInfo comes down to budget and depth. For a founder running outbound from an AI agent, Apollo is usually the easier start of the two: it has a free plan, and its MCP server can also run sequences and send email. ZoomInfo fits teams that need company hierarchies, technographics and conversation intelligence, and can commit to a package from $3K a year. If you only need contacts, verified emails and sending from your own inbox, Meerko is an open-source third option you run from Claude, ChatGPT or your coding agent.`,
  links: [
    ["Meerko in Claude", "/claude"],
    ["Meerko in ChatGPT", "/chatgpt"],
    ["Find and verify emails", "/docs/emails"],
    ["Apollo MCP guide", "/guides/apollo-mcp"],
    ["Sign up", site.signupUrl],
  ],
  rows: [
    { label: "Paid plans from", a: "$65/mo per seat (Basic)", aSource: apolloSources.pricing, b: "$3K a year (Starter package)", bSource: zoominfoSources.pricing },
    { label: "How you pay", a: "Per seat, with credits pooled across the team", aSource: apolloSources.pricing, b: "By package, with unlimited users: credits or unmetered data access", bSource: zoominfoSources.pricing },
    { label: "Try it free", a: "Free plan with no time limit", aSource: apolloSources.pricing, b: "A free trial; no free plan among its packages", bSource: zoominfoSources.pricing },
    { label: "Contact data", a: "Emails and phone numbers, paid with credits", aSource: apolloSources.pricing, b: "Contacts and direct dials; updates free for 12 months once paid for", bSource: zoominfoSources.pricing },
    { label: "Company data and signals", a: "Company data and buying intent, with a set number of intent topics per plan", aSource: apolloSources.pricing, b: "Company profiles, technographics, hierarchy, intent and buying signals", bSource: zoominfoSources.pricing },
    { label: "Outreach", a: "Email sequences on every plan, limited on Free; US dialer on paid plans", aSource: apolloSources.pricing, b: "Agents and playbooks for follow-up emails and campaign orchestration", bSource: zoominfoSources.pricing },
    { label: "Calls and deals", a: "Call recording, and deal management on paid plans", aSource: apolloSources.pricing, b: "Call recording, transcripts and insights (Chorus)", bSource: zoominfoSources.pricing },
    { label: "From an AI agent", a: "MCP server on every plan: search, enrich, run sequences and send emails", aSource: apolloSources.mcp, b: "MCP server for license holders: search, enrich and research, with no sending tools", bSource: zoominfoSources.mcpTools },
  ],
  a: {
    name: "Apollo",
    logo: "/logos/apollo.png",
    alternative: "/alternatives/apollo",
    pickIf: [
      { text: "You're a founder, a solo seller or a small team and want to start free or pay per seat.", source: apolloSources.pricing },
      { text: "You want contact data, email sequences and deal tracking in one account.", source: apolloSources.pricing },
      { text: "You want your AI agent to send from the same account it finds contacts in.", source: apolloSources.mcp },
    ],
    pricing: {
      plans: [
        { name: "Free", price: "$0", detail: "For exploring Apollo or light use; stays free with no time limit." },
        { name: "Basic", price: "$65/mo", detail: "Per seat: for individual sellers, with email sequencing and core integrations." },
        { name: "Professional", price: "$99/mo", detail: "Per seat: higher credit limits, more AI features and advanced CRM integrations." },
        { name: "Organization", price: "Custom", detail: "Billed annually only, priced by Apollo's sales team." },
      ],
      note: "Per seat, monthly billing. Billed annually, Basic is $49 and Professional $79 a seat a month. All seats on an account are on the same plan.",
      source: apolloSources.pricing,
    },
  },
  b: {
    name: "ZoomInfo",
    logo: "/logos/zoominfo.png",
    alternative: "/alternatives/zoominfo",
    pickIf: [
      { text: "You need company hierarchies, technographics, and intent and buying signals next to direct dials.", source: zoominfoSources.pricing },
      { text: "You have many people who need access: every package has unlimited users.", source: zoominfoSources.pricing },
      { text: "You need enterprise controls, such as SCIM provisioning and Data Passport Control (Enterprise).", source: zoominfoSources.pricing },
    ],
    pricing: {
      plans: [
        { name: "Starter", price: "$3K/yr", detail: "Starting price. Core capabilities, signals and standard datasets, agents, apps and audiences, and Chorus." },
        { name: "Enterprise", price: "Custom", detail: "Starter plus advanced admin and compliance controls, such as SCIM and Data Passport Control." },
      ],
      note: "Both packages have unlimited users. ZoomInfo credits pay for data and Workflow credits pay for agents and workflows; ZoomInfo's sales team sizes the package.",
      source: zoominfoSources.pricing,
    },
  },
  faq: [
    [
      "Is Apollo or ZoomInfo better?",
      "It depends on your team. Apollo suits founders and small sales teams that want contact data, email sequences and deal tracking in one account, starting free. ZoomInfo suits larger go-to-market teams that need company hierarchies, technographics, conversation intelligence and enterprise controls.",
    ],
    [
      "Is ZoomInfo more expensive than Apollo?",
      "To start, yes. ZoomInfo's Starter packages begin at $3K a year, while Apollo has a free plan and Basic at $65 a seat a month on monthly billing. Apollo charges per seat and ZoomInfo includes unlimited users, so compare quotes for your own team size and data use.",
    ],
    [
      "Which has more accurate data, ZoomInfo or Apollo?",
      "We haven't tested them against each other, so we don't name a winner. Accuracy varies by country, industry and role: take a sample of contacts you already know, look them up in Apollo's free plan and ZoomInfo's free trial, and compare the results.",
    ],
    [
      "Can I use Apollo or ZoomInfo from Claude or ChatGPT?",
      "Yes, both have an MCP server. Apollo's works on every plan, including Free, and can search, enrich, run sequences and send emails. ZoomInfo's needs a ZoomInfo license and covers search, enrichment and research; its tool list has no tools for sending email.",
    ],
    [
      "Is there an open-source alternative to Apollo and ZoomInfo?",
      `Meerko is open source under AGPL-3.0 and built for founders who run outbound from an AI agent: it finds contacts and verified emails, sends sequences from your own inbox and drafts replies you approve. It doesn't replace ZoomInfo's intent and company data or Apollo's dialer. Self-host it for free, or start on Meerko Cloud with ${FREE_CREDITS} free credits; Pro is $${proPrices.month}/mo.`,
    ],
  ],
  guides: ["apollo-mcp", "zoominfo-mcp"],
};

export default function ApolloVsZoominfoPage() {
  return <VersusPage v={apolloVsZoominfo} />;
}
