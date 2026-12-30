import { BookOpen } from "lucide-react";
import { CodeBlock } from "@/components/site/code-block";
import { ArrowLink, CardGrid, LinkCard, LogoTile, PlanPrices, Section, SectionHead, SourceRef, Steps, type Source } from "@/components/site/marketing";
import { card, h3 } from "@/components/site/type";
import { alternatives, guideBySlug } from "@/lib/content";

// What /alternatives/<vendor> and /compare/<a>-vs-<b> share.

/** A vendor's plan list, from its own pricing page. */
export interface VendorPricing {
  plans: { name: string; price: string; detail: string }[];
  note: string;
  source: Source;
}

/** Numbers each distinct source once, in the order given, and returns the list with a component that cites them. */
export function numbered(cited: Source[]) {
  const sources: Source[] = [];
  for (const s of cited) if (!sources.some((x) => x.url === s.url)) sources.push(s);
  const Ref = ({ s }: { s: Source }) => <SourceRef n={sources.findIndex((x) => x.url === s.url) + 1} />;
  return { sources, Ref };
}

/** Pages to read next, under the title. */
export function TopLinks({ links }: { links: [label: string, href: string][] }) {
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-1">
      {links.map(([label, href]) => (
        <ArrowLink key={href} href={href}>
          {label}
        </ArrowLink>
      ))}
    </p>
  );
}

/** A card with a logo beside its heading. No `logo` is Meerko's own mark. */
export function LogoCard({ logo, title, children }: { logo?: string; title: string; children: React.ReactNode }) {
  return (
    <div className={`${card} flex min-w-0 flex-col gap-[18px] p-[23px]`}>
      <div className="flex items-center gap-3">
        <LogoTile src={logo} size={36} />
        <h2 className={h3}>{title}</h2>
      </div>
      <div className="text-[15px] leading-6 text-(--text-muted)">{children}</div>
    </div>
  );
}

/** "How much does X cost?": the vendor's plans, its billing note and the source. */
export function PricingSection({ name, pricing, children }: { name: string; pricing: VendorPricing; children: React.ReactNode }) {
  return (
    <Section>
      <SectionHead
        label={`${name} pricing`}
        title={
          <>
            How much does {name} cost?
            {children}
          </>
        }
      />
      <PlanPrices plans={pricing.plans} />
      <p className="max-w-[860px] text-[14px] leading-[22px] text-(--text-muted)">{pricing.note}</p>
    </Section>
  );
}

/** Moving from the other tool to Meerko: the steps and the CLI's commands. */
export function SwitchSection({ name, windowTitle = "zsh — import" }: { name: string; windowTitle?: string }) {
  return (
    <Section id="switch">
      <SectionHead id="switch" label="Switch in an afternoon" title={`Bring your ${name} tables with you.`} />
      <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,600px)] lg:gap-12">
        <Steps items={[`Export your ${name} table as CSV.`, "Import it: unknown columns become Meerko columns.", "Ask your agent to enrich, write a sequence and start it."]} />
        {/* The CLI's real commands and output format (packages/cli). */}
        <CodeBlock
          title={windowTitle}
          lines={[
            { text: `$ meerko tables create "Fintech CTOs"` },
            { text: `Created table "Fintech CTOs" (8f2c…)`, tone: "muted" },
            { text: `$ meerko tables import 8f2c… ${name.toLowerCase()}-export.csv` },
            { text: "Imported 1240 rows. New columns: linkedin, title, funding", tone: "muted" },
            { text: "› enrich them and draft a 3-step sequence", tone: "accent" },
          ]}
        />
      </div>
    </Section>
  );
}

const guideIcon = (
  <LogoTile size={40}>
    <BookOpen aria-hidden className="size-[18px]" strokeWidth={1.75} />
  </LogoTile>
);

/** Cards for every other /alternatives page, then guides about this vendor. */
export function OtherComparisons({ slug, guides }: { slug: string; guides?: string[] }) {
  return (
    <CardGrid>
      {alternatives
        .filter((a) => a.slug !== slug)
        .map((a) => (
          <LinkCard key={a.slug} href={`/alternatives/${a.slug}`} icon={<LogoTile src={a.logo} size={40} />} title={a.listTitle ?? `Meerko vs ${a.name}`}>
            {a.summary}
          </LinkCard>
        ))}
      {guides?.map(guideBySlug).map((g) => (
        <LinkCard key={g.slug} href={`/guides/${g.slug}`} icon={guideIcon} title={g.title}>
          {g.summary}
        </LinkCard>
      ))}
      <LinkCard href="/guides" icon={guideIcon} title="Outbound guides">
        Cold email, follow-ups, deliverability and Gmail limits.
      </LinkCard>
    </CardGrid>
  );
}
