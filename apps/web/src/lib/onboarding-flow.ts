import type { FoundVia, Icp, SignupAgent } from "@meerko/sdk";
import { firstPrompts } from "@meerko/sdk/first-prompts";

// The full-page onboarding after sign-up (app/onboarding): its pages, the options on the three question pages, and
// what the answers turn into. Design: polynode-co/strategy `meerko/design/meerko.pen`, "Onboarding (full page, after
// sign-up)", built on Antwork's onboarding questionnaire.

/** The pages in order. The last one, `done`, isn't counted in "Step n of 7". */
export const FLOW = ["found_via", "agents", "sells_to", "connect_ai", "find_leads", "connect_mailbox", "approve_emails", "done"] as const;
export type FlowStep = (typeof FLOW)[number];
export const QUESTION_COUNT = FLOW.length - 1;

export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** An option tile: a brand mark from public/logos, or a lucide icon named in the component. */
export interface Choice<T extends string> {
  value: T;
  label: string;
  logo?: string;
  /** Black marks shown on a white tile. */
  icon?: "sparkles" | "grid" | "github" | "news" | "users" | "more" | "crown" | "trend" | "megaphone" | "code" | "calculator" | "briefcase";
}

export const FOUND_VIA_CHOICES: Choice<FoundVia>[] = [
  { value: "google", label: "Google search", logo: "/logos/onboarding/google.png" },
  { value: "ai_recommended", label: "An AI recommended it", icon: "sparkles" },
  { value: "claude_directory", label: "Claude's connector directory", logo: "/logos/agents/claude.svg" },
  { value: "github", label: "GitHub", icon: "github" },
  { value: "tools_directory", label: "A tools directory", icon: "grid" },
  { value: "hacker_news", label: "Hacker News", icon: "news" },
  { value: "reddit", label: "Reddit", logo: "/logos/onboarding/reddit.png" },
  { value: "linkedin", label: "LinkedIn", logo: "/logos/onboarding/linkedin.png" },
  { value: "x", label: "X", logo: "/logos/onboarding/x.png" },
  { value: "youtube", label: "YouTube", logo: "/logos/onboarding/youtube.png" },
  { value: "friend", label: "A friend or colleague", icon: "users" },
  { value: "other", label: "Somewhere else", icon: "more" },
];

export type AgentChoice = Exclude<SignupAgent, "none">;

export const AGENT_CHOICES: Choice<AgentChoice>[] = [
  { value: "claude", label: "Claude", logo: "/logos/agents/claude.svg" },
  { value: "chatgpt", label: "ChatGPT", logo: "/logos/agents/openai.svg" },
  { value: "gemini", label: "Gemini", logo: "/logos/agents/gemini.svg" },
  { value: "claude_code", label: "Claude Code", logo: "/logos/onboarding/claude-code.png" },
  { value: "codex", label: "Codex", logo: "/logos/onboarding/codex.png" },
  { value: "cursor", label: "Cursor", logo: "/logos/agents/cursor.svg" },
  { value: "grok", label: "Grok", logo: "/logos/agents/grok.svg" },
  { value: "other", label: "Another one", icon: "more" },
];

export const agentLabel = (a: AgentChoice) => AGENT_CHOICES.find((c) => c.value === a)?.label ?? a;

/** The AI an OAuth app's registered name points at ("ChatGPT", "Claude Code"…), if it's one we know. */
export function agentOf(appName: string | undefined): AgentChoice | null {
  const n = appName?.toLowerCase() ?? "";
  if (!n) return null;
  if (n.includes("claude code")) return "claude_code";
  if (n.includes("claude")) return "claude";
  if (n.includes("chatgpt") || n.includes("openai")) return "chatgpt";
  return (["codex", "cursor", "gemini", "grok"] as const).find((a) => n.includes(a)) ?? null;
}

export const PERSONAS = ["founders", "sales", "marketing", "product", "ops_finance", "hr", "agencies", "other"] as const;
export type Persona = (typeof PERSONAS)[number];

export const PERSONA_CHOICES: Choice<Persona>[] = [
  { value: "founders", label: "Founders and CEOs", icon: "crown" },
  { value: "sales", label: "Sales leaders", icon: "trend" },
  { value: "marketing", label: "Marketing leaders", icon: "megaphone" },
  { value: "product", label: "Product and engineering", icon: "code" },
  { value: "ops_finance", label: "Operations and finance", icon: "calculator" },
  { value: "hr", label: "HR and people", icon: "users" },
  { value: "agencies", label: "Agencies", icon: "briefcase" },
  { value: "other", label: "Someone else", icon: "more" },
];

