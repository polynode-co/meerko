"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** "Copy" for the bar of a code block. `quiet` shows only the icon. */
export function CopyButton({ text, quiet = false }: { text: string; quiet?: boolean }) {
  const [copied, setCopied] = useState(false);
  const Icon = copied ? Check : Copy;
  return (
    <button
      type="button"
      aria-label={quiet ? (copied ? "Copied" : "Copy") : undefined}
      onClick={() =>
        navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        })
      }
      className="inline-flex min-h-6 shrink-0 items-center gap-1.5 text-[13px] leading-5 text-(--text-muted) transition hover:text-(--ink)"
    >
      <Icon aria-hidden className={quiet ? "size-4" : "size-3.5"} />
      {!quiet && <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>}
    </button>
  );
}
