import { Check, LoaderCircle, TriangleAlert, type LucideProps } from "lucide-react";
import { forwardRef } from "react";
import { BuyCredits } from "./spend-question";
import { Notice } from "@/components/ui/notice";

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
  /** It stopped for credits, and they can be bought here. */
  buy?: boolean;
}

/** One run's line, under the table's header. */
export function RunLine({ run }: { run: Run | null }) {
  if (!run) return null;
  const { state, text, progress, phoneOnly, buy } = run;
  return (
    <Notice
      tone={state === "failed" ? "error" : "info"}
      icon={state === "running" ? Spinner : state === "done" ? Check : TriangleAlert}
      className={phoneOnly ? "md:hidden" : ""}
      action={
        buy ? (
          <BuyCredits />
        ) : progress && (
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
