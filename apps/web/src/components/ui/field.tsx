import { ChevronsUpDown, Search, TriangleAlert } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";

// Text fields: grey over a line, so they read as fields at a glance. Each takes its own label, hint and error, plus
// everything the plain element takes (name, value, defaultValue, onChange, required…). Leave `label` out only with an
// aria-label. Lists are in tag-field.tsx.

const box = "min-h-11 w-full min-w-0 rounded-t-kit-sm border-b-2 border-kit-edge bg-kit-field text-kit-text transition-colors";
/** 16px on a phone, so iOS doesn't zoom in on it. The browser's autofill colour is painted over, so the look stays. */
const typed =
  "text-[16px] leading-[22px] placeholder:text-kit-placeholder autofill:shadow-[inset_0_0_0_100px_var(--color-kit-field)] autofill:[-webkit-text-fill-color:var(--color-kit-text)] sm:text-[15px]";

/** The look alone, for a field that can't use the components here. */
export const fieldClass = `${box} ${typed} px-3.5 pt-[11px] pb-[9px] not-disabled:hover:border-kit-ink not-disabled:hover:bg-kit-field-hover focus:border-kit-ink focus:!bg-kit-field focus:outline-2 focus:-outline-offset-2 focus:outline-kit-ink disabled:border-kit-line-strong disabled:bg-kit-soft disabled:text-kit-dim aria-invalid:!border-kit-danger aria-invalid:!bg-kit-danger-soft aria-invalid:focus:outline-kit-danger`;
/** The same look for a box with `bareInput`s in it. `data-invalid` makes it red. */
export const fieldBoxClass = `${box} has-enabled:hover:border-kit-ink has-[input:focus]:border-kit-ink has-[input:focus]:outline-2 has-[input:focus]:-outline-offset-2 has-[input:focus]:outline-kit-ink has-[input:disabled]:border-kit-line-strong has-[input:disabled]:bg-kit-soft has-[input:disabled]:text-kit-dim data-invalid:!border-kit-danger data-invalid:!bg-kit-danger-soft data-invalid:has-[input:focus]:outline-kit-danger`;
export const bareInput = `${typed} min-w-0 bg-transparent !outline-none disabled:cursor-not-allowed`;

export const labelClass = "text-[14px] leading-[1.45] font-semibold text-kit-text";
export const hintClass = "text-[13px] leading-[1.45] text-kit-muted";
export const errorClass = "text-[13px] leading-[1.45] text-kit-danger";

interface Extra {
  label?: ReactNode;
  hint?: ReactNode;
  /** Shown in red under the field, which turns red too. */
  error?: ReactNode;
  /** For the wrapper around label, field and hint. */
  wrapClassName?: string;
}

const describedBy = (id: string, { hint, error }: Extra) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);

/** What's wrong with a field, under it. */
export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className={`flex items-start gap-1.5 ${errorClass}`}>
      <TriangleAlert aria-hidden className="mt-0.5 size-[15px] shrink-0" />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

/** Label above, hint or error below, for any control: give the control this `id`. */
export function Field({ id, label, hint, error, wrapClassName = "", children }: Extra & { id: string; children: ReactNode }) {
  return (
    <div className={`flex w-full min-w-0 flex-col gap-[7px] ${wrapClassName}`}>
      {label && (
        <label htmlFor={id} className={labelClass}>
          {label}
        </label>
      )}
      {children}
      {error ? (
        <FieldError id={`${id}-error`}>{error}</FieldError>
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

/** `icon` goes in front of the text, e.g. a key in front of an API key. */
export function TextInput({ label, hint, error, wrapClassName, icon, className = "", id: given, ...rest }: Extra & { icon?: ReactNode } & ComponentProps<"input">) {
  const auto = useId();
  const id = given ?? auto;
  const input = <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, { hint, error })} className={`${fieldClass} ${icon ? "!pl-10" : ""} ${className}`} {...rest} />;
  return (
    <Field {...{ id, label, hint, error, wrapClassName }}>
      {icon ? (
        <span className="relative block">
          <span aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-kit-muted [&>svg]:size-4">
            {icon}
          </span>
          {input}
        </span>
      ) : (
        input
      )}
    </Field>
  );
}

export function Textarea({ label, hint, error, wrapClassName, className = "", id: given, rows = 4, ...rest }: Extra & ComponentProps<"textarea">) {
  const auto = useId();
  const id = given ?? auto;
  return (
    <Field {...{ id, label, hint, error, wrapClassName }}>
      <textarea id={id} rows={rows} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, { hint, error })} className={`${fieldClass} ${className}`} {...rest} />
    </Field>
  );
}

/** One line that wraps and grows, so a long sentence is all in sight. Enter submits the form, as in a text field. */
export function LongText(props: Extra & Omit<ComponentProps<"textarea">, "rows" | "onKeyDown">) {
  return (
    <Textarea
      rows={1}
      {...props}
      // A browser without field-sizing gets two lines.
      className="block field-sizing-content resize-none not-supports-[field-sizing:content]:min-h-[66px]"
      onKeyDown={(e) => {
        if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
        e.preventDefault();
        e.currentTarget.form?.requestSubmit();
      }}
    />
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
        <ChevronsUpDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-kit-muted" />
      </span>
    </Field>
  );
}

export function SearchInput(props: Extra & ComponentProps<"input">) {
  return <TextInput type="search" icon={<Search />} {...props} />;
}

interface End {
  name: string;
  defaultValue?: number;
  /** What a screen reader calls it. */
  label: string;
}

/** Two numbers in one box, read as one sentence: "2 to 50". */
export function NumberRange({ label, min, max, error, wrapClassName = "" }: { label: string; min: End; max: End; error?: ReactNode; wrapClassName?: string }) {
  const id = useId();
  const end = (e: End, placeholder: string) => (
    <input
      type="number"
      min={0}
      name={e.name}
      defaultValue={e.defaultValue ?? ""}
      placeholder={placeholder}
      aria-label={e.label}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
      className={`${bareInput} w-0 flex-1 self-stretch px-3.5 pt-0.5`}
    />
  );
  return (
    <div role="group" aria-labelledby={id} className={`flex min-w-0 flex-col gap-[7px] ${wrapClassName}`}>
      <span id={id} className={labelClass}>
        {label}
      </span>
      <div data-invalid={error ? true : undefined} className={`${fieldBoxClass} flex max-w-[220px] items-center`}>
        {end(min, "Min")}
        <span className="px-0.5 text-[14px] text-kit-muted">to</span>
        {end(max, "Max")}
      </div>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}
