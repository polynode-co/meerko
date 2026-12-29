import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { IntegrationTile } from "@/components/integrations/integration-tile";
import { ArrowLink } from "@/components/site/marketing";
import { SitePage } from "@/components/site/page";
import { MarketingTop } from "@/components/site/page-top";
import { card, display, wrap } from "@/components/site/type";
import { Chip } from "@/components/ui/chip";
import { INTEGRATION_GROUPS, integrations } from "@/lib/integrations";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Integrations: Claude Code, Gmail, Outlook, Slack & more | Meerko",
  description:
    "Everything Meerko, the open-source AI sales agent, connects to: Claude Code, Cursor and Codex over MCP; Gmail, Outlook and IMAP mailboxes; Icypeas and Firecrawl for lead data; Slack and webhooks.",
  alternates: { canonical: "/integrations" },
};

// Everything Meerko connects to, by group.
export default function IntegrationsHub() {
  return (
    <SitePage>
      <MarketingTop
        crumbs={[["Home", "/"], ["Integrations", "/integrations"]]}
        title="Integrations"
        lead={
          <>
            Meerko works inside the tools you already use: your coding agent drives it, your own inbox sends, and replies show up where
            you&apos;ll see them. Everything here works today, on Meerko Cloud and self-hosted.
          </>
        }
      />

      <div className={`${wrap} flex flex-col gap-14 pt-14 pb-16 lg:gap-[88px] lg:pt-[88px] lg:pb-24`}>
        {INTEGRATION_GROUPS.map(({ group, tagline }) => {
          const items = integrations.filter((i) => i.group === group);
          return (
            <section key={group} aria-labelledby={`g-${group}`} className="flex flex-col gap-5 lg:flex-row lg:gap-12">
              <div className="flex flex-col gap-1.5 lg:w-[280px] lg:shrink-0">
                <h2 id={`g-${group}`} className={`${display} text-[24px] leading-[30px] tracking-[-0.9px] text-(--ink)`}>
                  {group}
                </h2>
                <p className="text-[15px] leading-6 text-(--text-muted)">{tagline}</p>
              </div>
              <ul className={`${card} min-w-0 flex-1 overflow-hidden`}>
                {items.map((i, k) => (
                  <li key={i.slug} className={k ? "border-t border-(--line)" : ""}>
                    <a href={i.href} className="group flex items-center gap-4 px-[15px] py-3.5 transition hover:bg-(--surface-head) focus-visible:-outline-offset-2 max-sm:items-start sm:px-[19px]">
                      <IntegrationTile i={i} />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="flex gap-x-2.5 gap-y-1 max-sm:flex-col sm:items-center">
                          <span className="text-[17px] leading-6 font-semibold text-(--ink)">{i.name}</span>
                          <Chip>{i.setup}</Chip>
                        </span>
                        <span className="text-[15px] leading-6 text-(--text-muted)">{i.summary}</span>
                      </span>
                      <span className="sr-only">{i.page ? "See how it works" : "Read the docs"}</span>
                      <ArrowRight
                        aria-hidden
                        className="size-4 shrink-0 text-(--text-muted) transition group-hover:translate-x-0.5 group-hover:text-(--ink) max-sm:hidden motion-reduce:transition-none"
                        strokeWidth={1.75}
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        <div className="flex flex-col gap-1 sm:flex-row sm:gap-9">
          <ArrowLink href={`mailto:${site.contactEmail}`}>Missing one you need? Tell us</ArrowLink>
          <ArrowLink href="/docs/api">Or build it on the API</ArrowLink>
        </div>
      </div>
    </SitePage>
  );
}
