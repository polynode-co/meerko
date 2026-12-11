// Writes the Meerko plugin for Grok and Cursor (polynode-co/meerko#146) from the MCP server's own workflows
// (packages/mcp/src/workflows.ts), the same source as the MCP prompts and the Claude and Perplexity plugins
// (scripts/plugin-files.mts holds what they share), so none of them can drift.
//   pnpm cursor-plugin          regenerate integrations/cursor-plugin/ and .cursor-plugin/marketplace.json
//   pnpm cursor-plugin --check  fail if either is out of date (apps/web's typecheck runs it)
//
// Grok Build and Cursor read the same plugin format, `.cursor-plugin/plugin.json`, and Grok's plugin directory lists
// what Grok Build's marketplace takes. The layout is from Grok Build's plugin reference
// (https://docs.grok.com/build/agents-window/reference/plugins, where cursor.com/docs/plugins now redirects) and the
// manifest schemas in https://github.com/cursor/plugins (schemas/plugin.schema.json, schemas/marketplace.schema.json),
// checked 11 Dec 2026:
// - `.cursor-plugin/plugin.json` needs only `name` (lowercase kebab-case, periods allowed). The schema allows no other
//   keys than those in PLUGIN_KEYS below, and `author` only `name` and `email`: so no author URL and no privacy,
//   terms or support link fields, which the README gives instead.
// - Components are discovered from their default places when the manifest doesn't name them: `mcp.json` at the plugin
//   root and each `skills/<name>/SKILL.md`. Naming them would replace discovery, so the manifest doesn't.
// - A remote server in `mcp.json` is a `url` (the transport is inferred from it; `type: "http"` as in Cursor's own
//   plugins). Meerko signs in with OAuth, so there are no `headers` and no `variables` to declare.
// - `logo` is a path relative to the plugin root, resolved to raw.githubusercontent.com at the listed commit.
// - The plugin lives in a subfolder, so `.cursor-plugin/marketplace.json` at the repository root points at it: the
//   marketplace's publish page takes the repository's link, and "Import from a repository" reads that file.
// - No `version`: it's optional (the Claude plugin sets one only because Claude's Directory warns without it), and a pinned string would have to be raised with every release.
// - The submission checklist also wants a README documenting usage, valid frontmatter in every skill, relative paths
//   without `..`, and a local test (the PR's test steps).
// Grok Build's Terminal UI also reads Claude Code plugins and marketplaces, so this folder is for the marketplace
// listing, Grok Build's Agents Window and Cursor.
import {
  AUTHOR,
  copyOf,
  DATA_AND_OPT_OUT,
  DESCRIPTION,
  failOn,
  HOMEPAGE,
  KEYWORDS,
  MCP_URL,
  type PluginFile,
  PRIVACY_URL,
  pluginTextProblems,
  REPO_URL,
  skillFile,
  SUPPORT_URL,
  TERMS_URL,
  WORKFLOWS,
  writeOrCheck,
} from "./plugin-files.mts";

const FOLDER = "integrations/cursor-plugin";
const LOGO = "assets/logo.png";
/** Setup guides on meerko.ai: Cursor's section of the Codex and Cursor page, and the Meerko section of the Grok guide. */
const CURSOR_DOCS_URL = "https://meerko.ai/docs/codex-cursor#cursor";
const GROK_GUIDE_URL = "https://meerko.ai/guides/grok-connectors#meerko";

const skill = (w: (typeof WORKFLOWS)[number]) =>
  skillFile(w, {
    // Prefixed like the Perplexity plugin's: Grok Build lists plugin skills by their own name, without the plugin's.
    name: `meerko-${w.name}`,
    descriptionSuffix: "Uses the Meerko MCP server.",
    // No commands, file names or addresses: the same plugin-text rule as the Claude plugin (pluginTextProblems below).
    toolsLine:
      "Use the tools of the Meerko MCP server. If they aren't available, ask me to sign in to Meerko first: open the list of MCP servers or connected apps, choose Meerko's and authenticate.",
  });

const plugin = {
  name: "meerko",
  displayName: "Meerko",
  description: DESCRIPTION,
  author: { name: AUTHOR.name },
  homepage: HOMEPAGE,
  repository: REPO_URL,
  // MIT, like the Claude plugin and packages/mcp, whose LICENSE this is: the plugin is client config and skill text.
  license: "MIT",
  logo: LOGO,
  keywords: KEYWORDS,
  category: "sales",
};

const marketplace = {
  name: "meerko",
  owner: { name: AUTHOR.name },
  metadata: { description: "Meerko's plugin for Grok and Cursor: the Meerko MCP server and its sales workflows as skills." },
  plugins: [{ name: plugin.name, source: FOLDER, description: DESCRIPTION }],
};

