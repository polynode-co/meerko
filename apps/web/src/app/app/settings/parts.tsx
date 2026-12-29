import { CircleCheck, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { focusRing } from "@/components/ui/button";

// Pieces shared by the Connections and Settings pages and their cards.

/** The page's sections as in-page links: a column beside them on desktop, a scrolling row above them on a phone. */
export function SectionNav({ label, items }: { label: string; items: [id: string, name: string, icon: LucideIcon, count?: number][] }) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-8 sm:px-8 lg:mx-0 lg:overflow-visible lg:px-0">
      <ul className="flex gap-1 lg:sticky lg:top-6 lg:flex-col lg:gap-0.5">
        {items.map(([id, name, Icon, count]) => (
          <li key={id}>
            <a
              href={`#${id}`}
              className={`flex h-9 items-center gap-2.5 rounded-kit-sm px-2.5 text-[14px] whitespace-nowrap text-kit-muted transition-colors hover:bg-kit-ink/5 hover:text-kit-text focus-visible:!outline-offset-[-2px] ${focusRing}`}
            >
              <Icon aria-hidden className="size-4 shrink-0" />
              <span className="flex-1">{name}</span>
              {!!count && <span className="font-label text-[12px]">{count}</span>}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** A section's title with a short note, beside it or under it on a phone, and actions on the right. */
export function SectionHead({ title, note, children }: { title: ReactNode; note?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-2.5 flex min-h-8 items-start justify-between gap-4">
      <div className="flex min-h-8 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-0.5">
        <h2 className="font-head text-[20px] leading-[1.3] font-semibold tracking-[-0.4px] text-kit-text">{title}</h2>
        {note && <p className="text-[13px] leading-[1.45] text-kit-muted max-sm:basis-full">{note}</p>}
      </div>
      {children && <div className="flex min-h-8 shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}

/** The sentence between a section's title and its card. */
export const sectionText = "-mt-1 mb-2.5 text-[14px] leading-[1.55] text-kit-muted";

/** The heading band and the rows of a card's list. Each list sets its own columns. */
export const headBand = "h-10 items-center gap-x-3.5 border-b border-kit-line bg-kit-head px-[18px] text-[13px] font-medium text-kit-muted";
export const row = "gap-x-3.5 border-b border-kit-line px-[18px] last:border-0";
/** A row's name and the quieter line under it. */
export const rowTitle = "text-[14px] leading-[1.45] font-medium text-kit-text";
export const rowSub = "text-[13px] leading-[1.45] text-kit-muted";
/** A band across the bottom of a card. Its line lies over the one under the last row, so there's never two. */
export const band = "-mt-px border-t border-kit-line px-[18px] py-3";

/** What came of a save, with its icon: on its own beside a button, or with `className={band}` along the bottom of a card. */
export function Outcome({ ok, children, className = "" }: { ok: boolean; children: ReactNode; className?: string }) {
  const Icon = ok ? CircleCheck : TriangleAlert;
  return (
    <p role={ok ? "status" : "alert"} className={`flex items-start gap-2.5 text-[14px] leading-5 ${ok ? "text-kit-success" : "text-kit-danger"} ${className}`}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}
