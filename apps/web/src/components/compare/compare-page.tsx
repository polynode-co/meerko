import { ArrowRight, BookOpen, Upload } from "lucide-react";
import { CodeBlock } from "@/components/site/code-block";
import { CardGrid, CheckList, ClosingPanel, Faq, LinkCard, LogoTile, Section, SectionHead, SourceList, Steps, type Source } from "@/components/site/marketing";
import { SitePage } from "@/components/site/page";
import { LogoPair, MarketingTop } from "@/components/site/page-top";
import { Bullets } from "@/components/site/prose";
import { DataTable } from "@/components/site/table";
import { ButtonLink } from "@/components/ui/button";
import { alternativeBySlug, alternatives, guideBySlug } from "@/lib/content";
import { CHECKED_ON } from "@/lib/sources";
import { site } from "@/lib/site";
import { LogoCard, PricingSection, TopLinks, numbered, type VendorPricing } from "./parts";

// /alternatives/<vendor>: Meerko next to one other tool.

/** A row compares facts only where both sides are sourced. `source` backs the competitor's cell. */
export interface CompareRow {
  label: string;
  meerko: string;
  them: string;
  source: Source;
}

export interface Comparison {
  /** URL slug under /alternatives. */
  slug: string;
  name: string;
  pitch: string;
  rows: CompareRow[];
  /** Where the competitor is stronger, each point sourced. */
  theyWin: { text: string; source: Source }[];
  /** The competitor's own plan list, for "how much does X cost" searches. */
  pricing?: VendorPricing;
  /** Questions people search, answered from the sources above. */
  faq?: [string, string][];
  /** Guide slugs (lib/content) about this competitor, linked next to the other comparisons. */
  guides?: string[];
  /** Pages to read next, shown under the pitch: where Meerko runs, the docs, sign-up. */
  links?: [label: string, href: string][];
  /** When this competitor's facts were checked, if not on the shared CHECKED_ON date. */
  checkedOn?: string;
  /** How the competitor's prices are billed, if not monthly (shown under the table). */
  billing?: string;
}

// Facts about Meerko, each with the page that shows it.
const onlyMeerko = [
  { title: "Open source (AGPL-3.0)", body: "The code that runs Meerko Cloud is the code you can run yourself.", href: "/docs/self-hosting" },
  { title: "Self-host for $0", body: "Run it on your own infra with your own provider keys.", href: "/docs/self-hosting" },
  { title: "Your Postgres", body: "Self-hosted, every lead, email and reply stays in your database.", href: "/docs/self-hosting#what-runs" },
];

const guideIcon = (
  <LogoTile size={40}>
    <BookOpen aria-hidden className="size-[18px]" strokeWidth={1.75} />
  </LogoTile>
);

