// Writes the Meerko plugin for Claude (Claude Code, and the Claude Directory's "Plugin bundle") from the MCP server's
// own workflows (packages/mcp/src/workflows.ts), the same source as the MCP prompts and the Perplexity plugin
// (scripts/perplexity-plugin.mts), so the three can't drift.
//   pnpm claude-plugin          regenerate integrations/claude-plugin/ and .claude-plugin/marketplace.json
//   pnpm claude-plugin --check  fail if either is out of date (apps/web's typecheck runs it)
//
// The layout is from Claude Code's plugin docs (https://code.claude.com/docs/en/plugins-reference and
// https://code.claude.com/docs/en/plugin-marketplaces) and the Claude Directory's checklist
// (https://claude.com/docs/plugins/pre-submission-checklist), checked 28 Nov 2026:
// - The plugin folder holds `.claude-plugin/plugin.json` (only `name` is required), `.mcp.json` and `skills/<name>/SKILL.md`.
//   It may be a subfolder of a repository: the Directory's form takes the repository and a plugin path.
// - The Directory blocks a plugin with no README of at least 40 words (outside code blocks) or no license, and a
//   remote MCP server without a `type` or an https:// URL. Secrets go in `userConfig`, never fixed headers: Meerko has
//   none, it signs in with OAuth.
// - `version` is set (polynode-co/meerko#150): the Directory warns without one. It pins installs to that string, so
//   raise VERSION when a release changes the plugin's files, or users keep the copy they have. The build fails if
//   it's missing or isn't MAJOR.MINOR.PATCH.
// - `displayName` is a Claude Code field. `privacyPolicyUrl`, `termsOfServiceUrl`, `supportUrl` and `documentationUrl`
//   are the Directory's listing fields: Claude Code ignores them, the Directory reads them for the listing (plugins
//   reference, "Directory listing fields", checked 11 Dec 2026). Validators before Claude Code v2.1.281, such as the
//   one behind the Directory portal's "Unrecognized field" finding, report them as unknown; keep them anyway.
// - `/plugin marketplace add polynode-co/meerko` reads `.claude-plugin/marketplace.json` at the repository root, on the
//   default branch (`dev`). Its entry fetches the plugin from `main` with a `git-subdir` source, so what installs is
//   what's released, the same as meerko.ai.
// - `claude plugin validate --profile directory` also wants an icon (a square PNG of 512 to 2,048 px, which becomes
//   the listing's icon on the first submission only) and a privacy policy URL.
import {
  AUTHOR as author,
  CLAUDE_DOCS_URL as DOCS_URL,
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

const FOLDER = "integrations/claude-plugin";
const VERSION = "1.0.0";

const skill = (w: (typeof WORKFLOWS)[number]) =>
  skillFile(w, {
    // Claude Code namespaces plugin skills by the plugin, so this runs as /meerko:find-leads.
    name: w.name,
    descriptionSuffix: "Uses the Meerko MCP server.",
    toolsLine:
      // No commands, server ids or addresses here: the Directory's policy check refuses them outside the README and
      // link fields (polynode-co/meerko#137, and pluginTextProblems below). The README keeps the exact steps.
      "Use the tools of the Meerko MCP server. If they aren't available, ask me to sign in to Meerko first: in Claude Code, open the list of MCP servers, choose Meerko's and authenticate; in Claude, connect Meerko under Customize → Connectors.",
  });

const plugin = {
  name: "meerko",
  displayName: "Meerko",
  version: VERSION,
  description: DESCRIPTION,
  author,
  homepage: HOMEPAGE,
  repository: REPO_URL,
  // MIT, like the clients (packages/mcp, sdk, cli) and unlike the AGPL server: the plugin is client config and skill
  // text, and its LICENSE is packages/mcp's.
  license: "MIT",
  // The Directory's listing shows these; each returned 200 on 28 Nov 2026. Support is a web page, not a mailto: (the
  // policy check refuses email addresses): the setup guide's Support section, which gives the contact address.
  privacyPolicyUrl: PRIVACY_URL,
  termsOfServiceUrl: TERMS_URL,
  supportUrl: SUPPORT_URL,
  documentationUrl: DOCS_URL,
  keywords: KEYWORDS,
};

const marketplace = {
  name: "meerko",
  owner: author,
  description: "Meerko's plugin for Claude Code: the Meerko MCP server and its sales workflows as skills.",
  plugins: [
    {
      name: plugin.name,
      // The full HTTPS URL: Claude Code clones an `owner/repo` shorthand over SSH, which fails without a GitHub SSH key.
      source: { source: "git-subdir", url: `${REPO_URL}.git`, path: FOLDER, ref: "main" },
      description: DESCRIPTION,
      category: "sales",
      homepage: plugin.homepage,
    },
  ],
};

const readme = [
  "# Meerko plugin for Claude",
  "",
  "Meerko is the open-source outbound engine. This plugin gives Claude Code (and Claude, through the Claude Directory) the",
  "Meerko MCP server and five skills built on it, so you can find B2B leads, verify their work emails, send email sequences",
  "from your own Gmail or Outlook, and sort and answer the replies from a chat. By default every email waits for your approval.",
  "",
  // The Directory's policy check refuses install steps, commands, file names and bare addresses even here
  // (polynode-co/meerko#137): the install commands live on the setup guide, and every address is a plain link.
  "## Getting started",
  "",
  "Add Meerko from the Claude Directory, or from Claude Code's plugin menu. The first time Claude uses Meerko, it asks you",
  "to sign in: your browser opens Meerko's sign-in page, where you continue with Google and click Allow. There is nothing",
  `to paste or set up. The [setup guide](${DOCS_URL}) walks through each step.`,
  "",
  "## What's in it",
  "",
  "- Meerko's MCP server, reached over HTTP and signed in with OAuth.",
  ...WORKFLOWS.map((w) => `- The ${w.name} skill: ${w.description}`),
  "",
  "The skills are the same workflows as the MCP server's prompts, so a skill and a prompt of the same name do the same thing.",
  "",
  ...DATA_AND_OPT_OUT,
  "",
  "## Help and license",
  "",
  `For help, see [Meerko support](${SUPPORT_URL}). The [privacy policy](${plugin.privacyPolicyUrl}) says how Meerko`,
  "handles data. This plugin is MIT-licensed, like Meerko's MCP server package; the rest of the",
  `[Meerko repository](${plugin.repository}) is AGPL-3.0.`,
  "",
].join("\n");

const files: PluginFile[] = [
  { path: ".claude-plugin/plugin.json", content: `${JSON.stringify(plugin, null, 2)}\n` },
  // The icon the ChatGPT listing uses too (chatgpt-app-submission.json).
  { path: ".claude-plugin/icon.png", content: copyOf("docs/design/meerko-icon-512.png") },
  { path: ".mcp.json", content: `${JSON.stringify({ mcpServers: { meerko: { type: "http", url: MCP_URL } } }, null, 2)}\n` },
  { path: "LICENSE", content: copyOf("packages/mcp/LICENSE") },
  ...WORKFLOWS.map((w) => ({ path: `skills/${w.name}/SKILL.md`, content: skill(w) })),
  { path: "README.md", content: readme },
];

const marketplaceFile: PluginFile = { path: ".claude-plugin/marketplace.json", content: `${JSON.stringify(marketplace, null, 2)}\n` };

// ── What Claude Code and the Directory refuse ─────────────────────────────────
const kebab = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const readmeWords = readme.replace(/```[\s\S]*?```/g, "").split(/\s+/).filter(Boolean).length;
failOn("Claude plugin", [
  ...[plugin.name, ...WORKFLOWS.map((w) => w.name)].filter((n) => !kebab.test(n)).map((n) => `"${n}" isn't kebab-case`),
  ...(!/^\d+\.\d+\.\d+$/.test(plugin.version) ? [`plugin.json's version "${plugin.version}" isn't MAJOR.MINOR.PATCH`] : []),
  ...(marketplace.plugins[0].name !== plugin.name ? ["the marketplace entry's name differs from plugin.json's"] : []),
  ...(readmeWords < 40 ? [`README.md has ${readmeWords} words outside code blocks, min 40`] : []),
  ...(!MCP_URL.startsWith("https://") ? [`the MCP server URL ${MCP_URL} isn't https://`] : []),
  ...(!String(files.find((f) => f.path === "LICENSE")?.content).startsWith(`${plugin.license} License`)
    ? [`LICENSE isn't the ${plugin.license} license plugin.json names`]
    : []),
  // Commands, variables, settings file names and web addresses only in the README, the license and link fields.
  ...pluginTextProblems([...files, marketplaceFile]),
]);

writeOrCheck("Claude plugin", "pnpm claude-plugin", FOLDER, files, [marketplaceFile]);
