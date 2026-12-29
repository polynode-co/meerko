import { Braces, Mail, Search, Terminal, Webhook, type LucideIcon } from "lucide-react";
import { LogoTile } from "@/components/site/marketing";
import type { Integration } from "@/lib/integrations";

// Brand logos live in public/logos (agents/ and integrations/). What has none gets a plain icon.
const icons: Record<string, LucideIcon> = { webhooks: Webhook, api: Braces, cli: Terminal, generect: Search };

/** An integration's logo on a white tile. An entry that covers two providers gets two tiles, one over the other. */
export function IntegrationTile({ i, size = 40 }: { i: Integration; size?: 36 | 40 | 44 }) {
  const logos = i.logos ?? (i.logo ? [i.logo] : []);
  if (!logos.length) {
    const Icon = icons[i.slug] ?? Mail;
    return (
      <LogoTile size={size}>
        <Icon aria-hidden className="size-[18px]" strokeWidth={1.75} />
      </LogoTile>
    );
  }
  return (
    <span className="flex shrink-0 items-start [&>span+span]:-ml-2.5">
      {logos.slice(0, 2).map((src) => (
        <LogoTile key={src} src={src} size={size} />
      ))}
    </span>
  );
}
