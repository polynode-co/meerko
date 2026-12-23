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
//   reference, "Directory listing fields": "Set them only in `plugin.json`", checked again 23 Dec 2026). Validators
//   before Claude Code v2.1.281, such as the one behind the Directory portal's four "Unrecognized field" findings,
//   report them as unknown; that finding is a warning, so keep them. Every key of plugin.json and marketplace.json is
//   in the reference: `claude plugin validate --strict` (v2.1.331) passes both with no unknown field.
// - The Directory's policy review refuses a plugin whose MCP server has tools that send, delete, pay or change access
//   when the README, the manifest and the skills don't say so ("Undescribed server tools that send or delete", on
//   3f17afa). TOOLS_SECTION below says it in the README, ACTIONS in both descriptions and CAUTION in every skill. The
//   build fails when a tool that changes something (packages/mcp/src/annotations.ts) isn't named in the README.
// - `/plugin marketplace add polynode-co/meerko` reads `.claude-plugin/marketplace.json` at the repository root, on the
//   default branch (`dev`). Its entry fetches the plugin from `main` with a `git-subdir` source, so what installs is
//   what's released, the same as meerko.ai.
// - `claude plugin validate --profile directory` also wants an icon (a square PNG of 512 to 2,048 px, which becomes
//   the listing's icon on the first submission only) and a privacy policy URL.
import { TOOL_ANNOTATIONS } from "../packages/mcp/src/annotations.ts";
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
const VERSION = "1.0.1";

// What the server's tools can do beyond reading, for the manifest and the marketplace entry. DESCRIPTION ends with the
// approval default, so this goes before it.
const APPROVAL = " By default every email waits for your approval.";
if (!DESCRIPTION.endsWith(APPROVAL)) throw new Error("plugin-files.mts's DESCRIPTION no longer ends with the approval default");
const ACTIONS =
  " Its tools can send real email from your mailboxes, delete leads, tables and sequences for good, change your mailboxes' settings, spend credits, and give you a link to the page where you buy more.";
const description = `${DESCRIPTION.slice(0, -APPROVAL.length)}${ACTIONS}${APPROVAL}`;

/** In every skill, since a skill is what Claude reads before it reaches for the tools. */
const CAUTION =
  "Some Meerko tools send real email to real people, delete data for good or change a mailbox's settings, and searching for leads and finding emails spend credits. Ask me before you send, delete or change a mailbox, and never start, approve or send an email I haven't told you to.";

const skill = (w: (typeof WORKFLOWS)[number]) =>
  skillFile(w, {
    // Claude Code namespaces plugin skills by the plugin, so this runs as /meerko:find-leads.
    name: w.name,
    descriptionSuffix: "Uses the Meerko MCP server.",
    toolsLine:
      // No commands, server ids or addresses here: the Directory's policy check refuses them outside the README and
      // link fields (polynode-co/meerko#137, and pluginTextProblems below). The README keeps the exact steps.
      "Use the tools of the Meerko MCP server. If they aren't available, ask me to sign in to Meerko first: in Claude Code, open the list of MCP servers, choose Meerko's and authenticate; in Claude, connect Meerko under Customize → Connectors.\n\n" +
      CAUTION,
  });

const plugin = {
  name: "meerko",
  displayName: "Meerko",
  version: VERSION,
  description,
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
      description,
      category: "sales",
      homepage: plugin.homepage,
    },
  ],
};

