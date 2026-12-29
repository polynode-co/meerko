"use client";

import { CircleCheck, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * A short outcome at the bottom of the window. It leaves by itself after `seconds` (an error stays), or on its X.
 * Render it while there's something to say, with a `key` that changes when the message does.
 */
export function Toast({ children, tone = "success", action, onClose, seconds = 6 }: { children: ReactNode; tone?: "success" | "error"; action?: { label: string; onClick: () => void }; onClose: () => void; seconds?: number }) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (tone === "error") return;
    const id = setTimeout(() => close.current(), seconds * 1000);
    return () => clearTimeout(id);
  }, [tone, seconds]);
  const ring = "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-6 z-50 flex justify-center">
      <div role={tone === "error" ? "alert" : "status"} className="pointer-events-auto flex max-w-[560px] items-start gap-2.5 rounded-kit-lg bg-kit-black px-4 py-3 text-[14px] leading-5 text-[#fafafa] shadow-kit-dialog">
        {tone === "error" ? <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-[#ff9d8f]" /> : <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-kit-verified-dot" />}
        <span className="min-w-0 break-words">{children}</span>
        {action && (
          <button type="button" onClick={action.onClick} className={`shrink-0 font-semibold text-kit-accent hover:underline ${ring}`}>
            {action.label}
          </button>
        )}
        <button type="button" aria-label="Dismiss" onClick={onClose} className={`mt-0.5 shrink-0 text-white/70 hover:text-white ${ring}`}>
          <X aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}
