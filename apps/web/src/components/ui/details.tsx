import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { focusRing } from "./button";

/** The technical side of something already said in plain words, closed until it's asked for. */
export function Details({ children, label = "Details", className = "" }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <details className={`group/details min-w-0 ${className}`}>
      <summary className={`flex w-fit cursor-pointer list-none items-center gap-1 rounded-sm text-[13px] leading-[1.45] font-medium text-kit-muted hover:text-kit-text [&::-webkit-details-marker]:hidden ${focusRing}`}>
        <ChevronRight aria-hidden className="size-3.5 shrink-0 transition-transform group-open/details:rotate-90 motion-reduce:transition-none" />
        {label}
      </summary>
      <div className="flex min-w-0 flex-col gap-2 pt-2 text-[13px] leading-[1.5] break-words text-kit-muted">{children}</div>
    </details>
  );
}
