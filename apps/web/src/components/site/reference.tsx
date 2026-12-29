import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { card, label } from "./type";

// What the generated references (/docs/mcp-tools, /docs/api, /docs/cli) are built from.

/** A box of rows: entries that open, or commands. */
export function EntryList({ children }: { children: ReactNode }) {
  return <div className={`${card} divide-y divide-(--line) overflow-hidden`}>{children}</div>;
}

/** A row that opens to show its details. A link to its `id` opens it, with OpenOnHash on the page. */
export function Entry({ id, summary, children }: { id: string; summary: ReactNode; children: ReactNode }) {
  return (
    <details id={id} className="group scroll-mt-8">
      <summary className="flex list-none items-start gap-3 px-[17px] py-3.5 transition hover:bg-(--surface-head) focus-visible:-outline-offset-2! group-open:bg-(--surface-head) [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">{summary}</span>
        <ChevronDown aria-hidden className="mt-1 size-4 shrink-0 text-(--text-muted) transition group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="flex flex-col gap-5 border-t border-(--line) px-[17px] pt-4 pb-5 text-[15px] leading-6">{children}</div>
    </details>
  );
}

/** A small label in a pill. `strong` is for the ones that matter. */
export function Tag({ strong = false, children }: { strong?: boolean; children: ReactNode }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-px font-label text-[12px] leading-5 ${strong ? "border border-(--line-strong) bg-white text-(--accent-ink)" : "bg-(--surface-2) text-(--text-muted)"}`}>
      {children}
    </span>
  );
}

export interface Param {
  name: string;
  type: string;
  required: boolean;
  description?: string;
}

/** Parameters or fields: the name, type and whether it's required on one line, what it is under it. */
export function Params({ title, items }: { title: string; items: Param[] }) {
  return (
    <div className="flex flex-col gap-1">
      <p className={`${label} text-(--text-muted)`}>{title}</p>
      {items.length === 0 ? (
        <p className="text-[14px]">None.</p>
      ) : (
        <ul className="divide-y divide-(--line) border-y border-(--line)">
          {items.map((p) => (
            <li key={p.name} className="flex flex-col gap-1 py-2.5">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[13px] leading-5">
                <span className="min-w-0 break-words text-(--ink)">{p.name}</span>
                <span className="min-w-0 text-(--text-muted) [overflow-wrap:anywhere]">{p.type}</span>
                <Tag strong={p.required}>{p.required ? "required" : "optional"}</Tag>
              </span>
              {p.description && <span className="text-[14px] leading-[22px] text-(--text-muted)">{p.description}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Links to the page's groups, each with how many entries it has. */
export function JumpLinks({ label: name, items }: { label: string; items: { id: string; label: string; count: number }[] }) {
  return (
    <nav aria-label={name} className="flex flex-wrap gap-2">
      {items.map((g) => (
        <a key={g.id} href={`#${g.id}`} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-(--line-strong) bg-white px-3 text-[13px] leading-5 font-medium text-(--ink) transition hover:border-(--ink)">
          {g.label} <Count n={g.count} />
        </a>
      ))}
    </nav>
  );
}

/** A quiet number after a name or a heading. */
export function Count({ n }: { n: number }) {
  return <span className="font-mono text-[13px] font-normal tracking-normal text-(--text-muted)">{n}</span>;
}
