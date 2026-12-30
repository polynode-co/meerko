import type { LucideIcon } from "lucide-react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

export { Outcome } from "@/components/ui/notice";

// Pieces shared by the Settings page and its sections.

/**
 * One section: a dark line, then its title and explanation on the left and its fields and rows on the right, with no
 * box around them. Where that leaves too little for the fields, the title goes above them. `actions` are under the
 * explanation, or beside the title when it's above. What's inside can ask for the width of the right side with `@`.
 */
export function Section({ id, title, note, actions, children }: { id: string; title: ReactNode; note?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="@container min-w-0 scroll-mt-6">
      <div className="flex flex-col gap-5 border-t-2 border-kit-text pt-5 @min-[640px]:grid @min-[640px]:grid-cols-[216px_minmax(0,1fr)] @min-[640px]:gap-11 @min-[640px]:pt-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] content-start items-start gap-x-4 gap-y-1.5 @min-[640px]:grid-cols-1">
          <h2 className="font-head text-[24px] leading-[1.25] font-semibold tracking-[-0.6px] text-kit-text">{title}</h2>
          {note && <div className="col-span-full text-[14px] leading-[1.45] text-kit-muted">{note}</div>}
          {actions && <div className="flex min-h-[30px] items-center gap-2 @max-[640px]:col-start-2 @max-[640px]:row-start-1 @min-[640px]:mt-1.5">{actions}</div>}
        </div>
        <div className="@container flex min-w-0 flex-col gap-5">{children}</div>
      </div>
    </section>
  );
}

/** A quiet link among a section's actions ("Setup guides →"). */
export const actionLink = "rounded-sm text-[13px] leading-[1.45] font-medium text-kit-text underline-offset-4 hover:underline";

/** Rows with a thin line between them. Each list sets its own columns. */
export const rows = "flex flex-col gap-3.5 [&>*+*]:border-t [&>*+*]:border-kit-rule [&>*+*]:pt-3.5";
/** The names of a list's columns, over its rows. */
export const columnNames = "pb-2 text-[13px] leading-[1.45] font-medium text-kit-muted";
/** A row's name and the quieter line under it. */
export const rowTitle = "text-[15px] leading-[1.45] font-semibold text-kit-text";
export const rowSub = "text-[13px] leading-[1.45] text-kit-muted";
/** A thin line between two parts of a section. */
export const divider = "border-t border-kit-rule pt-5";

const tones = {
  good: ["text-kit-success", CircleCheck],
  neutral: ["text-kit-text", undefined],
  quiet: ["text-kit-muted", undefined],
  bad: ["text-kit-danger", TriangleAlert],
} as const;

/** How something is doing: an icon and a word, with no pill around them, which would look like a tag or a button. */
export function StatusWord({ tone, icon, children }: { tone: keyof typeof tones; icon?: LucideIcon; children: ReactNode }) {
  const [ink, usual] = tones[tone];
  const Icon = icon ?? usual;
  return (
    <span className={`inline-flex min-w-0 items-start gap-1.5 text-[14px] leading-[1.45] font-medium ${ink}`}>
      {Icon && <Icon aria-hidden className="mt-[3px] size-[15px] shrink-0" />}
      {children}
    </span>
  );
}
