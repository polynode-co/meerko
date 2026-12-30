import { Check } from "lucide-react";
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

/**
 * One of a few options, as radio inputs called `name`: the field's look, with the option in use in yellow with a
 * check. Controlled with value + onChange, or on its own with defaultValue. `stack` puts the options under each other
 * where the container is narrow.
 */
export function Segmented({
  name,
  options,
  value,
  defaultValue,
  onChange,
  label,
  disabled,
  stack = false,
}: {
  name: string;
  options: { value: string; label: ReactNode }[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  label: string;
  disabled?: boolean;
  stack?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-t-kit-sm border-b-2 border-kit-edge bg-kit-field p-1 pb-0.5 [scrollbar-width:none] ${stack ? "@max-md:w-full @max-md:flex-col" : ""} ${disabled ? "opacity-50" : "hover:border-kit-ink"}`}
    >
      {options.map((o) => (
        <label
          key={o.value}
          className="relative inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-kit-sm px-3 text-[14px] whitespace-nowrap text-kit-muted transition-colors hover:text-kit-text has-checked:bg-kit-accent has-checked:font-semibold has-checked:text-kit-ink has-disabled:cursor-not-allowed has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-kit-ink has-checked:[&>svg]:block"
        >
          <input
            type="radio"
            name={name}
            value={o.value}
            disabled={disabled}
            {...(value !== undefined ? { checked: value === o.value, onChange: () => onChange?.(o.value) } : { defaultChecked: defaultValue === o.value, onChange: () => onChange?.(o.value) })}
            className="absolute inset-0 cursor-[inherit] opacity-0"
          />
          <Check aria-hidden className="hidden size-3.5 shrink-0" />
          {o.label}
        </label>
      ))}
    </div>
  );
}