const readme = [
  "# Meerko plugin for Grok and Cursor",
  "",
  "Meerko is the open-source outbound engine. This plugin gives Grok Build and Cursor the Meerko MCP server and five",
  "skills built on it, so you can find B2B leads, verify their work emails, send email sequences from your own Gmail or",
  "Outlook, and sort and answer the replies from a chat. By default every email waits for your approval.",
  "",
  // The same rule as the Claude plugin's README (polynode-co/meerko#137): no commands, file names or bare addresses,
  // every address a plain link; the exact steps live on the setup guides.
  "## Getting started",
  "",
  "Add Meerko from the plugin marketplace in Grok Build or Cursor. The first time the agent uses Meerko, it asks you to",
  "sign in: your browser opens Meerko's sign-in page, where you continue with Google and click Allow. There is nothing to",
  `paste or set up. In Grok Bot or Grok's own app, add Meerko as a custom connector with [Meerko's MCP server](${MCP_URL})`,
  `as its address. The setup guides walk through each step: [Grok](${GROK_GUIDE_URL}) and [Cursor](${CURSOR_DOCS_URL}).`,
  "",
  "## What's in it",
  "",
  "- Meerko's MCP server, reached over HTTP and signed in with OAuth.",
  ...WORKFLOWS.map((w) => `- The meerko-${w.name} skill: ${w.description}`),
  "",
  "The skills are the same workflows as the MCP server's prompts, so a skill and a prompt of the same name do the same thing.",
  "",
  ...DATA_AND_OPT_OUT,
  "",
  "## Help and license",
  "",
  `For help, see [Meerko support](${SUPPORT_URL}). The [privacy policy](${PRIVACY_URL}) says how Meerko handles data, and`,
  `the [terms](${TERMS_URL}) cover Meerko Cloud. This plugin is MIT-licensed, like Meerko's MCP server package; the rest of`,
  `the [Meerko repository](${REPO_URL}) is AGPL-3.0.`,
  "",
].join("\n");

const files: PluginFile[] = [
  { path: ".cursor-plugin/plugin.json", content: `${JSON.stringify(plugin, null, 2)}\n` },
  // The icon the Claude plugin and the ChatGPT listing use too.
  { path: LOGO, content: copyOf("docs/design/meerko-icon-512.png") },
  { path: "mcp.json", content: `${JSON.stringify({ mcpServers: { meerko: { type: "http", url: MCP_URL } } }, null, 2)}\n` },
  { path: "LICENSE", content: copyOf("packages/mcp/LICENSE") },
  ...WORKFLOWS.map((w) => ({ path: `skills/meerko-${w.name}/SKILL.md`, content: skill(w) })),
  { path: "README.md", content: readme },
];

const marketplaceFile: PluginFile = { path: ".cursor-plugin/marketplace.json", content: `${JSON.stringify(marketplace, null, 2)}\n` };

// ── What the manifest schemas and the submission checklist refuse ─────────────
/** The keys schemas/plugin.schema.json allows (`additionalProperties: false`). */
const PLUGIN_KEYS = new Set([
  ...["name", "displayName", "description", "version", "minClientVersions", "author", "publisher", "homepage", "repository"],
  ...["license", "logo", "keywords", "category", "tags", "commands", "agents", "skills", "rules", "hooks", "variables", "mcpServers"],
]);
const MARKETPLACE_KEYS = new Set(["name", "owner", "metadata", "plugins"]);
const ENTRY_KEYS = new Set(["name", "source", "description", "minClientVersions"]);
const NAME = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/;
const extra = (what: string, value: object, allowed: Set<string>) =>
  Object.keys(value).filter((k) => !allowed.has(k)).map((k) => `${what} has "${k}", which its schema doesn't allow`);
const relative = (p: string) => !p.startsWith("/") && !p.split("/").includes("..");

failOn("Grok / Cursor plugin", [
  ...extra(".cursor-plugin/plugin.json", plugin, PLUGIN_KEYS),
  ...extra("plugin.json's author", plugin.author, new Set(["name", "email"])),
  ...extra(".cursor-plugin/marketplace.json", marketplace, MARKETPLACE_KEYS),
  ...extra("marketplace.json's owner", marketplace.owner, new Set(["name", "email"])),
  ...marketplace.plugins.flatMap((e) => extra(`the marketplace entry "${e.name}"`, e, ENTRY_KEYS)),
  ...[plugin.name, ...WORKFLOWS.map((w) => `meerko-${w.name}`)].filter((n) => !NAME.test(n)).map((n) => `"${n}" isn't kebab-case`),
  ...(marketplace.plugins[0].name !== plugin.name ? ["the marketplace entry's name differs from plugin.json's"] : []),
  ...(!files.some((f) => f.path === plugin.logo) || !relative(plugin.logo) ? [`the logo ${plugin.logo} isn't a file of the plugin`] : []),
  ...(!relative(marketplace.plugins[0].source) ? [`the marketplace source ${marketplace.plugins[0].source} isn't a relative path`] : []),
  ...(!MCP_URL.startsWith("https://") ? [`the MCP server URL ${MCP_URL} isn't https://`] : []),
  ...(!String(files.find((f) => f.path === "LICENSE")?.content).startsWith(`${plugin.license} License`)
    ? [`LICENSE isn't the ${plugin.license} license plugin.json names`]
    : []),
  // The Claude plugin's rule (polynode-co/meerko#137): commands, variables, settings file names and web addresses only
  // in the README, the license and link fields.
  ...pluginTextProblems([...files, marketplaceFile]),
]);

writeOrCheck("Grok / Cursor plugin", "pnpm cursor-plugin", FOLDER, files, [marketplaceFile]);
