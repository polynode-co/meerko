import { ArrowRight, ArrowUpRight, Check, ExternalLink, type LucideIcon } from "lucide-react";
import Image from "next/image";
import { JsonLd, faqJsonLd } from "@/components/json-ld";
import { Dot, Rule } from "../ui/marks";
import { LogoMark } from "../ui/brand";
import { card, cardLink, display, h3, label as labelClass, narrowButtons, wrap } from "./type";

// What the marketing pages are built from: pricing, AI clients, alternatives, compare, integrations and the hubs.

/** The hairline between two sections, with a plus in the middle. */
export function Divider() {
  return (
    <div className="[&>div]:bg-(--line)">
      <Rule />
    </div>
  );
}

/** One section of a page. It opens with the divider unless `rule` is false. A `className` brings its own gap. */
export function Section({ id, rule = true, className = "gap-8", children }: { id?: string; rule?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className={`${wrap} scroll-mt-4`}>
      {rule && <Divider />}
      <div className={`flex flex-col pb-16 lg:pb-24 ${rule ? "pt-[78px] lg:pt-[108px]" : "pt-14 lg:pt-[88px]"} ${className}`}>{children}</div>
    </section>
  );
}

/** A section's small label, heading and one line of text. Pass the section's `id` so the heading names it. `as="p"` keeps the title out of the page's outline. */
export function SectionHead({ id, label, title, as: Tag = "h2", children }: { id?: string; label?: string; title: React.ReactNode; as?: "h2" | "p"; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      {label && <p className={`${labelClass} text-(--accent-ink)`}>{label}</p>}
      <div className="flex items-start gap-3 [&>span]:mt-[10px] sm:[&>span]:mt-[14px]">
        <Dot />
        <Tag id={id ? `${id}-title` : undefined} className={`${display} text-[26px] leading-[31px] tracking-[-1px] text-(--ink) sm:text-[32px] sm:leading-10 sm:tracking-[-1.4px]`}>
          {title}
        </Tag>
      </div>
      {children && <div className="mt-1.5 max-w-[760px] text-[17px] leading-[27px] text-(--text-muted)">{children}</div>}
    </div>
  );
}

const gridColumns = { 2: "md:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" };

export function CardGrid({ columns = 3, children }: { columns?: 2 | 3 | 4; children: React.ReactNode }) {
  return <ul className={`grid gap-3.5 lg:gap-5 ${gridColumns[columns]}`}>{children}</ul>;
}

/** A card in a CardGrid. With `href` the whole card is the link and `cta` is its last line; `strong` gives it the yellow border and a black `cta`. */
export function Card({
  title,
  lead,
  href,
  cta,
  strong = false,
  children,
}: {
  title?: string;
  /** Over the title: a NumberTile, a LogoTile, an icon. */
  lead?: React.ReactNode;
  href?: string;
  cta?: React.ReactNode;
  strong?: boolean;
  children?: React.ReactNode;
}) {
  const inside = (
    <>
      {lead}
      {title && <h3 className={h3}>{title}</h3>}
      {children && <div className="text-[15px] leading-6 text-(--text-muted)">{children}</div>}
      {cta && (
        <span
          className={`inline-flex w-fit items-center gap-2 text-[14px] font-medium ${strong ? "mt-2 min-h-10 rounded-[10px] bg-[#141414] px-4 leading-5 text-white" : "mt-auto leading-6 text-(--ink)"}`}
        >
          {cta}
          {href && <ArrowRight aria-hidden className="size-4 transition group-hover:translate-x-0.5 motion-reduce:transition-none" strokeWidth={1.75} />}
        </span>
      )}
    </>
  );
  const box = `flex h-full min-w-0 flex-col gap-2 ${lead ? "p-[19px]" : "p-[23px]"} ${strong ? "border-(--accent-line)!" : ""}`;
  return <li className="min-w-0">{href ? <a href={href} className={`group ${cardLink} ${box}`}>{inside}</a> : <div className={`${card} ${box}`}>{inside}</div>}</li>;
}

