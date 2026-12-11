// What the Meerko plugins share: the MCP server, the description, and the skills, all built from the MCP server's own
// workflows (packages/mcp/src/workflows.ts) so no plugin's skills can drift from the MCP prompts. Used by
// scripts/perplexity-plugin.mts (integrations/perplexity-plugin/) and scripts/claude-plugin.mts
// (integrations/claude-plugin/ and .claude-plugin/marketplace.json).
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { skillText, WORKFLOWS, type Workflow } from "../packages/mcp/src/workflows.ts";

export { WORKFLOWS };

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Meerko Cloud's MCP server, signed in with OAuth. */
export const MCP_URL = "https://api.meerko.ai/mcp";

export const DESCRIPTION =
  "Meerko, the open-source outbound engine: find B2B leads, verify their work emails, send email sequences from your own Gmail or Outlook, and sort and answer the replies. By default every email waits for your approval.";

export interface PluginFile {
  path: string;
  /** Text, or the bytes of a file copied in (an icon). */
  content: string | Buffer;
}

/** A file of the repo, copied into a plugin as it is. */
export const copyOf = (repoPath: string) => readFileSync(join(root, repoPath));

/** A workflow as a SKILL.md: YAML front matter with its name and description, a title, a line on where the tools are, the recipe. */
export const skillFile = (w: Workflow, opts: { name: string; descriptionSuffix: string; toolsLine: string }) =>
  [
    "---",
    `name: ${opts.name}`,
    `description: ${JSON.stringify(`${w.description} ${opts.descriptionSuffix}`)}`,
    "---",
    "",
    `# ${w.title}`,
    "",
    opts.toolsLine,
    "",
    skillText(w),
    "",
  ].join("\n");

/** Every file under the folder, relative to it. */
const onDisk = (dir: string, prefix = ""): string[] =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? onDisk(join(dir, d.name), `${prefix}${d.name}/`) : [`${prefix}${d.name}`]))
    : [];

/** Whether the file at `p` holds exactly `content`. */
const same = (p: string, content: string | Buffer) => existsSync(p) && readFileSync(p).equals(Buffer.from(content));

/**
 * Writes a generated folder (replacing what's there) plus single files elsewhere in the repo, or with `--check` on the
 * command line lists what is out of date and exits 1. Paths are relative to the repo root.
 */
export function writeOrCheck(label: string, command: string, folder: string, files: PluginFile[], extras: PluginFile[] = []) {
  const dir = join(root, folder);
  if (process.argv.includes("--check")) {
    const stale: string[] = [];
    for (const f of files) if (!same(join(dir, f.path), f.content)) stale.push(`${folder}/${f.path}`);
    for (const p of onDisk(dir)) if (!files.some((f) => f.path === p)) stale.push(`${folder}/${p} (not generated)`);
    for (const f of extras) if (!same(join(root, f.path), f.content)) stale.push(f.path);
    if (stale.length) {
      console.error(`The ${label} is out of date: run \`${command}\`.\n${stale.map((s) => `  - ${s}`).join("\n")}`);
      process.exit(1);
    }
    console.log(`${label} is up to date.`);
    return;
  }
  rmSync(dir, { recursive: true, force: true });
  for (const f of files) {
    mkdirSync(dirname(join(dir, f.path)), { recursive: true });
    writeFileSync(join(dir, f.path), f.content);
  }
  for (const f of extras) {
    mkdirSync(dirname(join(root, f.path)), { recursive: true });
    writeFileSync(join(root, f.path), f.content);
  }
  console.log(`Wrote ${folder}/ (${files.length} files)${extras.length ? ` and ${extras.map((f) => f.path).join(", ")}` : ""}`);
}

