import Image from "next/image";

export function LogoMark({ size = 32 }: { size?: number }) {
  // The mascot's head (meerko-mascot.svg cropped at the chin), 129×85.
  return <Image src="/meerko-mark.svg" alt="" width={size} height={Math.round((size * 85) / 129)} priority />;
}

/** The mark and the name, linking home. */
export function Logo() {
  return (
    <a href="/" aria-label="Meerko home" className="flex w-fit items-center gap-2 rounded-sm">
      <LogoMark size={39} />
      <span className="font-head text-[26px] leading-none tracking-[-1px] text-kit-ink">meerko</span>
    </a>
  );
}

const brands = {
  claude: "/logos/agents/claude.svg",
  claude_code: "/logos/onboarding/claude-code.png",
  chatgpt: "/logos/agents/openai.svg",
  codex: "/logos/onboarding/codex.png",
  cursor: "/logos/agents/cursor.svg",
  gemini: "/logos/agents/gemini.svg",
  perplexity: "/logos/agents/perplexity.svg",
  mistral: "/logos/agents/mistral.svg",
  claude_duet: "/logos/agents/claude-duet.svg",
  grok: "/logos/agents/grok.svg",
  vscode: "/logos/agents/vscode.png",
  antigravity: "/logos/agents/antigravity.png",
  lm_studio: "/logos/agents/lmstudio.svg",
  windsurf: "/logos/agents/windsurf.svg",
  openclaw: "/logos/agents/openclaw.png",
  raycast: "/logos/agents/raycast.svg",
  n8n: "/logos/agents/n8n.png",
  cline: "/logos/agents/cline.svg",
  goose: "/logos/agents/goose.png",
  hermes: "/logos/agents/hermes.png",
  muse: "/logos/agents/muse.svg",
  make: "/logos/agents/make.png",
  google: "/logos/onboarding/google.png",
  gmail: "/logos/integrations/gmail.png",
  outlook: "/logos/integrations/outlook.png",
  zoho: "/logos/integrations/zoho.svg",
  fastmail: "/logos/integrations/fastmail.svg",
  slack: "/logos/integrations/slack.png",
  hubspot: "/logos/hubspot.svg",
} as const;
export type Brand = keyof typeof brands;

/** Another product's mark, for a button or a row that names it. `label` is for a row whose text doesn't. */
export function BrandLogo({ brand, size = 16, label = "" }: { brand: Brand; size?: number; label?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- a small mark; next/image adds nothing here
  return <img src={brands[brand]} alt={label}width={size} height={size} style={{ width: size, height: size }} className="shrink-0 object-contain" />;
}

/** GitHub mark (lucide dropped brand icons in v1). Path from GitHub's octicons, MIT. */
export function GitHubIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden className={className}>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}