/** A small card that links to another page: a logo or icon, its name and one line. */
export function LinkCard({ href, icon, title, children }: { href: string; icon?: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <li className="min-w-0">
      <a href={href} className={`${cardLink} flex h-full gap-3.5 p-[17px]`}>
        {icon}
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[15px] leading-5 font-semibold text-(--ink)">{title}</span>
          <span className="text-[14px] leading-[21px] text-(--text-muted)">{children}</span>
        </span>
      </a>
    </li>
  );
}

/** A yellow tile with a step's number. */
export function NumberTile({ n }: { n: number }) {
  return (
    <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-[6px] bg-(--accent) text-[15px] font-semibold text-(--ink)">
      {n}
    </span>
  );
}

/** A white tile with a logo (`src`), or an icon as its child. No `src` and no child: Meerko's own mark. */
export function LogoTile({ src, size = 36, alt = "", children }: { src?: string; size?: 36 | 40 | 44; alt?: string; children?: React.ReactNode }) {
  const inner = Math.round(size * 0.56);
  return (
    <span className="grid shrink-0 place-items-center rounded-[10px] border border-(--line) bg-white text-(--ink)" style={{ width: size, height: size }}>
      {children ?? (src ? <Image src={src} alt={alt} width={inner} height={inner} className="object-contain" style={{ width: inner, height: inner }} /> : <LogoMark size={inner + 6} />)}
    </span>
  );
}

/** Check-marked points. Another `icon` (a cross) is grey. */
export function CheckList({ items, icon: Icon = Check, className = "" }: { items: React.ReactNode[]; icon?: LucideIcon; className?: string }) {
  return (
    <ul className={`flex flex-col gap-3 ${className}`}>
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 text-[15px] leading-6">
          <Icon aria-hidden className={`mt-1 size-4 shrink-0 ${Icon === Check ? "text-(--accent-line)" : "text-(--text-muted)"}`} strokeWidth={1.75} />
          <div className="min-w-0">{item}</div>
        </li>
      ))}
    </ul>
  );
}

/** Numbered steps in a column. */
export function Steps({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="flex flex-col gap-4">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-3.5 text-[17px] leading-7">
          <NumberTile n={i + 1} />
          <div className="min-w-0 pt-0.5">{item}</div>
        </li>
      ))}
    </ol>
  );
}

/** A vendor's plans: name, price and what's in it. */
export function PlanPrices({ plans }: { plans: { name: string; price: string; detail: string }[] }) {
  return (
    <ul className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
      {plans.map((p) => (
        <li key={p.name} className={`${card} flex flex-col gap-1.5 p-[22px]`}>
          <p className="text-[15px] leading-6 font-semibold text-(--ink)">{p.name}</p>
          <p className={`${display} text-[26px] leading-9 tracking-[-1px] text-(--ink) sm:text-[32px] sm:leading-10 sm:tracking-[-1.4px]`}>{p.price}</p>
          <p className="text-[14px] leading-[22px] text-(--text-muted)">{p.detail}</p>
        </li>
      ))}
    </ul>
  );
}

/** A line of text that links somewhere, with an arrow. An outside address opens in a new tab, and `newTab` makes any link do so. */
export function ArrowLink({ href, newTab = false, children, className = "" }: { href: string; newTab?: boolean; children: React.ReactNode; className?: string }) {
  const out = href.startsWith("http");
  const Icon = out ? ArrowUpRight : ArrowRight;
  return (
    <a
      href={href}
      {...(out || newTab ? { target: "_blank", rel: "noopener" } : {})}
      className={`group inline-flex w-fit items-center gap-1.5 text-[14px] leading-6 font-medium text-(--ink) underline-offset-4 hover:underline ${className}`}
    >
      {children}
      <Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={1.75} />
    </a>
  );
}

/** `backticks` mark a command. */
export function withCode(text: string) {
  return text.split("`").map((part, i) =>
    i % 2 ? (
      <code key={i} className="font-mono text-[0.92em] text-(--ink)">
        {part}
      </code>
    ) : (
      part
    ),
  );
}

