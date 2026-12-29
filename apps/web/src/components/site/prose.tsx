import { type LucideIcon, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { ListingLink } from "@/components/analytics/listing-link";
import type { ListedClient, ListingLocation } from "@/lib/official-listings";
import { Sample } from "./code-block";
import { NumberTile } from "./marketing";
import { DataTable } from "./table";
import { card, display, h3 as cardTitle, label as labelClass, link } from "./type";

// What articles are written with: docs, guides and legal pages.

/** A section heading that "On this page" links to. */
export function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className={`${display} scroll-mt-8 pt-6 text-[26px] leading-8 tracking-[-1px] text-(--ink)`}>
      {children}
    </h2>
  );
}

export function H3({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <h3 id={id} className="scroll-mt-8 pt-1 text-[17px] leading-6 font-semibold text-(--ink)">
      {children}
    </h3>
  );
}

/** Inline code. */
export function C({ children }: { children: React.ReactNode }) {
  return <code className="rounded-[4px] bg-(--surface-2) px-1 py-0.5 font-mono text-[0.88em] break-words text-(--ink)">{children}</code>;
}

/** A link in the text. An outside address opens in a new tab. */
export function L({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} className={link} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener" } : {})}>
      {children}
    </a>
  );
}

/** A link to Meerko's listing in an AI client's directory (lib/official-listings.ts): a new tab, and the click is counted. */
export function ListingL({ client, location = "docs", children }: { client: ListedClient; location?: ListingLocation; children: React.ReactNode }) {
  return (
    <ListingLink client={client} location={location} className={link}>
      {children}
    </ListingLink>
  );
}

/** An MCP tool name, linking to its reference entry. */
export function Tool({ name }: { name: string }) {
  return (
    <a href={`/docs/mcp-tools#${name}`} className="font-mono text-[0.88em] text-(--accent-ink) underline-offset-4 hover:underline">
      {name}
    </a>
  );
}

/** A note with an icon. */
export function Callout({ icon: Icon = ShieldCheck, children }: { icon?: LucideIcon; children: React.ReactNode }) {
  return (
    <div className={`${card} flex gap-3 rounded-[10px]! px-4 py-3.5 text-[15px] leading-6 text-(--ink)`}>
      <Icon aria-hidden className="mt-1 size-4 shrink-0 text-(--accent-ink)" />
      <div className="min-w-0 [&>*+p]:mt-2">{children}</div>
    </div>
  );
}

/** A two-column table with mono names on the left. */
export function Fields({ head, rows }: { head: [string, string]; rows: [key: React.ReactNode, value: React.ReactNode][] }) {
  return <DataTable mono head={head} rows={rows} widths={["30%", "70%"]} />;
}

/** Key facts side by side (e.g. defaults). */
export function Facts({ items }: { items: [label: string, value: string, note: React.ReactNode][] }) {
  return (
    <div className={`grid gap-3 ${items.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
      {items.map(([label, value, note]) => (
        <div key={label} className={`${card} flex flex-col gap-1 px-[17px] py-4`}>
          <p className={`${labelClass} text-(--text-muted)`}>{label}</p>
          <p className={cardTitle}>{value}</p>
          <div className="text-[14px] leading-[22px] text-(--text-muted)">{note}</div>
        </div>
      ))}
    </div>
  );
}

/** A numbered how-to step: its number in a yellow tile, a rule above. */
export function Step({ n, id, title, children }: { n: number; id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-2 flex scroll-mt-8 flex-col gap-4 border-t border-(--line) pt-6 sm:flex-row">
      <NumberTile n={n} />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h2 className={`${display} text-[22px] leading-8 tracking-[-0.7px] text-(--ink)`}>
          <span className="sr-only">Step {n}: </span>
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}

/** A bulleted list with yellow squares. */
export function Bullets({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 leading-[27px]">
          <span aria-hidden className="mt-2.5 size-1.5 shrink-0 bg-(--accent-line)" />
          <div className="min-w-0">{item}</div>
        </li>
      ))}
    </ul>
  );
}

/** Two to four cards side by side, each with an optional icon. */
export function Cards({ items }: { items: [icon: LucideIcon | null, title: string, body: React.ReactNode][] }) {
  return (
    <div className={`grid gap-3 ${items.length === 4 ? "grid-cols-2 sm:grid-cols-4" : items.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
      {items.map(([Icon, title, body]) => (
        <div key={title} className={`${card} flex flex-col gap-1.5 px-[17px] py-4`}>
          {Icon && <Icon aria-hidden className="mb-1 size-4 text-(--accent-ink)" />}
          <p className="text-[15px] leading-6 font-semibold text-(--ink)">{title}</p>
          <div className="text-[15px] leading-6 text-(--text-muted)">{body}</div>
        </div>
      ))}
    </div>
  );
}

/** A row of steps (e.g. a follow-up cadence); `highlight` marks one. */
export function Timeline({ steps, highlight }: { steps: [label: string, text: string][]; highlight?: number }) {
  return (
    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {steps.map(([label, text], i) => (
        <li key={label} className={`${card} flex flex-col gap-1 px-[11px] py-3 ${i === highlight ? "border-(--accent-line)!" : ""}`}>
          <span className={`${labelClass} ${i === highlight ? "text-(--accent-ink)" : "text-(--text-muted)"}`}>{label}</span>
          <span className="text-[15px] leading-6 font-semibold text-(--ink)">{text}</span>
        </li>
      ))}
    </ol>
  );
}

/** "Ask your agent": an example prompt. */
export function AskAgent({ children }: { children: string }) {
  return <Sample title="In Claude Code" copy={false}>{`› ${children}`}</Sample>;
}

/** A picture in an article, with an optional caption. Give the file's real size. */
export function Picture({ src, alt, width, height, caption }: { src: string; alt: string; width: number; height: number; caption?: React.ReactNode }) {
  return (
    <figure className="flex flex-col gap-2.5">
      <Image src={src} alt={alt} width={width} height={height} sizes="(min-width: 1024px) 760px, 100vw" className="h-auto w-full rounded-[12px] border border-(--line)" />
      {caption && <figcaption className="text-[13px] leading-5 text-(--text-muted)">{caption}</figcaption>}
    </figure>
  );
}