// Every line matches packages/mcp/src/server.ts (the tools' own descriptions) and core's approvals.ts (a workspace
// approves each sequence email and each reply draft unless a signed-in person turns that off: PUT /v1/sending-mode is
// `access: "user"`, so no tool reaches it). Tool names are plain words here, as in the skills.
const readOnly = Object.entries(TOOL_ANNOTATIONS).filter(([, a]) => a.readOnlyHint).map(([name]) => name);
const TOOLS_SECTION = [
  "## What the tools can do",
  "",
  `Meerko's MCP server has ${Object.keys(TOOL_ANNOTATIONS).length} tools. ${readOnly.length} of them only read:`,
  `${readOnly.join(", ")}.`,
  "The others change something in your Meerko workspace or outside it. These are the ones that send, delete, change a",
  "mailbox, spend credits or lead to a payment page:",
  "",
  "- **Tools that send email.** Real emails go to real people, from the Gmail or Outlook mailboxes you connected.",
  "  start_sequence starts or resumes a sequence for the leads enrolled in it. approve_emails releases the sequence",
  "  emails that were waiting for you, and sends a reply draft at once. enroll_rows adds leads to a sequence, and in one",
  "  that is already running they get its emails. draft_reply saves an answer to a reply as a draft. send_test_email",
  "  sends one test email, at once, from a mailbox to the address you give.",
  "- **Sends wait for your approval by default.** A new workspace approves every email: each sequence email and each",
  "  reply draft waits until you approve it, in the Meerko dashboard or by telling Claude to approve it. Starting a",
  "  sequence doesn't skip that. Only you can turn this off, signed in to the dashboard's Connections page: no tool",
  "  changes the setting. If you do turn it off, sequence emails go when they are due and draft_reply sends its answer",
  "  at once. The tools that start, approve or test a send tell Claude to confirm with you first.",
  "- **Tools that delete or overwrite.** delete_data permanently deletes a table with its rows, the rows you choose, a",
  "  sequence or a reply draft, and can't be undone; it refuses a table or sequence that is still sending.",
  "  manage_routine can delete an Autopilot routine. set_icp replaces your ideal customer profile and rescores every",
  "  lead. update_rows overwrites cell values, pipeline stages and score adjustments. manage_table renames a table and",
  "  can replace an AI column's instruction. manage_sequence replaces a sequence's steps, mailboxes or send window, or",
  "  pauses it. enrich_rows can replace the emails it found before.",
  "- **Tools that change mailboxes and workspaces.** manage_mailbox gives you a Google or Microsoft sign-in link to",
  "  connect an inbox, which you open and approve yourself, and it changes a connected mailbox's daily send limit,",
  "  sender name and warm-up ramp, or lifts a hold Meerko put on it after too many bounces. manage_workspace switches",
  "  the workspace Claude acts on, creates one or renames one. No tool invites people, changes who can open a workspace",
  "  or closes your account.",
  "- **Tools that spend credits or link to payment.** On Meerko Cloud, find_leads costs 1 credit for each lead it saves",
  "  (counting matches is free) and enrich_rows costs 5 credits for an email found, 1 for a verification and 80 for a",
  "  phone number. No tool takes a payment or holds a card: when credits run low or out, get_workspace and enrich_rows",
  "  return a link to Meerko's page where you buy more, and you pay there yourself.",
  "- **Tools that reach other services.** sync_crm creates contacts in the HubSpot or Attio account you connected and",
  "  overwrites the fields of the ones it matches. manage_routine can start the Claude routine or webhook you connected",
  "  for Autopilot, and creates, edits or pauses routines. read_website fetches a public web page, and list_mailboxes",
  "  can look up your sending domains' DNS records.",
  "- **Other tools that write.** import_rows adds rows to a table, classify_reply labels a reply, and start_routine_run",
  "  records that an Autopilot run began.",
];

const readme = [
  "# Meerko plugin for Claude",
  "",
  "Meerko is the open-source outbound engine. This plugin gives Claude Code (and Claude, through the Claude Directory) the",
  "Meerko MCP server and five skills built on it, so you can find B2B leads, verify their work emails, send email sequences",
  "from your own Gmail or Outlook, and sort and answer the replies from a chat. Some of its tools send email, delete data,",
  "change mailbox settings or spend credits: the section on what the tools can do lists them. By default every email waits",
  "for your approval.",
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
  ...TOOLS_SECTION,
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
  // A tool that changes something and the README doesn't name: describe it in TOOLS_SECTION.
  ...Object.entries(TOOL_ANNOTATIONS)
    .filter(([name, a]) => !a.readOnlyHint && !new RegExp(`\\b${name}\\b`).test(TOOLS_SECTION.join("\n")))
    .map(([name]) => `README.md doesn't say what the tool ${name} does (it ${TOOL_ANNOTATIONS[name].destructiveHint ? "deletes, overwrites or sends" : "writes"})`),
  // Commands, variables, settings file names and web addresses only in the README, the license and link fields.
  ...pluginTextProblems([...files, marketplaceFile]),
]);

writeOrCheck("Claude plugin", "pnpm claude-plugin", FOLDER, files, [marketplaceFile]);
