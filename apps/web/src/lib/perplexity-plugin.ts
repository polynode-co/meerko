// The Meerko plugin for Perplexity: the folder in the public repo that `pnpm perplexity-plugin` writes from the MCP
// server's workflows. Perplexity itself connects Meerko from its official listing (lib/official-listings.ts).
import { site } from "./site";

/** The plugin's folder in the public repo. `main` is what's released. */
const PERPLEXITY_PLUGIN_GITHUB = `${site.githubUrl}/tree/main/integrations/perplexity-plugin`;

/** The plugin's skills folder, which Mistral Vibe's Skills reuse (/mistral). */
export const PLUGIN_SKILLS_GITHUB = `${PERPLEXITY_PLUGIN_GITHUB}/skills`;
