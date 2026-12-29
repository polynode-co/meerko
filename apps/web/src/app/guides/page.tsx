import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { CardGrid, ClosingPanel, LinkCard, LogoTile, Section, SectionHead } from "@/components/site/marketing";
import { SitePage } from "@/components/site/page";
import { MarketingTop } from "@/components/site/page-top";
import { cardLink, display, label, wrap } from "@/components/site/type";
import { ButtonLink } from "@/components/ui/button";
import { alternatives, FEATURED_GUIDE, guideBySlug, guides, TOPICS, topicMeta } from "@/lib/content";
import { site } from "@/lib/site";

// The guides hub: the featured guide, a numbered list of every guide, comparisons and a closing panel.

export const metadata: Metadata = {
  title: "Outbound Guides: Cold Email, Deliverability & GTM | Meerko",
  description: "Practical guides on cold email follow-ups, subject lines, templates, Gmail sending limits, deliverability and GTM engineering, with sources.",
  alternates: { canonical: "/guides" },
};

// The follow-up cadence from the featured guide, as a preview.
const cadence: [string, string][] = [
  ["Day 1", "First email"],
  ["Day 4", "Follow-up 1 · a short bump with something new"],
  ["Day 8", "Follow-up 2 · a different angle"],
  ["Day 14", "Follow-up 3 · the polite close"],
];

export default function GuidesHub() {
  const featured = guideBySlug(FEATURED_GUIDE);
  const ordered = TOPICS.flatMap((t) => guides.filter((g) => g.topic === t));
  return (
    <SitePage>
      <MarketingTop
        crumbs={[["Home", "/"], ["Guides", "/guides"]]}
        label="Guides"
        title="Outbound guides"
        lead="How to write cold email that gets replies, send it without landing in spam, and build the systems around it. Every fact links to its source."
      />

      <div className={`${wrap} pt-14 lg:pt-[88px]`}>
        <a href={`/guides/${featured.slug}`} className={`group ${cardLink} flex flex-col gap-8 rounded-[16px]! p-5 sm:p-8 lg:flex-row lg:items-center lg:gap-14 lg:p-10`}>
          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <span className={`${label} text-(--accent-ink)`}>Start here · {featured.topic}</span>
            <h2 className={`${display} text-[26px] leading-[31px] tracking-[-1px] text-(--ink) sm:text-[32px] sm:leading-10 sm:tracking-[-1.4px]`}>{featured.title}</h2>
            <p className="text-[17px] leading-[27px] text-(--text-muted)">{featured.summary} With the CAN-SPAM rules you have to follow.</p>
            <span className="inline-flex items-center gap-2 pt-1 text-[14px] leading-6 font-medium text-(--ink)">
              Read the guide <ArrowRight aria-hidden className="size-4 transition group-hover:translate-x-0.5 motion-reduce:transition-none" strokeWidth={1.75} />
            </span>
          </div>
          <ol className="divide-y divide-(--line) rounded-[12px] border border-(--line) bg-white lg:w-[480px] lg:shrink-0">
            {cadence.map(([day, text], i) => (
              <li key={day} className="flex gap-4 px-[15px] py-[13px] text-[15px] leading-[23px] text-(--ink)">
                <span className={`${label} w-14 shrink-0 ${i === 1 ? "text-(--accent-ink)" : "text-(--text-muted)"}`}>{day}</span>
                {text}
              </li>
            ))}
          </ol>
        </a>
      </div>

      <Section rule={false} className="gap-16 lg:gap-24">
        {TOPICS.map((topic) => (
          <div key={topic} className="flex flex-col">
            <h2 className={`${display} text-[26px] leading-[31px] tracking-[-1px] text-(--ink) sm:text-[32px] sm:leading-10 sm:tracking-[-1.4px]`}>{topic}</h2>
            <p className="pt-1 pb-5 text-[17px] leading-[27px] text-(--text-muted)">{topicMeta[topic].tagline}</p>
            <ul>
              {guides
                .filter((g) => g.topic === topic)
                .map((g) => (
                  <li key={g.slug} className="border-t-2 border-(--line)">
                    <a href={`/guides/${g.slug}`} className="group flex items-start gap-4 py-5 sm:gap-6">
                      <span className="w-7 shrink-0 font-label text-[13px] leading-7 text-(--accent-ink) sm:w-12">{String(ordered.indexOf(g) + 1).padStart(2, "0")}</span>
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="text-[17px] leading-7 font-medium text-(--ink) underline-offset-4 group-hover:underline sm:text-[20px]">{g.title}</span>
                        <span className="text-[15px] leading-6 text-(--text-muted)">{g.summary}</span>
                      </span>
                      <ArrowRight aria-hidden className="mt-1.5 hidden size-4 shrink-0 text-(--text-muted) transition group-hover:translate-x-0.5 group-hover:text-(--ink) motion-reduce:transition-none sm:block" strokeWidth={1.75} />
                    </a>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </Section>

      <Section id="comparisons">
        <SectionHead id="comparisons" title="Comparisons">
          Meerko next to the tools it replaces, from each vendor&apos;s own pages.
        </SectionHead>
        <CardGrid>
          {alternatives.map((a) => (
            <LinkCard key={a.slug} href={`/alternatives/${a.slug}`} icon={<LogoTile src={a.logo} size={40} />} title={`Meerko vs ${a.name}`}>
              {a.name} pricing and features
            </LinkCard>
          ))}
        </CardGrid>
        <div className="pt-6 lg:pt-10">
          <ClosingPanel
            titleAs="p"
            title="Put the guides to work"
            body="Meerko finds the leads, sends the sequence from your own Gmail or Outlook and stops it when someone replies, driven from Claude Code."
          >
            <ButtonLink href={site.pricingUrl} variant="primary" trailing={<ArrowRight aria-hidden />}>
              Get started free
            </ButtonLink>
          </ClosingPanel>
        </div>
      </Section>
    </SitePage>
  );
}
