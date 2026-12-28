import type { Metadata } from "next";
import { ComparePage, type Comparison } from "@/components/compare/compare-page";
import { apolloSources } from "@/lib/sources";

export const metadata: Metadata = {
  // Targets "apollo pricing" (1.9k/mo, KD 13) and "apollo alternative(s)" (390, +85% YoY) (DataForSEO, US, Oct 2026).
  title: "Open-source Apollo alternative & Apollo pricing (2026) | Meerko",
  description: "Apollo's plans and features next to Meerko, the open-source AI sales agent: self-host it free or use Cloud from $49/mo. From Apollo's own pricing page.",
  alternates: { canonical: "/alternatives/apollo" },
};

// Every Apollo cell cites Apollo's pricing page (its plan data and FAQ), checked 28 Dec 2026.
const apollo: Comparison = {
  slug: "apollo",
  name: "Apollo",
  checkedOn: "28 Dec 2026",
  links: [
    ["Apollo vs ZoomInfo", "/compare/apollo-vs-zoominfo"],
    ["Apollo vs Lusha", "/compare/apollo-vs-lusha"],
  ],
  pitch:
    "Apollo is a sales platform with a contact database, sequences and pipeline tools. Meerko is an open-source AI sales agent that runs inside Claude, ChatGPT or your coding agent: self-host it for free and keep every lead in your own Postgres, or use Meerko Cloud from $49/mo.",
  rows: [
    { label: "Paid plans from", meerko: "$49/mo (Pro)", them: "$65/mo per seat (Basic)", source: apolloSources.pricing },
    { label: "Free plan", meerko: "200 credits once, 1 mailbox", them: "Free plan with no time limit", source: apolloSources.pricing },
    { label: "Email sequences", meerko: "From your own Gmail or Outlook", them: "On every plan, limited on Free", source: apolloSources.pricing },
    { label: "What credits pay for", meerko: "Found and verified emails, lead search", them: "Emails, phone numbers, warmup, mailboxes and more", source: apolloSources.pricing },
  ],
  pricing: {
    plans: [
      { name: "Free", price: "$0", detail: "For exploring Apollo or light use; stays free with no time limit." },
      { name: "Basic", price: "$65/mo", detail: "For individual sellers: email sequencing and core integrations." },
      { name: "Professional", price: "$99/mo", detail: "Higher credit limits, AI features, call recording and advanced CRM integrations." },
      { name: "Organization", price: "Custom", detail: "Billed annually only. Advanced tools, custom solutions and expert help." },
    ],
    note: "Per seat, monthly billing, as listed on Apollo's pricing page. Billed annually, Basic is $49 and Professional $79 a seat a month. All seats on an account are on the same plan.",
    source: apolloSources.pricing,
  },
  faq: [
    [
      "How much does Apollo cost?",
      "Apollo's pricing page lists a Free plan, Basic at $65 and Professional at $99 a seat a month on monthly billing ($49 and $79 billed annually), and Organization with custom pricing, billed annually.",
    ],
    ["Is there a free version of Apollo?", "Yes. Apollo says its free plan stays free with no time limit."],
    [
      "Is there an open-source alternative to Apollo?",
      "Meerko is open source under AGPL-3.0: self-host it for free with your own provider keys, or use Meerko Cloud, which starts free with 200 credits.",
    ],
  ],
  theyWin: [
    { text: "Phone numbers, call recording and advanced CRM integrations on Professional.", source: apolloSources.pricing },
    { text: "Pipeline tools to manage deals and track engagement, built in.", source: apolloSources.pricing },
  ],
};

export default function ApolloAlternativePage() {
  return <ComparePage c={apollo} />;
}
