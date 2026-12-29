"use client";

import { Check, Copy } from "lucide-react";
import { useState, type ReactNode } from "react";
import { focusRing } from "./button";
import { capsLabel } from "./card";

const copyLook = `inline-flex shrink-0 items-center gap-1.5 rounded-sm text-[13px] font-semibold whitespace-nowrap text-kit-muted transition-colors hover:text-kit-text [&_svg]:size-3.5 ${focusRing}`;

/** "Copy" with an icon, flipping to "Copied" for a moment. `className` replaces the plain-text look (e.g. a buttonClass). */
export function CopyButton({ text, label = "Copy", done = "Copied", className = copyLook, onCopied }: { text: string; label?: string; done?: string; className?: string; onCopied?: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
          onCopied?.();
        })
      }
      className={className}
    >
      {copied ? <Check aria-hidden className="size-[13px]" /> : <Copy aria-hidden className="size-[13px]" />}
      <span aria-live="polite">{copied ? done : label}</span>
    </button>
  );
}

/** An address, key or command to copy. Long ones scroll sideways; line breaks stay. */
export function CopyField({ value, label, onCopied }: { value: string; label?: ReactNode; onCopied?: () => void }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {label && <span className={capsLabel}>{label}</span>}
      <div className="flex items-start gap-3 rounded-kit border border-kit-line bg-kit-head px-3.5 py-[11px]">
        <code tabIndex={0} className={`min-w-0 flex-1 overflow-x-auto font-label text-[13px] leading-[1.45] whitespace-pre text-kit-text [scrollbar-width:thin] ${focusRing}`}>
          {value}
        </code>
        <CopyButton text={value} onCopied={onCopied} />
      </div>
    </div>
  );
}

/** Something to say to the person's AI, with a copy button. */
export function PromptRow({ text, onCopied }: { text: string; onCopied?: () => void }) {
  return (
    <div className="flex items-center gap-3.5 rounded-kit border border-kit-line bg-white px-3.5 py-[11px]">
      <span className="min-w-0 flex-1 text-[15px] leading-[1.5] break-words text-kit-text">{text}</span>
      <CopyButton text={text} onCopied={onCopied} />
    </div>
  );
}
