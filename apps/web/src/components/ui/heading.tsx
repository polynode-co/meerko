import type { ReactNode, Ref } from "react";
import { Marked } from "./marks";

/** The top of an app page: where it sits ("Leads /"), its title in corner marks with a chip `beside` it, a line about it, and its actions. */
export function PageHeading({ eyebrow, title, beside, meta, actions }: { eyebrow?: ReactNode; title: ReactNode; beside?: ReactNode; meta?: ReactNode; actions?: ReactNode }) {
  const marked = (
    <Marked className="px-2.5 py-[9px]">
      <h1 className="font-head text-[26px] leading-[1.15] font-semibold tracking-[-0.8px] break-words text-kit-text sm:text-[32px] sm:tracking-[-1.2px]">{title}</h1>
    </Marked>
  );
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="flex max-w-full min-w-0 flex-col items-start gap-1.5">
        {eyebrow && <div className={eyebrowClass}>{eyebrow}</div>}
        {beside ? (
          <div className="flex max-w-full flex-wrap items-center gap-x-3.5 gap-y-2">
            {marked}
            {beside}
          </div>
        ) : (
          marked
        )}
        {meta && <div className="max-w-[760px] font-label text-[12px] leading-[1.5] text-kit-muted">{meta}</div>}
      </div>
      {actions && <div className="flex max-w-full flex-wrap items-center gap-2 max-sm:w-full">{actions}</div>}
    </header>
  );
}
export const eyebrowClass = "text-[13px] leading-[1.4] text-kit-muted [&_a]:underline-offset-4 [&_a]:hover:text-kit-text [&_a]:hover:underline";

/** A section inside a page: its title with a short note, and actions on the right. */
export function SectionHeading({ title, note, children, className = "" }: { title: ReactNode; note?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={`flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-2 ${className}`}>
      <h2 className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
        <span className="font-head text-[20px] leading-[1.3] font-semibold tracking-[-0.4px] text-kit-text">{title}</span>
        {note && <span className="font-label text-[12px] text-kit-muted">{note}</span>}
      </h2>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/**
 * The heading of a sign-in or onboarding page: a yellow-ink label, the title in full-width marks, a line under it.
 * `headingRef` lets the page move the focus to the title when the step changes. `small` is the size inside a card.
 */
export function StepHeading({ label, title, sub, small = false, headingRef }: { label?: ReactNode; title: ReactNode; sub?: ReactNode; small?: boolean; headingRef?: Ref<HTMLHeadingElement> }) {
  return (
    <div className="flex flex-col gap-2.5">
      {label && <p className="font-label text-[13px] leading-[1.4] font-medium tracking-[1px] text-kit-accent-ink uppercase">{label}</p>}
      <Marked block className="py-[9px]">
        <h1
          ref={headingRef}
          tabIndex={headingRef ? -1 : undefined}
          className={`font-head font-semibold break-words text-kit-text outline-none ${small ? "text-[24px] leading-[1.15] tracking-[-0.8px] sm:text-[26px]" : "text-[31px] leading-[1.1] tracking-[-1.2px] sm:text-[40px] sm:tracking-[-1.6px]"}`}
        >
          {title}
        </h1>
      </Marked>
      {sub && <p className="text-[15px] leading-[1.55] text-kit-muted">{sub}</p>}
    </div>
  );
}
