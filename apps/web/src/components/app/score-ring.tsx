"use client";

import { Check, Sparkles, X } from "lucide-react";
import { useRef, useState } from "react";
import type { IcpFit } from "@meerko/sdk";
import { focusRing } from "@/components/ui/button";
import { capsLabel } from "@/components/ui/card";
import { FitRing } from "@/components/ui/meters";

// A lead's ICP fit as a small ring (ui/meters). Hovering (or focusing) it opens a card with the checks behind the score
// and the agent's note (core/icp.ts).

const LABEL: Record<IcpFit["checks"][number]["criterion"], string> = {
  industry: "Industry",
  title: "Title",
  headcount: "Size",
  country: "Country",
  keywords: "Keywords",
  exclude: "Ruled out",
};

const CARD_W = 320;
const EDGE = 8;

function FitCard({ fit, at }: { fit: IcpFit & { score: number }; at: { left: number; top: number } }) {
  return (
    <div
      role="tooltip"
      style={{ position: "fixed", ...at, width: CARD_W, maxWidth: `calc(100vw - ${EDGE * 2}px)` }}
      className="pointer-events-none z-50 flex cursor-default flex-col gap-3 rounded-kit-lg border border-kit-line bg-white p-4 text-left font-normal whitespace-normal text-kit-text shadow-kit-dialog"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className={capsLabel}>ICP fit</span>
        <span className="font-head text-[26px] leading-none font-semibold tracking-[-0.8px] tabular-nums">
          {fit.score}
          <span className="ml-0.5 font-label text-[12px] font-normal tracking-normal text-kit-muted">/100</span>
        </span>
      </div>
      {fit.note && (
        <div className="flex gap-2 rounded-kit-sm border border-kit-line px-3 py-2 text-[14px] leading-5">
          <Sparkles aria-hidden className="mt-0.5 size-3.5 shrink-0 text-kit-accent-ink" />
          <span className="min-w-0 break-words">
            {fit.note}
            <span className="mt-1 block text-[13px] text-kit-accent-ink">
              Your agent: {fit.adjust && fit.adjust > 0 ? "+" : ""}
              {fit.adjust} on the rules&apos; {fit.base}
            </span>
          </span>
        </div>
      )}
      <ul className="flex flex-col gap-2">
        {fit.checks.map((c) => (
          <li key={c.criterion} className="flex items-start gap-2.5 text-[14px] leading-[1.4]">
            {c.matched ? <Check aria-label="Matches" className="mt-0.5 size-3.5 shrink-0 text-kit-success" /> : <X aria-label="Doesn't match" className="mt-0.5 size-3.5 shrink-0 text-kit-danger" />}
            <span className="mt-px w-[70px] shrink-0 font-label text-[12px] leading-[18px] text-kit-muted">{LABEL[c.criterion]}</span>
            <span className={`min-w-0 break-words ${c.matched ? "" : "text-kit-muted"}`}>{c.detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ScoreRing({ fit, size = 32 }: { fit: IcpFit | undefined; size?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  if (!fit || fit.score === null)
    return (
      <span className="grid place-items-center font-label text-[13px] text-kit-dim" style={{ width: size, height: size }} title="Set an ideal customer in Connections to score leads">
        –
      </span>
    );
  const scored = fit as IcpFit & { score: number };
  const open = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    // Beside the ring: on its right, else on its left, else (a phone) under it. Kept on screen vertically; the card is
    // about 260px tall.
    const { innerWidth: w, innerHeight: h } = window;
    const right = r.right + 12;
    const left = r.left - CARD_W - 12;
    const beside = right + CARD_W + EDGE <= w ? right : left >= EDGE ? left : null;
    const lowest = Math.max(EDGE, h - 300);
    if (beside !== null) setAt({ left: beside, top: Math.max(EDGE, Math.min(r.top - 12, lowest)) });
    else setAt({ left: EDGE, top: r.bottom + EDGE <= lowest ? r.bottom + EDGE : Math.max(EDGE, r.top - 300) });
  };
  return (
    <span
      ref={ref}
      tabIndex={0}
      onMouseEnter={open}
      onMouseLeave={() => setAt(null)}
      onFocus={open}
      onBlur={() => setAt(null)}
      className={`relative inline-flex shrink-0 cursor-help rounded-full align-middle ${focusRing}`}
      aria-label={`ICP fit ${fit.score} out of 100. ${fit.reason ?? ""}`}
    >
      <FitRing score={scored.score} size={size} />
      {fit.adjust ? <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full border border-white bg-kit-accent-ink" aria-hidden /> : null}
      {at && <FitCard fit={scored} at={at} />}
    </span>
  );
}
