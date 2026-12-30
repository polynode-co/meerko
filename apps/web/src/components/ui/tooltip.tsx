"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { floating, useFloating } from "./floating";

/**
 * A name beside an icon, on hover and on keyboard focus. Only for the eyes: the control inside must carry the same
 * words for screen readers. Without a `label` it shows nothing, so a control can keep it around while it needs none.
 */
export function Tooltip({ label, children }: { label?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const shown = open && !!label;
  useFloating(shown, root, tip, { side: "right", align: "center", gap: 0 });
  useEffect(() => {
    if (!shown) return;
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [shown]);
  return (
    <span
      ref={root}
      className="block"
      onPointerEnter={(e) => e.pointerType !== "touch" && setOpen(true)}
      onPointerLeave={() => setOpen(false)}
      onFocus={(e) => e.target.matches(":focus-visible") && setOpen(true)}
      onBlur={() => setOpen(false)}
      onClick={() => setOpen(false)}
    >
      {children}
      {shown && (
        // The padding joins it to its icon, so the pointer can move onto it.
        <span ref={tip} popover="manual" aria-hidden className={`${floating} max-w-72 border-0 bg-transparent p-0 pl-3`}>
          <span className="block rounded-kit-sm bg-kit-black px-2.5 py-1.5 font-sans text-[13px] leading-[1.35] break-words text-[#fafafa]">{label}</span>
        </span>
      )}
    </span>
  );
}
