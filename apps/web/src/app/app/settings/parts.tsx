import type { ReactNode } from "react";

export { Outcome } from "@/components/ui/notice";

// Pieces shared by the Settings page and its cards.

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