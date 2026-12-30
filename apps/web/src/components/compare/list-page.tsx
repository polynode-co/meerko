import { ArrowRight, Upload } from "lucide-react";
import { CtaButton, CtaLink } from "@/components/analytics/cta-link";
import { JsonLd } from "@/components/json-ld";
import { ArrowLink, ClosingPanel, Faq, LogoTile, Section, SectionHead, SourceList, type Source } from "@/components/site/marketing";
import { SitePage } from "@/components/site/page";
import { MarketingTop } from "@/components/site/page-top";
import { Bullets } from "@/components/site/prose";
import { DataTable } from "@/components/site/table";
import { card, h3, link } from "@/components/site/type";
import { alternativeBySlug } from "@/lib/content";
import { site } from "@/lib/site";
import { LogoCard, OtherComparisons, PricingSection, SwitchSection, TopLinks, numbered, type VendorPricing } from "./parts";
import { LISTS_CHECKED_ON, type Fact, type ListedTool } from "./tools";

// /alternatives/<vendor> as a list of several tools, for someone who is choosing one. Meerko is one entry, with the
// same fields and its own limit, and the page says near the top that it's ours.

export interface ListEntry {
  tool: ListedTool;
  /** How it differs from the tool the reader is leaving. Only facts from the two entries' sources. */
  nextTo: string;
}

export interface ToolGroup {
  id: string;
  title: string;
  /** What puts a tool in this group. */
  rule: string;
  entries: ListEntry[];
}

export interface AlternativesList {
  /** URL slug under /alternatives. */
  slug: string;
  name: string;
  /** The answer, in the first sentences. */
  lead: string;
  /** In order: the page numbers the tools through the groups. */
  groups: ToolGroup[];
  /** Reasons to keep the tool the reader already has. */
  stayIf: Fact[];
  /** What was left out of the list, and why. */
  leftOut: Fact;
  pricing: VendorPricing;
  faq: [string, string][];
  guides?: string[];
  links?: [label: string, href: string][];
}

