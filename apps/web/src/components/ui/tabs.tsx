import Link from "next/link";
import type { ReactNode } from "react";
import { focusRing } from "./button";

// Two looks of one thing: Tabs changes what a list shows (links or buttons, with counts), Segmented is a form field.

const frame = "flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-kit border border-kit-line bg-white p-[3px] [scrollbar-width:none]";
const tab = `inline-flex h-8 shrink-0 items-center gap-1.5 rounded-kit-sm px-3 text-[14px] whitespace-nowrap transition-colors focus-visible:!outline-offset-[-2px] ${focusRing}`;
const look = (on: boolean) => (on ? "bg-kit-soft font-semibold text-kit-text" : "text-kit-muted hover:text-kit-text");

export interface TabItem {
  value: string;
  label: ReactNode;
  count?: number;
  /** A link, for a filter that lives in the URL. Without it, `onChange` hears the click. */
  href?: string;
}

/** A row of filters with counts. It scrolls sideways when it doesn't fit. */
export function Tabs({ items, value, onChange, label, className = "" }: { items: TabItem[]; value: string; onChange?: (value: string) => void; label: string; className?: string }) {
  const body = (t: TabItem) => (
    <>
      {t.label}
      {t.count !== undefined && <span className="font-label text-[12px] font-normal text-kit-dim">{t.count.toLocaleString("en")}</span>}
    </>
  );
  return (
    <nav aria-label={label} className={`${frame} ${className}`}>
      {items.map((t) => {
        const on = t.value === value;
        return t.href !== undefined ? (
          <Link key={t.value} href={t.href} aria-current={on ? "page" : undefined} className={`${tab} ${look(on)}`}>
            {body(t)}
          </Link>
        ) : (
          <button key={t.value} type="button" aria-pressed={on} onClick={() => onChange?.(t.value)} className={`${tab} ${look(on)}`}>
            {body(t)}
          </button>
        );
      })}
    </nav>
  );
}

/** One of a few options, as radio inputs called `name`. Controlled with value + onChange, or on its own with defaultValue. */
export function Segmented({
  name,
  options,
  value,
  defaultValue,
  onChange,
  label,
  disabled,
}: {
  name: string;
  options: { value: string; label: ReactNode }[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`${frame} ${disabled ? "opacity-50" : ""}`}>
      {options.map((o) => (
        <label
          key={o.value}
          className={`${tab} relative cursor-pointer text-kit-muted hover:text-kit-text has-checked:bg-kit-soft has-checked:font-semibold has-checked:text-kit-text has-disabled:cursor-not-allowed has-focus-visible:outline-2 has-focus-visible:outline-kit-ink`}
        >
          <input
            type="radio"
            name={name}
            value={o.value}
            disabled={disabled}
            {...(value !== undefined ? { checked: value === o.value, onChange: () => onChange?.(o.value) } : { defaultChecked: defaultValue === o.value, onChange: () => onChange?.(o.value) })}
            className="absolute inset-0 cursor-[inherit] opacity-0"
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}
