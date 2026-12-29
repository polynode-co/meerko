import { ChevronDown, Search } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";

// Text fields. Each takes its own label, hint and error, plus everything the plain element takes (name, value,
// defaultValue, onChange, required…). Leave `label` out only with an aria-label.

/** The box alone, for a field that can't use the components here. 16px on a phone, so iOS doesn't zoom in on it. */
export const fieldClass =
  "min-h-10 w-full min-w-0 rounded-kit border border-kit-line-strong bg-white px-3 py-[7px] text-[16px] leading-6 text-kit-text transition-colors placeholder:text-kit-dim hover:border-kit-dim focus:border-kit-ink focus:ring-1 focus:ring-kit-ink focus:outline-none disabled:bg-kit-soft disabled:text-kit-dim disabled:hover:border-kit-line-strong aria-invalid:border-kit-danger aria-invalid:focus:ring-kit-danger sm:text-[15px]";
export const labelClass = "text-[13px] leading-[1.4] font-medium text-kit-text";
export const hintClass = "text-[13px] leading-[1.4] text-kit-muted";
export const errorClass = "text-[13px] leading-[1.4] text-kit-danger";

interface Extra {
  label?: ReactNode;
  hint?: ReactNode;
  /** Shown in red under the field, which also gets a red edge. */
  error?: ReactNode;
  /** For the wrapper around label, field and hint. */
  wrapClassName?: string;
}

const describedBy = (id: string, { hint, error }: Extra) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);

/** Label above, hint or error below, for any control: give the control this `id`. */
export function Field({ id, label, hint, error, wrapClassName = "", children }: Extra & { id: string; children: ReactNode }) {
  return (
    <div className={`flex w-full min-w-0 flex-col gap-1.5 ${wrapClassName}`}>
      {label && (
        <label htmlFor={id} className={labelClass}>
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className={errorClass}>
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className={hintClass}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function TextInput({ label, hint, error, wrapClassName, className = "", id: given, ...rest }: Extra & ComponentProps<"input">) {
  const auto = useId();
  const id = given ?? auto;
  return (
    <Field {...{ id, label, hint, error, wrapClassName }}>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, { hint, error })} className={`${fieldClass} ${className}`} {...rest} />
    </Field>
  );
}

export function Textarea({ label, hint, error, wrapClassName, className = "", id: given, rows = 4, ...rest }: Extra & ComponentProps<"textarea">) {
  const auto = useId();
  const id = given ?? auto;
  return (
    <Field {...{ id, label, hint, error, wrapClassName }}>
      <textarea id={id} rows={rows} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, { hint, error })} className={`${fieldClass} !py-2.5 ${className}`} {...rest} />
    </Field>
  );
}

/** The browser's own select in the kit's box; `children` are its `<option>`s. */
export function Select({ label, hint, error, wrapClassName, className = "", id: given, children, ...rest }: Extra & ComponentProps<"select">) {
  const auto = useId();
  const id = given ?? auto;
  return (
    <Field {...{ id, label, hint, error, wrapClassName }}>
      <span className="relative block">
        <select id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, { hint, error })} className={`${fieldClass} appearance-none truncate !pr-9 ${className}`} {...rest}>
          {children}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-kit-muted" />
      </span>
    </Field>
  );
}

export function SearchInput({ label, hint, error, wrapClassName, className = "", id: given, ...rest }: Extra & ComponentProps<"input">) {
  const auto = useId();
  const id = given ?? auto;
  return (
    <Field {...{ id, label, hint, error, wrapClassName }}>
      <span className="relative block">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-kit-dim" />
        <input id={id} type="search" aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, { hint, error })} className={`${fieldClass} !pl-9 ${className}`} {...rest} />
      </span>
    </Field>
  );
}
