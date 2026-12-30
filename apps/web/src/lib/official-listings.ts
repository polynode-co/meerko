// Meerko's listings in the AI clients' own directories. A client that has one is connected from there: its landing
// page, the docs, the onboarding and the dashboard all link the listing, and nothing else. Clients without a listing
// (Mistral Vibe, Cursor, n8n…) keep their own setup steps (lib/assistant-pages.ts, lib/client-pages.ts). An install the
// listings don't connect (self-hosted) links OWN_SERVER_STEPS in all those places instead, never a listing.
//
// The listings connect Meerko Cloud's MCP server. The site and scripts/perplexity-plugin.mts read every URL from here;
// the root README, which can't import, repeats them (official-listings.test.ts compares the two).
//
// Claude's directory has two pages for Meerko. This is the plugin's: the same connection plus its skills (#347). You
// press Add there, then sign in to Meerko. The `%40` stays encoded, as in the address Claude gives.

export const OFFICIAL_LISTINGS = {
  claude: "https://claude.ai/plugins/id/282fff19-f313-494f-9320-d9846d8eadb5%40anthropic-plugin-directory",
  chatgpt: "https://chatgpt.com/plugins/plugin_asdk_app_6b0463cf58c081919496d0d2f27ecaf0",
  perplexity: "https://www.perplexity.ai/plugins/connectors/meerko",
} as const;

/** The only MCP server the listings connect. An install with another address (self-hosted, dev) can't use them. */
export const LISTED_MCP_URL = "https://api.meerko.ai/mcp";

/** Whether the listings connect this install: only when its MCP address (lib/meerko.ts mcpUrl) is Meerko Cloud's. */
export const isListedServer = (mcpUrl: string) => mcpUrl === LISTED_MCP_URL;

export type ListedClient = keyof typeof OFFICIAL_LISTINGS;

/** On any other install: the docs' steps for adding its own address to each client as a custom connector. */
export const OWN_SERVER_STEPS: Record<ListedClient, string> = {
  claude: "/docs/claude#add",
  chatgpt: "/docs/chatgpt#add",
  perplexity: "/docs/mcp-clients#perplexity",
};

/** The PostHog event a click on a listing link sends, with `client` and `location` (components/analytics/listing-link.tsx). */
export const LISTING_CLICKED = "official_listing_clicked";

/** Where on the site the link is. */
export type ListingLocation = "landing_hero" | "landing_setup" | "landing_cta" | "home" | "header" | "docs" | "guide" | "onboarding" | "getting_started" | "welcome" | "settings" | "sidebar";