// The Claude Directory's policy check refuses a plugin whose text holds commands or web addresses (polynode-co/meerko#137).
// In every file, README included: install steps, shell or download commands, package manager names, variables (also
// ${user_config.x}), settings, credential or agent file names (.mcp.json, settings.json, CLAUDE.md), hook names, Claude
// Code options, steps that start another agent, character codes, code that looks like an address (window.top) and any
// link that isn't a plain [text](target). Web addresses and emails may stay only as plain links in the top-level README,
// changelog or license, and in link fields such as homepage or url in plugin.json or .mcp.json.
const ADDRESS_FILES = new Set(["README.md", "CHANGELOG.md", "LICENSE"]);
/** JSON keys whose value is a link: `homepage`, `url`, `repository` and the `…Url` fields of plugin.json. */
const isLinkField = (key: string) => key === "homepage" || key === "repository" || /url$/i.test(key);
/** A plain Markdown link to a web page or an email address: what an address file may hold. */
const PLAIN_LINK = /\[([^\][\n]+)\]\((?:https:\/\/|mailto:)[^\s()<>"]+\)/g;

/** Web addresses: refused outside link fields and the plain links of an address file. */
export const ADDRESS_PATTERNS: [what: string, pattern: RegExp][] = [
  ["a web address", /\b(?:https?|mailto|ftp):|\bwww\./i],
  ["an email address", /[\w.+-]+@[\w-]+\.[a-z]{2,}/i],
  ["a domain", /\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:ai|app|co|com|dev|es|eu|io|me|net|org|sh|so|xyz)\b/i],
];

/** Refused in every file. */
export const FORBIDDEN_IN_PLUGIN_TEXT: [what: string, pattern: RegExp][] = [
  ["a slash command", /(?:^|[\s(`"'])\/[a-z][\w:-]*/im],
  ["a variable", /\$\{?[A-Za-z_][\w.]*|\{\{[^}]*\}\}|%[A-Z_]+%|\buser_config\./],
  ["a shell or package manager command", /\b(?:npm|npx|pnpm|yarn|bunx|pipx?|brew|curl|wget|sudo|git clone|claude (?:mcp|plugin))\b/i],
  ["a code block", /```|~~~/],
  ["a settings or credential file name", /(?:^|[^\w])\.(?:env|mcp\.json|npmrc|netrc)\b|\b[\w.-]+\.(?:json|ya?ml|toml|ini|pem|env|key)\b|\bcredentials\b/i],
  ["an agent file name", /\b(?:CLAUDE|AGENTS|GEMINI|SKILL)\.md\b|\.cursorrules\b|copilot-instructions/i],
  ["a hook name", /\b(?:SessionStart|SessionEnd|PreToolUse|PostToolUse\w*|UserPromptSubmit|SubagentStart|SubagentStop|PreCompact|PermissionRequest)\b/],
  ["a command-line option", /(?:^|[\s(`"'])--[a-z][\w-]*/im],
  ["a step that starts another agent", /\b(?:sub-?agents?|claude -p|(?:start|spawn|launch|run) (?:an?(?:other)? )?(?:AI )?agent)\b/i],
  ["a character code", /&#?[a-z0-9]+;/i],
  ["code that looks like an address", /\b(?:window|document|globalThis|location|navigator|process)\.[a-z]\w*/],
  ["a link that isn't a plain [text](target)", /<(?:https?:|mailto:|a\s)|\]\[|^\s*\[[^\]]+\]:\s|\]\([^)]*\s"[^"]*"\)/im],
  ["an MCP server id", /\bplugin:[\w-]+:[\w-]+/],
];

/** Every string in a JSON value that isn't a link field, with its path. */
const jsonTexts = (value: unknown, path = ""): [string, string][] =>
  typeof value === "string"
    ? [[path, value]]
    : Array.isArray(value)
      ? value.flatMap((v, i) => jsonTexts(v, `${path}[${i}]`))
      : value && typeof value === "object"
        ? Object.entries(value).flatMap(([k, v]) => (isLinkField(k) ? [] : jsonTexts(v, path ? `${path}.${k}` : k)))
        : [];

/** Where a plugin's text breaks the Directory's rule on commands and web addresses: one line per match. */
export function pluginTextProblems(files: PluginFile[]): string[] {
  const problems: string[] = [];
  for (const f of files) {
    if (/\.(?:png|jpe?g|gif|webp|ico)$/i.test(f.path)) continue;
    const content = f.content.toString();
    const texts: [string, string][] = f.path.endsWith(".json") ? jsonTexts(JSON.parse(content)) : [["", content]];
    for (const [where, text] of texts) {
      const check = (t: string, patterns: [string, RegExp][]) => {
        for (const [what, pattern] of patterns) {
          const m = t.match(pattern);
          if (m) problems.push(`${f.path}${where ? ` (${where})` : ""} has ${what}: "${m[0].trim()}"`);
        }
      };
      check(text, FORBIDDEN_IN_PLUGIN_TEXT);
      // An address file keeps its plain links; the rest of its text, like every other file, holds no address.
      check(ADDRESS_FILES.has(f.path) ? text.replace(PLAIN_LINK, "$1") : text, ADDRESS_PATTERNS);
    }
  }
  return problems;
}

/** Exits 1 when a plugin breaks a limit its host states. */
export function failOn(label: string, problems: string[]) {
  if (!problems.length) return;
  console.error(`The ${label} breaks its host's limits:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  process.exit(1);
}