/** Questions and answers with a rule over each, plus the FAQPage markup (`markup={false}` when the page adds its own). */
export function Faq({ items, columns = 2, markup = true }: { items: [string, string][]; columns?: 1 | 2; markup?: boolean }) {
  return (
    <>
      <dl className={`grid gap-x-12 gap-y-6 ${columns === 2 ? "md:grid-cols-2 md:gap-y-12" : ""}`}>
        {items.map(([q, a]) => (
          <div key={q} className="flex flex-col gap-2.5 border-t-2 border-(--line) pt-5">
            <dt className="text-[17px] leading-6 font-semibold text-(--ink)">{q}</dt>
            <dd className="text-[15px] leading-6 text-(--text-muted)">{withCode(a)}</dd>
          </div>
        ))}
      </dl>
      {markup && <JsonLd data={faqJsonLd(items)} />}
    </>
  );
}

/** The panel that closes a page or an article: `children` are its buttons. `mark` puts the meerkat beside the title. */
export function ClosingPanel({
  label,
  title,
  body,
  mark = false,
  stacked = false,
  titleAs: Title = "h2",
  children,
}: {
  label?: string;
  title: string;
  /** "p" keeps the title out of the page's headings. */
  titleAs?: "h2" | "p";
  body: React.ReactNode;
  mark?: boolean;
  /** Buttons under the text at every width, instead of beside it on wide screens. */
  stacked?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`${card} flex flex-col gap-6 rounded-[16px]! border-(--accent-line)! p-6 sm:p-10 ${stacked ? "" : "lg:flex-row lg:items-center lg:justify-between"}`}>
      <div className="flex max-w-[820px] flex-col gap-3">
        {label && <p className={`${labelClass} text-(--accent-ink)`}>{label}</p>}
        <div className="flex items-center gap-3.5">
          {mark && <LogoMark size={40} />}
          <Title className={`${display} text-[26px] leading-[31px] tracking-[-1px] text-(--ink)`}>{title}</Title>
        </div>
        <div className="text-[15px] leading-6 text-(--text-muted)">{body}</div>
      </div>
      <div className={`flex shrink-0 flex-wrap items-center gap-3 max-sm:flex-col max-sm:items-stretch ${narrowButtons}`}>{children}</div>
    </div>
  );
}

export interface Source {
  label: string;
  url: string;
}

/** "[2]", linking to that source at the foot of the page. */
export function SourceRef({ n }: { n: number }) {
  return (
    <sup>
      <a href={`#source-${n}`} aria-label={`Source ${n}`} className="ml-0.5 font-mono text-[12px] text-(--accent-ink) hover:underline">
        [{n}]
      </a>
    </sup>
  );
}

/** A citation numbered by the page's source list: `const Cite = citer(sources)`, then <Cite s={…} />. */
export function citer(sources: Source[]) {
  return function Cite({ s }: { s: Source }) {
    const n = sources.findIndex((x) => x.url === s.url) + 1;
    if (n === 0) throw new Error(`Cited a source missing from the page's list: ${s.url}`);
    return <SourceRef n={n} />;
  };
}

/** The numbered sources at the foot of a page. */
export function SourceList({ sources, title = "Sources" }: { sources: Source[]; title?: string }) {
  if (!sources.length) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className={`${labelClass} text-(--text-muted)`}>{title}</h2>
      <ol className="flex flex-col text-[15px] leading-6">
        {sources.map((s, i) => (
          <li key={s.url} id={`source-${i + 1}`} className="scroll-mt-8">
            <a href={s.url} target="_blank" rel="noopener" className="flex items-start justify-between gap-4 py-[5px] text-(--ink) underline-offset-4 hover:underline">
              <span className="min-w-0">
                [{i + 1}] {s.label}
              </span>
              <ExternalLink aria-hidden className="mt-1 size-3.5 shrink-0 text-(--text-muted)" />
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
