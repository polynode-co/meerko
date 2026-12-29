import { ArrowRight } from "lucide-react";
import Image from "next/image";
import { JsonLd, faqJsonLd } from "@/components/json-ld";
import { ExampleWindow } from "@/components/site/example-window";
import { ArrowLink, ClosingPanel, LinkCard, NumberTile, Section, SectionHead, SourceList, citer, type Source } from "@/components/site/marketing";
import { SitePage } from "@/components/site/page";
import { LogoPair, MarketingTop } from "@/components/site/page-top";
import { H2 } from "@/components/site/prose";
import { DataTable } from "@/components/site/table";
import { card, h3, wrap } from "@/components/site/type";
import { ButtonLink } from "@/components/ui/button";
import { integrationBySlug, integrations } from "@/lib/integrations";
import { site } from "@/lib/site";
import { IntegrationTile } from "./integration-tile";

// An integration's marketing page: the title beside a sent folder, the setup, then an article.

/** A row of "how it compares" facts. `source` cites the other product's cell; Meerko's cells describe Meerko's own code. */
export interface CompareRow {
  label: string;
  meerko: string;
  them: string;
  source: Source;
}

export interface IntegrationShellProps {
  slug: string;
  h1: string;
  lead: React.ReactNode;
  /** The setup in a few steps, shown near the top. */
  steps: [title: string, text: React.ReactNode][];
  compare?: { them: string; rows: CompareRow[] };
  faq: [string, string][];
  sources: Source[];
  description: string;
  children: React.ReactNode;
}

// An illustration of a sent folder.
const sentFolder: Record<string, string> = { gmail: "Gmail — Sent", outlook: "Outlook — Sent Items" };
const sample = [
  ["Lucía M.", "Intro: ledger reconciliation for Series A teams", "Day 0"],
  ["Pau R.", "Intro: ledger reconciliation for Series A teams", "Day 0"],
  ["Marta G.", "Re: Intro: ledger reconciliation for Series A teams", "Day 3"],
  ["Ana L.", "Intro: ledger reconciliation for Series A teams", "Day 0"],
];

function SentWindow({ title, logo }: { title: string; logo?: string }) {
  return (
    <ExampleWindow title={title} icon={logo && <Image src={logo} alt="" width={18} height={18} className="size-[18px] object-contain" />}>
      <ul>
        {sample.map(([who, subject, when], k) => (
          <li key={who} className={`flex items-center gap-4 px-[17px] py-3 text-[14px] leading-5 text-(--ink) ${k ? "border-t border-(--line)" : ""}`}>
            <span className="w-16 shrink-0 font-semibold">{who}</span>
            <span className="min-w-0 flex-1">{subject}</span>
            <span className="shrink-0 font-label text-[12px] text-(--text-muted)">{when}</span>
          </li>
        ))}
      </ul>
    </ExampleWindow>
  );
}

export function IntegrationShell({ slug, h1, lead, steps, compare, faq, sources, description, children }: IntegrationShellProps) {
  const i = integrationBySlug(slug);
  const related = integrations.filter((x) => x.group === i.group && x.slug !== slug);
  const Cite = citer(sources);
  const software = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: `Meerko for ${i.name}`,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@type": "Organization", name: "Meerko", url: site.url },
  };
  return (
    <SitePage>
      <MarketingTop
        crumbs={[["Home", "/"], ["Integrations", "/integrations"], [i.name, `/integrations/${slug}`]]}
        above={<LogoPair a={{ src: i.logo }} b={{}} label={`${i.group} · ${i.setup}`} />}
        title={h1}
        lead={lead}
        aside={sentFolder[slug] && <SentWindow title={sentFolder[slug]} logo={i.logo} />}
      >
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={site.signupUrl} variant="primary" trailing={<ArrowRight aria-hidden />}>
            Start free
          </ButtonLink>
          <ButtonLink href="/docs/mailboxes" trailing={<ArrowRight aria-hidden />}>
            Read the setup docs
          </ButtonLink>
        </div>
      </MarketingTop>

      <Section>
        <SectionHead title="Set it up" />
        <ol className="grid gap-3.5 md:grid-cols-3 lg:gap-4">
          {steps.map(([title, text], k) => (
            <li key={title} className={`${card} flex min-w-0 flex-col gap-2.5 p-[21px]`}>
              <NumberTile n={k + 1} />
              <p className={h3}>{title}</p>
              <p className="text-[15px] leading-6 [overflow-wrap:anywhere] text-(--text-muted)">{text}</p>
            </li>
          ))}
        </ol>
      </Section>

      <article className={`${wrap} pb-16 lg:pb-24`}>
        <div className="mx-auto flex max-w-[760px] flex-col gap-5 text-[17px] leading-7 text-(--text)">
          {children}

          {compare && (
            <>
              <H2 id="compare">Meerko next to {compare.them}</H2>
              <DataTable
                head={["Feature", "Meerko", compare.them]}
                widths={["26%", "37%", "37%"]}
                highlight={1}
                rows={compare.rows.map((r) => [
                  r.label,
                  r.meerko,
                  <>
                    {r.them}
                    <Cite s={r.source} />
                  </>,
                ])}
              />
            </>
          )}

          <H2 id="faq">FAQ</H2>
          {faq.map(([q, a]) => (
            <div key={q} className="flex flex-col gap-2.5 border-t-2 border-(--line) pt-5 pb-1">
              <h3 className="text-[17px] leading-6 font-semibold text-(--ink)">{q}</h3>
              <p className="text-[15px] leading-6 text-(--text-muted)">{a}</p>
            </div>
          ))}

          <section className="flex flex-col gap-4 pt-6">
            <h2 className={h3}>More {i.group.toLowerCase()}</h2>
            <ul className="grid gap-3.5 sm:grid-cols-2">
              {related.map((r) => (
                <LinkCard key={r.slug} href={r.href} icon={<IntegrationTile i={r} />} title={r.name}>
                  {r.summary}
                </LinkCard>
              ))}
            </ul>
            <ArrowLink href="/integrations">All integrations</ArrowLink>
          </section>

          <SourceList sources={sources} />
        </div>
      </article>

      <div className={`${wrap} pb-16 lg:pb-24`}>
        <ClosingPanel
          title="Run it from your coding agent"
          body="Meerko finds the leads, sends the sequence from your own Gmail or Outlook and stops it when someone replies. Self-host it for free or start on Meerko Cloud with 200 free credits."
        >
          <ButtonLink href={site.signupUrl} trailing={<ArrowRight aria-hidden />}>
            Get started free
          </ButtonLink>
        </ClosingPanel>
      </div>
      <JsonLd data={software} />
      <JsonLd data={faqJsonLd(faq)} />
    </SitePage>
  );
}
