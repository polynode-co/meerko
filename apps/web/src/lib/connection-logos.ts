import type { Mailbox } from "@meerko/sdk";
import type { Brand } from "@/components/ui/brand";

// Which logo a connected AI or mailbox gets, for every screen that shows one. No match means no logo: the screen
// keeps its robot or its envelope.

export interface KnownAi {
  /** What people call it, whatever name it registered with. */
  name: string;
  brand: Brand;
}

// Matched against the name in lower case, with every sign as a space ("claude-code" is "claude code").
const AIS: [says: RegExp, name: string, brand: Brand][] = [
  [/\bclaude/, "Claude", "claude"],
  [/\bclaude ?code/, "Claude Code", "claude_code"],
  [/\bclaude duet\b/, "Claude Duet", "claude_duet"],
  [/\bchat ?gpt|\bopenai/, "ChatGPT", "chatgpt"],
  [/\b((openai|chat ?gpt) )?codex/, "Codex", "codex"],
  [/\bcursor/, "Cursor", "cursor"],
  [/\bgemini/, "Gemini", "gemini"],
  [/\bperplexity/, "Perplexity", "perplexity"],
  [/\bmistral|\ble chat\b/, "Mistral", "mistral"],
  [/\bgrok/, "Grok", "grok"],
  [/\bvs ?code|\bvisual studio code/, "VS Code", "vscode"],
  [/\bantigravity/, "Antigravity", "antigravity"],
  [/\blm ?studio/, "LM Studio", "lm_studio"],
  [/\bwindsurf/, "Windsurf", "windsurf"],
  [/\bopenclaw/, "OpenClaw", "openclaw"],
  [/\braycast/, "Raycast", "raycast"],
  [/\bn8n\b/, "n8n", "n8n"],
  [/\bcline\b/, "Cline", "cline"],
  [/\bgoose\b/, "goose", "goose"],
  [/\bhermes\b/, "Hermes Agent", "hermes"],
  [/\bmuse\b/, "Muse", "muse"],
  // An everyday word: only when it's the whole name.
  [/^make( com)?$/, "Make", "make"],
];

/** The AI in a text: the longest match, so "Claude Code" is never Claude; of two as long, the one named first. */
function aiIn(text: string): KnownAi | null {
  const words = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const found = AIS.flatMap(([says, name, brand]) => {
    const m = says.exec(words);
    return m ? [{ name, brand, length: m[0].length, at: m.index }] : [];
  }).sort((a, b) => b.length - a.length || a.at - b.at)[0];
  return found ? { name: found.name, brand: found.brand } : null;
}

/** The AI an app's registered name points at, if it's one Meerko has the logo of. What's in brackets counts last. */
export function knownAi(appName: string): KnownAi | null {
  // The Meerko CLI signs in the same way, and may name the machine or tool it runs in.
  if (/^meerko cli\b/i.test(appName)) return null;
  return aiIn(appName.replace(/\(.*?\)/g, " ")) ?? aiIn(appName);
}

// The mail servers of the providers Meerko has a logo of.
const MAIL_HOSTS: [host: RegExp, brand: MailBrand][] = [
  [/(^|\.)(gmail|googlemail)\.com$/, "gmail"],
  [/(^|\.)(outlook|office365)\.com$/, "outlook"],
  [/(^|\.)(zoho\.(com|eu|in|jp|sa|uk|com\.au|com\.cn)|zohocloud\.ca)$/, "zoho"],
  [/(^|\.)(fastmail|messagingengine)\.com$/, "fastmail"],
];

const MAIL_NAMES = { gmail: "Gmail", outlook: "Outlook", zoho: "Zoho", fastmail: "Fastmail" } as const;
type MailBrand = keyof typeof MAIL_NAMES;

/** A mailbox's provider, from how it's connected and its server. Never from its address: a custom domain says nothing. */
export function mailBrand(m: Pick<Mailbox, "provider" | "servers">): MailBrand | null {
  if (m.provider === "gmail" || m.provider === "gmail_imap") return "gmail";
  if (m.provider === "outlook") return "outlook";
  const host = m.servers?.imap.host.toLowerCase();
  return (host && MAIL_HOSTS.find(([says]) => says.test(host))?.[1]) || null;
}

/** A mailbox's logo for `<IconTile>`, named for screen readers unless the text `beside` it already names the provider. */
export function mailLogo(m: Pick<Mailbox, "provider" | "servers"> | undefined, beside: string): { brand?: Brand; label?: string } {
  const brand = m && mailBrand(m);
  if (!brand) return {};
  const label = MAIL_NAMES[brand];
  return beside.toLowerCase().includes(label.toLowerCase()) ? { brand } : { brand, label };
}
