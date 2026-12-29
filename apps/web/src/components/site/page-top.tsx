import { Plus } from "lucide-react";
import { JsonLd } from "@/components/json-ld";
import { site } from "@/lib/site";
import { Ticks } from "../ui/marks";
import { LogoTile } from "./marketing";
import { narrowButtons, wrap } from "./type";

type Crumb = [label: string, path: string];

/**
 * "Home / Alternatives / Clay", plus its BreadcrumbList markup. The last item is the current page. `trail` is what's
 * shown when it differs from the markup (e.g. a docs page shows its group instead of its own title).
 */
export function Breadcrumbs({ items, trail }: { items: Crumb[]; trail?: [label: string, path?: string][] }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: new URL(path, site.url).toString() })),
  };
  const shown: [string, string?][] = trail ?? items.map(([l, p], i) => (i === items.length - 1 ? [l] : [l, p]));
  return (
    <nav aria-label="Breadcrumb" className="text-[13px] leading-5 text-(--text-muted)">
      <ol className="flex flex-wrap gap-x-2">
        {shown.map(([label, path], i) => (
          <li key={label} className="flex gap-2">
            {i > 0 && <span aria-hidden>/</span>}
            {path ? (
              <a href={path} className="underline-offset-4 hover:text-(--ink) hover:underline">
                {label}
              </a>
            ) : (
              <span className="text-(--ink)" aria-current={i === shown.length - 1 ? "page" : undefined}>
                {label}
              </span>
            )}
          </li>
        ))}
      </ol>
      <JsonLd data={data} />
    </nav>
  );
}

export interface PageTopProps {
  /** Breadcrumbs, or none (pricing, legal). */
  crumbs?: Crumb[];
  trail?: [label: string, path?: string][];
  /** The small label over the title. */
  label?: string;
  title: string;
  lead?: React.ReactNode;
  /** Between the breadcrumbs and the title, e.g. two logos. */
  above?: React.ReactNode;
  /** Under the lead, inside the corner marks: buttons, a search field. */
  children?: React.ReactNode;
  /** Under the corner marks, e.g. a line of small print. */
  below?: React.ReactNode;
  center?: boolean;
  /** A smaller title, for a narrow column. */
  small?: boolean;
}

/** Two logos side by side with a label, over a comparison's or an integration's title. No `src` is Meerko's own mark. */
export function LogoPair({ a, b, versus = false, label }: { a: { src?: string; alt?: string }; b: { src?: string; alt?: string }; versus?: boolean; label: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3.5 text-[14px] leading-5">
      <LogoTile size={44} {...a} />
      {versus ? <span className="text-(--text-muted)">vs</span> : <Plus aria-hidden className="size-3.5 text-(--text-muted)" strokeWidth={1.5} />}
      <LogoTile size={44} {...b} />
      <p className="font-medium text-(--accent-ink)">{label}</p>
    </div>
  );
}

const titleSize = {
  normal: "sm:text-[48px] sm:tracking-[-2.3px]",
  small: "sm:text-[44px] sm:tracking-[-2px] lg:text-[36px] lg:tracking-[-1.5px] xl:text-[44px] xl:tracking-[-2px]",
};

/** The top of a page: breadcrumbs, then the label, title and lead between corner marks. */
export function PageTop({ crumbs, trail, label, title, lead, above, children, below, center = false, small = false }: PageTopProps) {
  return (
    <header className={`flex w-full flex-col gap-5 ${center ? "mx-auto max-w-[822px] text-center" : ""}`}>
      {crumbs && <Breadcrumbs items={crumbs} trail={trail} />}
      {above}
      <div className={`relative flex flex-col p-5 ${center ? "items-center" : ""}`}>
        <Ticks />
        {label && <p className="mb-2.5 font-label text-[12px] leading-5 text-(--accent-ink)">{label}</p>}
        <h1 className={`font-head text-[32px] leading-[1.13] tracking-[-1.3px] text-balance text-(--ink) sm:leading-[1.15] ${titleSize[small ? "small" : "normal"]}`}>{title}</h1>
        {lead && <div className="mt-3.5 max-w-[780px] text-[17px] leading-[27px] text-(--text-muted)">{lead}</div>}
        {children && <div className={`mt-[30px] w-full ${narrowButtons}`}>{children}</div>}
      </div>
      {below}
    </header>
  );
}

/** PageTop at the top of a marketing page. `aside` sits to its right on wide screens (a chat, a window) and under it on small ones; the next section then opens with its divider. */
export function MarketingTop({ aside, ...top }: PageTopProps & { aside?: React.ReactNode }) {
  return (
    <section className={`${wrap} pt-24 lg:pt-[138px] ${aside ? "pb-14 lg:pb-[88px]" : ""}`}>
      {aside ? (
        <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:gap-14 xl:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
          <PageTop small {...top} />
          {aside}
        </div>
      ) : (
        <PageTop {...top} />
      )}
    </section>
  );
}
