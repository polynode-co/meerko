// Meerko's listings in the AI clients' own directories. A client that has one is connected from there: its landing
// page, the docs, the onboarding and the dashboard all link the listing, and nothing else. Clients without a listing
// (Mistral Vibe, Cursor, n8n…) keep their own setup steps (lib/assistant-pages.ts, lib/client-pages.ts).
//
// The listings connect Meerko Cloud's MCP server. The site and scripts/perplexity-plugin.mts read every URL from here;
// the root README, which can't import, repeats them.

export const OFFICIAL_LISTINGS = {
  claude: "https://claude.ai/plugins/id/plugin_01VZk1ygej44uZeR6JoNWARa",
  chatgpt: "https://chatgpt.com/plugins/plugin_asdk_app_6b0463cf58c081919496d0d2f27ecaf0",
  perplexity: "https://www.perplexity.ai/plugins/connectors/meerko",
} as const;

/** The only MCP server the listings connect. An install with another address (self-hosted, dev) can't use them. */
export const LISTED_MCP_URL = "https://api.meerko.ai/mcp";

export type ListedClient = keyof typeof OFFICIAL_LISTINGS;

/** The PostHog event a click on a listing link sends, with `client` and `location` (components/analytics/listing-link.tsx). */
export const LISTING_CLICKED = "official_listing_clicked";

/** Where on the site the link is. */
export type ListingLocation = "landing_hero" | "landing_setup" | "landing_cta" | "home" | "header" | "docs" | "guide" | "onboarding" | "getting_started" | "welcome" | "settings" | "sidebar";
