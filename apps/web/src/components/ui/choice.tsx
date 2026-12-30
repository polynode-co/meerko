import type { ComponentProps, ReactNode } from "react";
import { focusRing } from "./button";

// Checkbox, toggle and radios. The checkbox and radios are the browser's own inputs, so they work in a plain form.

/** The 18px box alone, e.g. in a table row; give it an aria-label. The tick (`bg-kit-tick`) is in globals.css. */
export const checkClass = `size-[18px] shrink-0 align-middle cursor-pointer appearance-none rounded-[5px] border border-kit-edge bg-white bg-[length:0] bg-center bg-no-repeat transition-colors hover:border-kit-ink checked:border-kit-ink checked:bg-kit-ink checked:bg-[length:12px] disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-kit-danger bg-kit-tick ${focusRing}`;

/** A checkbox, with its label beside it when it has `children`. Takes everything a plain input takes. */
export function Checkbox({ children, className = "", ...rest }: { children?: ReactNode } & Omit<ComponentProps<"input">, "type">) {
  const box = <input type="checkbox" className={`${checkClass} ${children ? "mt-px" : ""} ${className}`} {...rest} />;
  if (!children) return box;
  return (
    <label className={`inline-flex items-start gap-2.5 text-[14px] leading-5 text-kit-text ${rest.disabled ? "cursor-not-allowed text-kit-dim" : "cursor-pointer"}`}>
      {box}
      <span className="min-w-0">{children}</span>
    </label>
  );
}

/** An on/off switch: an outline when off, black with a yellow knob when on. The caller's onClick does the work. `label` names it, and `children` show beside it ("Sending on"). */
export function Toggle({ on, onClick, disabled, label, children }: { on: boolean; onClick: () => void; disabled?: boolean; label: string; children?: ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`group/toggle inline-flex shrink-0 items-center gap-2.5 rounded-full text-[14px] font-medium text-kit-text disabled:opacity-50 ${focusRing}`}
    >
      <span
        aria-hidden
        className={`flex h-[26px] w-11 items-center rounded-full border p-[3px] transition-colors motion-reduce:transition-none ${on ? "border-kit-black bg-kit-black" : "border-kit-edge bg-white group-enabled/toggle:group-hover/toggle:border-kit-ink"}`}
      >
        <span className={`size-[18px] rounded-full transition motion-reduce:transition-none ${on ? "translate-x-[18px] bg-kit-accent" : "bg-kit-edge group-enabled/toggle:group-hover/toggle:bg-kit-ink"}`} />
      </span>
      {children}
    </button>
  );
}

const radio = `size-[18px] shrink-0 cursor-pointer appearance-none rounded-full border-[1.5px] border-kit-edge bg-white bg-[radial-gradient(circle,var(--color-kit-ink)_4px,transparent_4.5px)] bg-[length:0] bg-center bg-no-repeat checked:border-kit-ink checked:bg-[length:100%] disabled:cursor-not-allowed ${focusRing}`;

type RadioProps = { icon?: ReactNode; children: ReactNode } & Omit<ComponentProps<"input">, "type">;

/** One option in a list of rows. Put the rows in a `<fieldset>` or a role="radiogroup", with the same `name`. */
export function RadioRow({ icon, hint, children, className = "", ...rest }: RadioProps & { hint?: ReactNode }) {
  return (
    <label
      className={`flex min-h-11 items-center gap-2.5 border-b border-kit-line px-3 py-2 text-[14px] text-kit-text last:border-0 has-checked:bg-kit-surface has-checked:font-semibold has-disabled:cursor-not-allowed has-disabled:opacity-50 has-enabled:cursor-pointer has-enabled:hover:bg-kit-surface [&_svg]:size-[15px] [&_svg]:shrink-0 [&_svg]:text-kit-muted ${className}`}
    >
      <input type="radio" className={radio} {...rest} />
      {icon}
      <span className="min-w-0">{children}</span>
      {hint && <span className="ml-auto text-right font-label text-[12px] font-normal text-kit-muted">{hint}</span>}
    </label>
  );
}

/** One option as a card, with a line under its name. `accent` turns the picked one yellow, as in the onboarding. */
export function RadioCard({ icon, note, accent = false, children, className = "", ...rest }: RadioProps & { note?: ReactNode; accent?: boolean }) {
  return (
    <label
      className={`flex items-center gap-3 rounded-kit border border-kit-line-strong bg-white px-3.5 py-3 text-kit-text transition-colors has-disabled:cursor-not-allowed has-disabled:opacity-50 has-enabled:cursor-pointer has-enabled:hover:border-kit-dim [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-kit-muted ${
        accent ? "has-checked:!border-kit-accent has-checked:bg-kit-accent-soft" : "has-checked:!border-kit-ink"
      } ${className}`}
    >
      <input type="radio" className={radio} {...rest} />
      {icon}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[14px] font-medium">{children}</span>
        {note && <span className="text-[13px] leading-[1.45] text-kit-muted">{note}</span>}
      </span>
    </label>
  );
}
