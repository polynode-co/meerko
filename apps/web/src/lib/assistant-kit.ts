// The shape of an assistant landing page (/claude, /cursor, /n8n…) and the copy every one of them shares. The pages
// themselves are in lib/assistant-pages.ts (Claude, ChatGPT, Perplexity, Mistral Vibe) and lib/client-pages.ts (the
// other AI clients).

import { mcp, needsApproval } from "@/lib/docs";
import { OFFICIAL_LISTINGS, type ListedClient } from "@/lib/official-listings";
import { FREE_CREDITS, proPrices } from "@/lib/pricing";

export interface Source {
  label: string;
  url: string;
}

export const toolCount = mcp.tools.length;
export const emailToolCount = mcp.tools.filter(needsApproval).length;
/** The Claude plugin's skills, which the Perplexity plugin's folder has too: one per MCP prompt (scripts/perplexity-plugin.mts, scripts/claude-plugin.mts). */
export const skillCount = mcp.prompts.length;

export interface Fact {
  title: string;
  body: string;
  /** The client maker's page that backs it. */
  source?: Source;
}

export interface SetupStep {
  title: string;
  body: string;
  /** Show the MCP server URL with a copy button under this step. */
  copyUrl?: boolean;
  /** A command or config line to copy under this step; `{url}` becomes the MCP server URL. */
  command?: string;
  link?: PageLink;
}

/**
 * A link out of the page. With `listing`, it goes to Meerko's listing in that client's directory: `href` is the
 * listing's URL, and the link opens in a new tab and counts the click (lib/official-listings.ts).
 */
export interface PageLink {
  label: string;
  href: string;
  listing?: ListedClient;
}

export interface AssistantPage {
  slug: string;
  /** The assistant's name, as people write it. */
  name: string;
  /** The integrations registry entry with its logo. */
  integration: string;
  /** What the page targets (DataForSEO, US, monthly). */
  queries: string;
  title: string;
  description: string;
  h1: string;
  lede: string;
  cta: PageLink;
  /** The extractable answer: the question the page's main query asks, answered in a sentence that names its entities. */
  question: string;
  answer: string;
  /** True of this assistant and no other. */
  only: Fact[];
  setup: { title: string; sub: string; steps: SetupStep[]; after?: string; afterLink?: { href: string; label: string } };
  /** Another place the same connection works, under the setup (Claude Code, a regular chat). */
  alt?: {
    title: string;
    body: string;
    command?: string;
    /** A second command under the first, with a line saying what it adds (the Claude Code plugin). */
    also?: { body: string; command: string };
    link: { href: string; label: string };
  };
  /** The chat shown in the hero: an illustration, not a recording. */
  chat: { window: string; prompt: string; tools: string[]; reply: string };
  prompts: { group: string; query: string; items: string[] }[];
  faq: [string, string][];
  sources: Source[];
  /** Our guide to the assistant's connectors, where there is one. */
  guide?: { href: string; label: string };
  /** Our guide to using the assistant with the user's own inbox, linked from the mailbox box, where there is one. */
  inboxGuide?: { href: string; label: string };
  docs: string;
}

/** The link to Meerko's listing in a client's directory. */
export const listingLink = (client: ListedClient, label: string): PageLink => ({ label, href: OFFICIAL_LISTINGS[client], listing: client });

// What every assistant gets, since it's the same server behind all of them.
export const approvalFact: Fact = {
  title: "You approve every email",
  body: `By default each sequence email and each reply draft waits for your OK. The ${emailToolCount} tools that send are marked as such, so the assistant asks before running them too.`,
};

export const sendingFaq = (name: string): [string, string] => [
  `Does ${name} send emails without asking?`,
  `No. Meerko marks the ${emailToolCount} tools that send email, so ${name} asks before running them, and by default the workspace holds every sequence email and reply draft until you approve it. You can switch either to sending on its own later, in Connections.`,
];

export const priceFaq = (name: string): [string, string] => [
  `How much does it cost to use Meerko with ${name}?`,
  `Meerko Cloud starts free with ${FREE_CREDITS} credits; Pro is $${proPrices.month} a month with unlimited mailboxes. Credits pay for lead search and email finding only: sending, reply detection and drafts are free. Self-hosting the open-source version costs nothing. Your ${name} plan is separate.`,
];

export const crmFaq = (name: string): [string, string] => [
  `Does Meerko work as a ${name} CRM?`,
  `Meerko keeps a pipeline of every lead (new, contacted, replied, meeting, won, lost) that ${name} can read and move, and it can push contacted leads to HubSpot or Attio as contacts. That sync is one way: it writes contacts and their stage, and never reads or deletes what's in your CRM.`,
];
