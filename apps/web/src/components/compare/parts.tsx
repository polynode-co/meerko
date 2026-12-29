import { ArrowLink, LogoTile, PlanPrices, Section, SectionHead, SourceRef, type Source } from "@/components/site/marketing";
import { card, h3 } from "@/components/site/type";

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