/** What each pick adds to the ICP, and how the find-leads prompt says it. "Someone else" adds nothing. */
const PERSONA_ICP: Record<Persona, { titles?: string[]; keywords?: string[]; say?: string }> = {
  founders: { titles: ["Founder", "Co-founder", "CEO"], say: "founders and CEOs" },
  sales: { titles: ["Head of Sales", "VP Sales", "Sales Director", "Chief Revenue Officer"], say: "sales leaders" },
  marketing: { titles: ["Head of Marketing", "VP Marketing", "Marketing Director", "CMO"], say: "marketing leaders" },
  product: { titles: ["Head of Product", "VP Product", "CTO", "VP Engineering", "Head of Engineering"], say: "product and engineering leaders" },
  ops_finance: { titles: ["COO", "CFO", "Head of Operations", "Finance Director"], say: "operations and finance leaders" },
  hr: { titles: ["Head of People", "VP People", "HR Director", "Chief People Officer"], say: "HR and people leaders" },
  agencies: { keywords: ["agency"], say: "agency owners" },
  other: {},
};

/** "a, b and c". */
export function listing(parts: string[]) {
  return parts.length <= 1 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

/**
 * The ICP from the "Who do you sell to?" picks, on top of what the workspace already has: their titles and keywords
 * are added, nothing is taken away. Null when the picks add nothing (only "Someone else").
 */
export function icpFromPersonas(personas: Persona[], current: Icp | null): Icp | null {
  const titles = personas.flatMap((p) => PERSONA_ICP[p].titles ?? []);
  const keywords = personas.flatMap((p) => PERSONA_ICP[p].keywords ?? []);
  if (!titles.length && !keywords.length) return null;
  const merge = (a: string[] | undefined, b: string[]) => {
    const out = [...(a ?? [])];
    for (const x of b) if (!out.some((y) => y.toLowerCase() === x.toLowerCase())) out.push(x);
    return out.length ? out.slice(0, 50) : undefined;
  };
  const say = personas.map((p) => PERSONA_ICP[p].say).filter((s): s is string => !!s);
  return {
    ...current,
    summary: current?.summary ?? `Sells to ${listing(say)}`.slice(0, 500),
    titles: merge(current?.titles, titles),
    keywords: merge(current?.keywords, keywords),
  };
}

/** A website as typed ("https://www.acme.com/") down to its host ("acme.com"), or "" when it isn't one. */
export function websiteHost(site: string) {
  const s = site.trim();
  if (!s) return "";
  try {
    const host = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`).hostname.replace(/^www\./, "").toLowerCase();
    return host.includes(".") ? host : "";
  } catch {
    return "";
  }
}

/** The find-leads request the onboarding hands the person's AI, written from their answers. */
export function findLeadsPrompt(personas: Persona[], website: string) {
  const who = listing(personas.map((p) => PERSONA_ICP[p].say).filter((s): s is string => !!s)) || "decision-makers who'd buy from me";
  const host = websiteHost(website);
  return host ? `Use Meerko to find 20 ${who} who'd buy from us, with their work emails. My website is ${host}.` : `Use Meerko to find 20 ${who}, with their work emails.`;
}

/** The onboarding's prompts: the find-leads one above, written from the answers, then the shared first prompts. */
export function onboardingPrompts(personas: Persona[], website: string) {
  return [findLeadsPrompt(personas, website), ...firstPrompts({ website: websiteHost(website), icp: icpFromPersonas(personas, null) }).slice(1)];
}

export const DRAFT_SEQUENCE_PROMPT = "Use Meerko to write a 3-step email sequence for my first leads and enroll them. Leave it as a draft: I'll approve it in Meerko.";

export const rewritePrompt = (name: string) => `Rewrite the emails in my Meerko sequence "${name}": shorter, plainer, one question each. Keep it a draft.`;

/** How many leads the onboarding looks up per press, like the leads page's button. */
export const FIND_EMAILS_PER_PRESS = 25;

/** Who a sequence could write to: leads with an address that works, and leads nobody has looked one up for yet. */
export function emailReach(rows: { data: Record<string, unknown> }[]) {
  const has = (v: unknown) => v !== null && v !== undefined && v !== "";
  return {
    reachable: rows.filter((r) => String(r.data.email ?? "").includes("@") && r.data.email_verification !== "undeliverable").length,
    findable: rows.filter((r) => !has(r.data.email) && !has(r.data.email_certainty)).length,
  };
}

/** What looking up `leads` emails costs, before pressing (core/credits.ts CREDIT_PRICES: 5 to find one, 1 to check it). */
export function findEmailsCost(leads: number, credits: { enabled: boolean; balance: number | null }) {
  if (!credits.enabled) return "It runs on your own provider keys, with no Meerko credits.";
  const most = (leads * 6).toLocaleString("en");
  return `It costs 5 credits for each email found, plus 1 if it needs checking: ${most} credits at most. Misses are free. You have ${(credits.balance ?? 0).toLocaleString("en")}.`;
}
