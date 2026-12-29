import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { focusRing } from "./button";

// A table is a <Table> inside a <Card>. On a phone, show ListRows instead of a table that scrolls sideways.

/** `minWidth` (px) is where it starts to scroll sideways inside its card. */
export function Table({ label, minWidth, children, className = "" }: { label: string; minWidth?: number; children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-x-auto ${className}`}>
      <table aria-label={label} style={{ minWidth }} className="w-full border-collapse text-left text-[14px] text-kit-text">
        {children}
      </table>
    </div>
  );
}

/** The words of a heading cell, for a heading that isn't a `<th>`. */
export const thText = "text-left text-[13px] font-medium text-kit-muted";

/** The heading band: `<Th>`s go in it. */
export function TableHead({ children }: { children: ReactNode }) {
  return (
    <thead className="border-b border-kit-line bg-kit-head">
      <tr>{children}</tr>
    </thead>
  );
}

export function Th({ className = "", ...rest }: ComponentProps<"th">) {
  return <th scope="col" className={`h-10 px-2 whitespace-nowrap first:pl-4 last:pr-4 ${thText} ${className}`} {...rest} />;
}

/** A row's look, for a grid row that isn't a `<tr>`. */
export const rowClass = ({ selected = false, clickable = false }: { selected?: boolean; clickable?: boolean } = {}) =>
  `border-b border-kit-line transition-colors last:border-0 ${selected ? "bg-kit-selected" : `bg-white ${clickable ? "hover:bg-kit-head" : ""}`} ${clickable ? "cursor-pointer focus-visible:!outline-offset-[-2px]" : ""} ${focusRing}`;

/** `onOpen` makes the whole row a control: a click, or Enter while it has the focus. */
export function Tr({ selected, onOpen, className = "", ...rest }: { selected?: boolean; onOpen?: () => void } & ComponentProps<"tr">) {
  return (
    <tr
      {...(onOpen ? { tabIndex: 0, onClick: onOpen, onKeyDown: (e: React.KeyboardEvent) => e.key === "Enter" && e.target === e.currentTarget && onOpen() } : {})}
      aria-selected={selected}
      className={`${rowClass({ selected, clickable: !!onOpen })} ${className}`}
      {...rest}
    />
  );
}

/** Rows with one line are 56px high. With `sub`, a second, quieter line. */
export function Td({ sub, children, className = "", ...rest }: { sub?: ReactNode } & ComponentProps<"td">) {
  return (
    <td className={`h-[52px] px-2 py-1.5 align-middle first:pl-4 last:pr-4 ${className}`} {...rest}>
      {sub === undefined ? (
        children
      ) : (
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="font-medium">{children}</span>
          {sub && <span className="text-[13px] text-kit-muted">{sub}</span>}
        </span>
      )}
    </td>
  );
}

/** The one row of a table with nothing in it. */
export function TableEmpty({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="h-40 px-4 text-center text-[15px] text-kit-muted">
        {children}
      </td>
    </tr>
  );
}

/** What to do with the picked rows, above the table. `end` sits on the right (Delete). */
export function BulkBar({ count, children, end }: { count: number; children?: ReactNode; end?: ReactNode }) {
  return (
    <div role="group" aria-label={`${count} selected`} className="flex min-h-11 flex-wrap items-center gap-1.5 border-b border-kit-line bg-kit-surface px-4 py-1.5 text-[14px] text-kit-muted">
      <span className="mr-1 font-semibold text-kit-text">{count} selected</span>
      {children}
      {end && <span className="ml-auto flex flex-wrap items-center gap-1.5">{end}</span>}
    </div>
  );
}

/** "← Prev · Page 1 of 3 · Next →". Leave out `prev` on the first page and `next` on the last. */
export function Pagination({ page, pages, prev, next }: { page: number; pages: number; prev?: string; next?: string }) {
  const step = (href: string | undefined, words: string) =>
    href ? (
      <Link href={href} className={`rounded-kit-sm py-2 text-kit-text underline-offset-4 hover:underline ${focusRing}`}>
        {words}
      </Link>
    ) : (
      <span aria-disabled="true" className="py-2 text-kit-dim">
        {words}
      </span>
    );
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4 font-label text-[13px] text-kit-muted">
      {step(prev, "← Prev")}
      <span>
        Page {page} of {pages}
      </span>
      {step(next, "Next →")}
    </nav>
  );
}

/** A table's row on a phone. `href` or `onOpen` covers the row; `actions` stay clickable above it. */
export function ListRow({ icon, title, sub, value, actions, href, onOpen, selected }: { icon?: ReactNode; title: ReactNode; sub?: ReactNode; value?: ReactNode; actions?: ReactNode; href?: string; onOpen?: () => void; selected?: boolean }) {
  const cover = `text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-kit-ink`;
  return (
    <div className={`relative flex items-center gap-3 px-4 py-3.5 ${rowClass({ selected, clickable: !!(href || onOpen) })}`}>
      {icon}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] leading-[1.45] font-medium break-words text-kit-text">
          {href ? (
            <Link href={href} className={cover}>
              {title}
            </Link>
          ) : onOpen ? (
            <button type="button" onClick={onOpen} className={cover}>
              {title}
            </button>
          ) : (
            title
          )}
        </span>
        {sub && <span className="text-[13px] break-words text-kit-muted">{sub}</span>}
      </span>
      {value !== undefined && <span className="shrink-0 font-label text-[13px] font-medium text-kit-text">{value}</span>}
      {actions && <span className="relative z-10 flex shrink-0 items-center gap-1">{actions}</span>}
    </div>
  );
}
