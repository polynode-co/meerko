import type { ConnectedApp } from "@meerko/sdk";
import type { Brand } from "@/components/ui/brand";
import { integrationBySlug } from "./integrations";
import { agentLabel, agentOf } from "./onboarding-flow";
import { OFFICIAL_LISTINGS, OWN_SERVER_STEPS, type ListedClient } from "./official-listings";

/** A row of the sidebar's "Connect your AI" menu. `listing` is set when it opens the client's own directory. */
export interface ConnectAgent {
  name: string;
  brand: Brand;
  href: string;
  listing?: ListedClient;
}

// The main AIs, in the menu's order: their slug in lib/integrations.ts and their logo.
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
 * Where each AI connects from: its official listing if it has one, else the steps on its page. The listings only
 * connect Meerko Cloud, so any other install (`cloud` false) sends those clients to the steps for its own address.
 */
export function connectAgents(cloud: boolean): ConnectAgent[] {
  return AGENTS.map(([slug, brand]) => {
    const { name, href } = integrationBySlug(slug);
    if (!(slug in OFFICIAL_LISTINGS)) return { name, brand, href: `${href}#setup` };
    const listing = slug as ListedClient;
    return cloud ? { name, brand, href: OFFICIAL_LISTINGS[listing], listing } : { name, brand, href: OWN_SERVER_STEPS[listing] };
  });
}

/** An AI already signed in to the workspace, as the sidebar names it. `brand` is null for one whose logo Meerko doesn't have. */
export interface ConnectedAi {
  name: string;
  brand: Brand | null;
}

/** Apps register names of their own ("claude-code", "Mistral AI"): the ones Meerko knows are said the way people do. */
function connectedAi(appName: string): ConnectedAi {
  const known = agentOf(appName.replace(/-/g, " "));
  if (known) return { name: agentLabel(known), brand: known === "grok" || known === "other" ? null : known };
  for (const brand of ["perplexity", "mistral"] as const) if (appName.toLowerCase().includes(brand)) return { name: brand === "mistral" ? "Mistral" : "Perplexity", brand };
  return { name: appName, brand: null };
}

/** The AIs signed in to the workspace, each once, the one used last first. The Meerko CLI signs in the same way but isn't one. */
export function connectedAis(apps: ConnectedApp[]): ConnectedAi[] {
  const when = (a: ConnectedApp) => a.lastUsedAt ?? a.createdAt;
  const ais = apps.filter((a) => !/^meerko cli\b/i.test(a.name)).sort((a, b) => when(b).localeCompare(when(a)));
  return [...new Map(ais.map((a) => connectedAi(a.name)).map((ai) => [ai.name, ai])).values()];
}