export function ListPage({ list }: { list: AlternativesList }) {
  const { slug, name } = list;
  const { logo } = alternativeBySlug(slug);
  const path = `/alternatives/${slug}`;
  const entries = list.groups.flatMap((g) => g.entries);
  const { sources, Ref } = numbered([
    ...entries.flatMap(({ tool: t }) => [t.pricing, ...[t.suits, t.doesNotSuit, t.costs, t.limit].flatMap((f) => f.sources)]),
    ...list.stayIf.flatMap((f) => f.sources),
    ...list.leftOut.sources,
    list.pricing.source,
  ]);
  const cite = (from: Source[]) => from.map((s) => <Ref key={s.url} s={s} />);
  const article = /^[aeiou]/i.test(name) ? "an" : "a";

  return (
    <SitePage>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: `${name} alternatives`,
          numberOfItems: entries.length,
          itemListOrder: "https://schema.org/ItemListOrderAscending",
          itemListElement: entries.map(({ tool }, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: tool.name.replace(" (ours)", ""),
            url: new URL(`${path}#${tool.id}`, site.url).toString(),
          })),
        }}
      />
      <MarketingTop
        crumbs={[["Home", "/"], ["Alternatives", "/alternatives"], [`${name} alternatives`, path]]}
        title={`${entries.length} ${name} alternatives, compared.`}
        lead={
          <>
            <p>{list.lead}</p>
            <p className="mt-3">
              <strong className="font-semibold text-(--ink)">We make Meerko, one of these {entries.length} tools.</strong> It follows the same rules as the others, and its limits are listed too.
            </p>
          </>
        }
      >
        <div className="flex flex-col gap-5">
          {list.links && <TopLinks links={list.links} />}
          <div className="flex flex-wrap gap-3">
            <CtaButton page={path} position="top" href={site.pricingUrl} variant="primary" trailing={<ArrowRight aria-hidden />}>
              Start free with Meerko
            </CtaButton>
            <CtaButton page={path} position="top_import" href="#switch" icon={<Upload aria-hidden />}>
              Import {article} {name} CSV
            </CtaButton>
          </div>
        </div>
      </MarketingTop>

      <Section rule={false} className="gap-4 pb-0!">
        <DataTable
          caption={`${name} alternatives: channels, price and main limit`}
          head={["Tool", "Channels", "Price a month, from", "One limit"]}
          widths={["20%", "28%", "26%", "26%"]}
          rows={entries.map(({ tool: t }, i) => [
            <a key={t.id} href={`#${t.id}`} className={link}>
              {i + 1}. {t.name}
            </a>,
            t.channels,
            <>
              {t.from}
              <Ref s={t.pricing} />
            </>,
            t.limitShort,
          ])}
        />
        <p className="text-[13px] leading-5 text-(--text-muted)">
          From each company&apos;s own pages, checked {LISTS_CHECKED_ON}. US dollars, billed monthly unless it says otherwise, before tax. Where two prices are shown, the first one covers the channels listed.
        </p>
        <p className={`${card} px-5 py-4 text-[15px] leading-6 text-(--text-muted)`}>
          <strong className="font-semibold text-(--ink)">Do you work in an AI assistant?</strong> You can find leads and send emails from{" "}
          <CtaLink page={path} position="ai_claude" href="/claude" className={link}>
            Claude
          </CtaLink>{" "}
          or{" "}
          <CtaLink page={path} position="ai_chatgpt" href="/chatgpt" className={link}>
            ChatGPT
          </CtaLink>{" "}
          with Meerko.
        </p>
      </Section>

      <Section id="order" rule={false} className="gap-4">
        <div className="grid gap-3.5 md:grid-cols-2 lg:gap-5">
          <div className={`${card} flex min-w-0 flex-col gap-3 p-[23px]`}>
            <h2 id="order-title" className={h3}>
              Why this order
            </h2>
            <div className="flex flex-col gap-3 text-[15px] leading-6 text-(--text-muted)">
              <p>The tools that do the most of what {name} does come first. Inside each group, the lowest price for those channels comes first.</p>
              <p>That puts Meerko last: it only sends email, and two email tools have a lower price. It can still be the right one if you work from an AI assistant or want open source.</p>
              <p>
                {list.leftOut.text}
                {cite(list.leftOut.sources)}
              </p>
            </div>
          </div>
          <LogoCard logo={logo} title={`When to stay with ${name}`}>
            <Bullets
              items={list.stayIf.map((f) => (
                <>
                  {f.text}
                  {cite(f.sources)}
                </>
              ))}
            />
          </LogoCard>
        </div>
      </Section>

      {list.groups.map((g, gi) => {
        const before = list.groups.slice(0, gi).reduce((n, x) => n + x.entries.length, 0);
        return (
          <Section key={g.id} id={g.id} rule={gi === 0} className={gi < list.groups.length - 1 ? "gap-6 pb-0!" : "gap-6"}>
            <SectionHead id={g.id} title={g.title}>
              {g.rule}
            </SectionHead>
            <ol start={before + 1} className="flex flex-col gap-3.5 lg:gap-5">
              {g.entries.map(({ tool: t, nextTo }, i) => (
                <li key={t.id} id={t.id} className={`${card} flex scroll-mt-6 flex-col gap-5 p-5 sm:p-[27px]`}>
                  <div className="flex items-center gap-3">
                    <LogoTile src={t.logo} size={40} />
                    <h3 className={h3}>
                      {before + i + 1}. {t.name}
                    </h3>
                  </div>
                  <dl className="grid gap-x-10 gap-y-5 md:grid-cols-2">
                    {(
                      [
                        ["Good for", t.suits],
                        ["Not for", t.doesNotSuit],
                        ["What it costs", t.costs],
                        ["One real limit", t.limit],
                      ] as const
                    ).map(([label, f]) => (
                      <div key={label} className="flex flex-col gap-1">
                        <dt className="text-[14px] leading-5 font-semibold text-(--ink)">{label}</dt>
                        <dd className="text-[15px] leading-6 text-(--text-muted)">
                          {f.text}
                          {cite(f.sources)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <p className="border-t border-(--line) pt-4 text-[15px] leading-6 text-(--text-muted)">
                    <strong className="font-semibold text-(--ink)">Next to {name}:</strong> {nextTo}
                  </p>
                  <div className="flex flex-wrap gap-x-6 gap-y-1">
                    <ArrowLink href={t.pricing.url}>{t.name.replace(" (ours)", "")} pricing</ArrowLink>
                    {t.more && <ArrowLink href={t.more[1]}>{t.more[0]}</ArrowLink>}
                  </div>
                </li>
              ))}
            </ol>
          </Section>
        );
      })}

      <PricingSection name={name} pricing={list.pricing}>
        <Ref s={list.pricing.source} />
      </PricingSection>

      <SwitchSection name={name} windowTitle="zsh: import" />

      <Section>
        <SectionHead label="FAQ" title="Questions" />
        <Faq items={list.faq} />
      </Section>

      <Section>
        <SectionHead title="Other comparisons" />
        <OtherComparisons slug={slug} guides={list.guides} />
        <SourceList sources={sources} title={`Sources, checked ${LISTS_CHECKED_ON}`} />
        <div className="pt-6 lg:pt-14">
          <ClosingPanel title="Try Meerko" body="Start free with 200 credits on Meerko Cloud, or host it yourself with your own provider keys.">
            <CtaButton page={path} position="end" href={site.pricingUrl} variant="primary" trailing={<ArrowRight aria-hidden />}>
              Start free
            </CtaButton>
            <CtaButton page={path} position="end_self_host" href="/docs/self-hosting" trailing={<ArrowRight aria-hidden />}>
              Self-host it
            </CtaButton>
          </ClosingPanel>
        </div>
      </Section>
    </SitePage>
  );
}