export function ComparePage({ c }: { c: Comparison }) {
  const { logo } = alternativeBySlug(c.slug);
  const { sources, Ref } = numbered([...c.rows.map((r) => r.source), ...c.theyWin.map((w) => w.source), ...(c.pricing ? [c.pricing.source] : [])]);

  return (
    <SitePage>
      <MarketingTop
        crumbs={[["Home", "/"], ["Alternatives", "/alternatives"], [`${c.name} alternative`, `/alternatives/${c.slug}`]]}
        above={<LogoPair versus a={{}} b={{ src: logo, alt: `${c.name} logo` }} label={`Meerko vs ${c.name}`} />}
        title={`The open-source ${c.name} alternative.`}
        lead={c.pitch}
      >
        <div className="flex flex-col gap-5">
          {c.links && <TopLinks links={c.links} />}
          <div className="flex flex-wrap gap-3">
            <ButtonLink href={site.pricingUrl} variant="primary" trailing={<ArrowRight aria-hidden />}>
              Start free
            </ButtonLink>
            <ButtonLink href="#switch" icon={<Upload aria-hidden />}>
              Import {/^[aeiou]/i.test(c.name) ? "an" : "a"} {c.name} CSV
            </ButtonLink>
          </div>
        </div>
      </MarketingTop>

      <Section rule={false} className="gap-4 pb-0!">
        <DataTable
          head={["Feature", "Meerko", c.name]}
          widths={["26%", "37%", "37%"]}
          highlight={1}
          rows={c.rows.map((r) => [
            r.label,
            r.meerko,
            <>
              {r.them}
              <Ref s={r.source} />
            </>,
          ])}
        />
        <p className="text-[13px] leading-5 text-(--text-muted)">
          {c.name} facts from {c.name}&apos;s own pages, checked {c.checkedOn ?? CHECKED_ON}. {c.billing ?? "Prices are per month on monthly billing."}
        </p>
      </Section>

      <Section rule={false} className="gap-4">
        <div className="grid gap-3.5 md:grid-cols-2 lg:gap-5">
          <LogoCard logo={logo} title={`Where ${c.name} is stronger`}>
            <Bullets
              items={c.theyWin.map((w) => (
                <>
                  {w.text}
                  <Ref s={w.source} />
                </>
              ))}
            />
          </LogoCard>
          <LogoCard title="Only with Meerko">
            <CheckList
              items={onlyMeerko.map((m) => (
                <>
                  <a href={m.href} target="_blank" rel="noopener" className="font-semibold text-(--ink) underline-offset-4 hover:underline">
                    {m.title}
                  </a>
                  <span className="sr-only">. </span>
                  <span className="block">{m.body}</span>
                </>
              ))}
            />
          </LogoCard>
        </div>
      </Section>

      {c.pricing && (
        <PricingSection name={c.name} pricing={c.pricing}>
          <Ref s={c.pricing.source} />
        </PricingSection>
      )}

      <Section id="switch">
        <SectionHead id="switch" label="Switch in an afternoon" title={`Bring your ${c.name} tables with you.`} />
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,600px)] lg:gap-12">
          <Steps items={[`Export your ${c.name} table as CSV.`, "Import it: unknown columns become Meerko columns.", "Ask your agent to enrich, write a sequence and start it."]} />
          {/* The CLI's real commands and output format (packages/cli). */}
          <CodeBlock
            title="zsh — import"
            lines={[
              { text: `$ meerko tables create "Fintech CTOs"` },
              { text: `Created table "Fintech CTOs" (8f2c…)`, tone: "muted" },
              { text: `$ meerko tables import 8f2c… ${c.name.toLowerCase()}-export.csv` },
              { text: "Imported 1240 rows. New columns: linkedin, title, funding", tone: "muted" },
              { text: "› enrich them and draft a 3-step sequence", tone: "accent" },
            ]}
          />
        </div>
      </Section>

      {c.faq && (
        <Section>
          <SectionHead label="FAQ" title="Questions" />
          <Faq items={c.faq} />
        </Section>
      )}

      <Section>
        <SectionHead title="Other comparisons" />
        <CardGrid>
          {alternatives
            .filter((a) => a.slug !== c.slug)
            .map((a) => (
              <LinkCard key={a.slug} href={`/alternatives/${a.slug}`} icon={<LogoTile src={a.logo} size={40} />} title={`Meerko vs ${a.name}`}>
                {a.summary}
              </LinkCard>
            ))}
          {c.guides?.map(guideBySlug).map((g) => (
            <LinkCard key={g.slug} href={`/guides/${g.slug}`} icon={guideIcon} title={g.title}>
              {g.summary}
            </LinkCard>
          ))}
          <LinkCard href="/guides" icon={guideIcon} title="Outbound guides">
            Cold email, follow-ups, deliverability and Gmail limits.
          </LinkCard>
        </CardGrid>
        <SourceList sources={sources} />
        <div className="pt-6 lg:pt-14">
          <ClosingPanel
            title="Try the open-source alternative"
            body="Self-host it for free with your own provider keys, or use Meerko Cloud, which starts free with 200 credits."
          >
            <ButtonLink href={site.pricingUrl} trailing={<ArrowRight aria-hidden />}>
              Start free
            </ButtonLink>
            <ButtonLink href="/docs/self-hosting" trailing={<ArrowRight aria-hidden />}>
              Self-host it
            </ButtonLink>
          </ClosingPanel>
        </div>
      </Section>
    </SitePage>
  );
}
