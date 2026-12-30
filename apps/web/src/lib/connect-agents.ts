import type { Brand } from "@/components/ui/brand";
import { integrationBySlug } from "./integrations";
import { OFFICIAL_LISTINGS, type ListedClient } from "./official-listings";

/** A row of the sidebar's "Connect your agent" menu. `listing` is set when it opens the client's own directory. */
export interface ConnectAgent {
  name: string;
  brand: Brand;
  href: string;
  listing?: ListedClient;
}

// The main agents, in the menu's order: their slug in lib/integrations.ts and their logo.
const AGENTS: [slug: string, brand: Brand][] = [
  ["claude", "claude"],
  ["chatgpt", "chatgpt"],
  ["perplexity", "perplexity"],
  ["claude-code", "claude_code"],
  ["codex", "codex"],
  ["cursor", "cursor"],
  ["gemini", "gemini"],
  ["mistral", "mistral"],
];

/**
 * Where each agent connects from: its official listing if it has one, else the steps on its page. The listings only
 * connect Meerko Cloud, and the pages of the clients that have one say nothing else, so any other install (`cloud`
 * false) sends those clients to the docs that give this server's own address.
 */
export function connectAgents(cloud: boolean): ConnectAgent[] {
  return AGENTS.map(([slug, brand]) => {
    const { name, href } = integrationBySlug(slug);
    if (!(slug in OFFICIAL_LISTINGS)) return { name, brand, href: `${href}#setup` };
    const listing = slug as ListedClient;
    return cloud ? { name, brand, href: OFFICIAL_LISTINGS[listing], listing } : { name, brand, href: "/docs/mcp-clients#values" };
  });
}
