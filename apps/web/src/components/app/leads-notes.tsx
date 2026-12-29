import { Check, LoaderCircle, TriangleAlert, type LucideProps } from "lucide-react";
import { forwardRef, type ReactNode } from "react";
import { Notice } from "@/components/ui/notice";

/** What came of a form, inside it: an error in red, or a confirmation in green. */
export function FormNote({ ok = false, children, className = "" }: { ok?: boolean; children: ReactNode; className?: string }) {
  const Icon = ok ? Check : TriangleAlert;
  return (
    <p role={ok ? "status" : "alert"} className={`flex items-start gap-2 text-[14px] leading-5 ${ok ? "text-kit-success" : "text-kit-danger"} ${className}`}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

const Spinner = forwardRef<SVGSVGElement, LucideProps>(function Spinner({ className = "", ...rest }, ref) {
  return <LoaderCircle ref={ref} className={`animate-spin motion-reduce:animate-none ${className.replace("text-kit-muted", "text-kit-accent-ink")}`} {...rest} />;
});

/** A run over a table's rows (finding emails or phones, a CRM sync): how far it is, then what came of it. */
export interface Run {
  state: "running" | "done" | "failed";
  text: string;
  progress?: { done: number; total: number };
  /** Only worth a line on a phone, where the button that says the same is inside a closed menu. */
  phoneOnly?: boolean;
}

/** One run's line, under the table's header. */
export function RunLine({ run }: { run: Run | null }) {
  if (!run) return null;
  const { state, text, progress, phoneOnly } = run;
  return (
    <Notice
      tone={state === "failed" ? "error" : "info"}
      icon={state === "running" ? Spinner : state === "done" ? Check : TriangleAlert}
      className={phoneOnly ? "md:hidden" : ""}
      action={
        progress && (
          <span aria-hidden className="block h-1 w-16 overflow-hidden rounded-full bg-kit-line sm:w-[200px]">
            <span
              className="block h-full bg-kit-accent transition-[width] motion-reduce:transition-none"
              style={{ width: `${progress.total ? Math.min(100, (progress.done / progress.total) * 100) : 0}%` }}
            />
          </span>
        )
      }
    >
      {text}
    </Notice>
  );
}
