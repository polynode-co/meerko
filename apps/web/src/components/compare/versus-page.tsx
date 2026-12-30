import { ArrowRight } from "lucide-react";
import { ArrowLink, CardGrid, CheckList, Faq, LinkCard, Section, SectionHead, SourceList, type Source } from "@/components/site/marketing";
import { SitePage } from "@/components/site/page";
import { LogoPair, MarketingTop } from "@/components/site/page-top";
import { DataTable } from "@/components/site/table";
import { card, display, label, wrap } from "@/components/site/type";
import { ButtonLink } from "@/components/ui/button";
import { alternatives, guideBySlug, versusPages } from "@/lib/content";
import { CHECKED_ON } from "@/lib/sources";
import { site } from "@/lib/site";
import { LogoCard, PricingSection, TopLinks, numbered, type VendorPricing } from "./parts";

// /compare/<a>-vs-<b>: two other tools side by side, in the same look as /alternatives/<vendor>.
// Every cell about either tool cites that tool's own page. Meerko only appears as a third option at the end.

export interface VersusTool {
  name: string;
  /** The vendor's own site icon (public/logos). */
  logo: string;
  /** Its /alternatives page, if there is one. */
  alternative?: string;
  pricing: VendorPricing;
  /** "Pick <tool> if…" reasons, each sourced. */
  pickIf: { text: string; source: Source }[];
}

export interface VersusRow {
  label: string;
  a: string;
  aSource: Source;
  b: string;
  bSource: Source;
}

export interface Versus {
  /** URL slug under /compare. */
  slug: string;
  a: VersusTool;
  b: VersusTool;
  intro: string;
  rows: VersusRow[];
  faq: [string, string][];
  /** Guide slugs (lib/content) about either tool, linked next to the other head-to-heads. */
  guides?: string[];
  /** Pages to read next, shown under the intro: where Meerko runs, the docs, sign-up. */
  links?: [label: string, href: string][];
  /** When the facts were checked, if not on the shared CHECKED_ON date. */
  checkedOn?: string;
  /** How the prices are billed, if not all monthly (shown under the table). */
  billing?: string;
}

export function VersusPage({ v }: { v: Versus }) {
  const { a, b } = v;
  const title = `${a.name} vs ${b.name}`;
  const { sources, Ref } = numbered([
    ...v.rows.flatMap((r) => [r.aSource, r.bSource]),
    ...[a, b].flatMap((t) => [...t.pickIf.map((p) => p.source), t.pricing.source]),
  ]);

  return (
    <SitePage>
      <MarketingTop
        crumbs={[["Home", "/"], ["Alternatives", "/alternatives"], [title, `/compare/${v.slug}`]]}
        above={<LogoPair versus a={{ src: a.logo, alt: `${a.name} logo` }} b={{ src: b.logo, alt: `${b.name} logo` }} label="Head-to-head" />}
        title={`${title}: features and pricing (2026)`}
        lead={v.intro}
      >
        {v.links && <TopLinks links={v.links} />}
      </MarketingTop>

      <Section rule={false} className="gap-4 pb-0!">
        <DataTable
          head={["Feature", a.name, b.name]}
          widths={["26%", "37%", "37%"]}
          rows={v.rows.map((r) => [
            r.label,
            <>
              {r.a}
              <Ref s={r.aSource} />
            </>,
            <>
              {r.b}
              <Ref s={r.bSource} />
            </>,
          ])}
        />
        <p className="text-[13px] leading-5 text-(--text-muted)">
          Facts from {a.name}&apos;s and {b.name}&apos;s own pages, checked {v.checkedOn ?? CHECKED_ON}.{" "}
          {v.billing ?? "Prices are per month on monthly billing."}
        </p>
      </Section>

      <Section rule={false} className="gap-4">
        <div className="grid gap-3.5 md:grid-cols-2 lg:gap-5">
          {[a, b].map((t) => (
            <LogoCard key={t.name} logo={t.logo} title={`Pick ${t.name} if`}>
              <CheckList
                items={t.pickIf.map((p) => (
                  <>
                    {p.text}
                    <Ref s={p.source} />
                  </>
                ))}
              />
            </LogoCard>
          ))}
        </div>
      </Section>

      {[a, b].map((t) => (
        <PricingSection key={t.name} name={t.name} pricing={t.pricing}>
          <Ref s={t.pricing.source} />
        </PricingSection>
      ))}

      <section className={`${wrap} pb-16 lg:pb-24`}>
        <div className={`${card} flex flex-col items-start gap-5 rounded-[16px]! border-(--accent-line)! p-6 sm:p-12`}>
          <p className={`${label} -mb-3 text-(--accent-ink)`}>A third option</p>
          <h2 className={`${display} text-[26px] leading-[31px] tracking-[-1px] text-(--ink) sm:text-[32px] sm:leading-10 sm:tracking-[-1.4px]`}>
            Or run outbound from your own assistant.
          </h2>
          <p className="max-w-[820px] text-[17px] leading-[27px] text-(--text-muted)">
            Meerko is an open-source outbound engine you use from Claude, ChatGPT, Grok, Claude Code, Cursor or Codex. It finds leads, finds and
            verifies emails, sends sequences from your own Gmail, Outlook or IMAP mailboxes and drafts replies you approve. Free to start with 200
            credits, Pro at $49/mo, or self-host it for free.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <ButtonLink href={site.pricingUrl} variant="primary" trailing={<ArrowRight aria-hidden />}>
              See pricing
            </ButtonLink>
            <ButtonLink href="/docs/claude" trailing={<ArrowRight aria-hidden />}>
              Add it to Claude
            </ButtonLink>
          </div>
          <ul className="flex flex-wrap gap-x-8 gap-y-1">
            {[a, b].map(
              (t) =>
                t.alternative && (
                  <li key={t.name}>
                    <ArrowLink href={t.alternative}>{alternatives.find((x) => `/alternatives/${x.slug}` === t.alternative)?.listTitle ?? `Meerko vs ${t.name}`}</ArrowLink>
                  </li>
                ),
            )}
          </ul>
        </div>
      </section>

      <Section>
        <SectionHead label="FAQ" title="Questions" />
        <Faq items={v.faq} />
      </Section>

      <Section>
        <SectionHead title="Other head-to-heads" />
        <CardGrid>
          {versusPages
            .filter((p) => p.slug !== v.slug)
            .map((p) => (
              <LinkCard key={p.slug} href={`/compare/${p.slug}`} title={p.title}>
                {p.summary}
              </LinkCard>
            ))}
          {v.guides?.map(guideBySlug).map((g) => (
            <LinkCard key={g.slug} href={`/guides/${g.slug}`} title={g.title}>
              {g.summary}
            </LinkCard>
          ))}
          <LinkCard href="/alternatives" title="All comparisons">
            Meerko next to Clay, Apollo, Instantly and more.
          </LinkCard>
        </CardGrid>
        <SourceList sources={sources} />
      </Section>
    </SitePage>
  );
}
