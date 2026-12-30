import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo, type Brand } from "./brand";
import { focusRing } from "./button";

/** A white box on a hairline: the container of most things. */
export function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`min-w-0 overflow-hidden rounded-kit-lg border border-kit-line bg-white ${className}`}>
      {children}
    </section>
  );
}

/** A card's title bar: title on the left, links or buttons on the right. */
export function CardHead({ title, children, className = "" }: { title: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={`flex min-h-[52px] flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-kit-line px-[18px] py-2.5 ${className}`}>
      <h2 className={cardTitle}>{title}</h2>
      {children}
    </div>
  );
}
export const cardTitle = "flex min-w-0 flex-wrap items-center gap-2 font-head text-[17px] leading-snug font-semibold text-kit-text";

/** The "View all" link in a card's title bar. */
export const headLink = `rounded-sm text-[13px] text-kit-muted underline-offset-4 transition-colors hover:text-kit-text hover:underline ${focusRing}`;

export const cardBody = "flex flex-col gap-2 p-[18px]";

/** The small caps label above a value, a list or a field group. */
export const capsLabel = "font-label text-[12px] leading-[1.4] tracking-[0.8px] text-kit-muted uppercase";

/** One number with its name, and a note under it. `href` makes the whole tile a link. */
export function StatTile({ label, value, note, href }: { label: ReactNode; value: ReactNode; note?: ReactNode; href?: string }) {
  const body = (
    <>
      <span className={capsLabel}>{label}</span>
      <span className="font-head text-[32px] leading-[1.2] font-semibold tracking-[-1px] text-kit-text">{value}</span>
      {note && <span className="text-[13px] text-kit-muted">{note}</span>}
    </>
  );
  const box = "flex min-w-0 flex-col gap-1.5 rounded-kit-lg border border-kit-line bg-white px-[18px] py-4";
  return href ? (
    <Link href={href} className={`${box} transition-colors hover:border-kit-dim ${focusRing}`}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

const tileSizes = { 30: "size-[30px] text-kit-muted", 32: "size-8 text-kit-muted", 34: "size-[34px] text-kit-text", 36: "size-9 text-kit-text" };

/**
 * An icon on a soft square: in front of a row, or over a small empty state. `brand` puts that product's logo in the
 * icon's place, with a `label` when the text beside it doesn't name it (lib/connection-logos.ts decides both).
 */
export function IconTile({ icon: Icon, brand, label, size = 34 }: { icon: LucideIcon; brand?: Brand; label?: string; size?: keyof typeof tileSizes }) {
  return (
    <span aria-hidden={brand && label ? undefined : true} className={`grid shrink-0 place-items-center rounded-kit-sm ${size === 36 ? "bg-kit-fill" : "bg-kit-soft"} ${tileSizes[size]}`}>
      {brand ? <BrandLogo brand={brand} label={label} size={size === 36 ? 18 : size === 34 ? 17 : 16} /> : <Icon className={size >= 34 ? "size-[17px]" : "size-4"} />}
    </span>
  );
}
