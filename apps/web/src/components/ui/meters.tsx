import Link from "next/link";
import type { ReactNode } from "react";
import { focusRing } from "./button";

/** The fit score's ring: yellow from 40, grey below, drawn as far round as the score. */
export function FitRing({ score, size = 32 }: { score: number; size?: number }) {
  const stroke = 3;
  const radius = (size - stroke) / 2;
  const round = 2 * Math.PI * radius;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center align-middle" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="#fff" stroke="var(--color-kit-line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={score >= 40 ? "var(--color-kit-accent)" : "var(--color-kit-dim)"}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(Math.min(100, Math.max(0, score)) / 100) * round} ${round}`}
        />
      </svg>
      <span className="absolute font-label text-[11px] text-kit-text tabular-nums">{score}</span>
    </span>
  );
}

/** What's left of the workspace's credits, on a bar that is full at `full`. A null balance means it runs on its own provider keys. */
export function CreditsMeter({ balance, full = 1000, href }: { balance: number | null; full?: number; href?: string }) {
  const body: ReactNode = (
    <>
      <span className="flex items-center justify-between gap-3">
        <span className="font-label text-[12px] tracking-[1px] text-kit-muted uppercase">Credits</span>
        <span className="font-label text-[13px] font-medium text-kit-text">{balance === null ? "your keys" : balance.toLocaleString("en")}</span>
      </span>
      {balance !== null && (
        <span className="h-1 overflow-hidden rounded-full bg-kit-soft">
          <span className="block h-full bg-kit-accent" style={{ width: `${Math.min(100, Math.max(0, (balance / full) * 100))}%` }} />
        </span>
      )}
    </>
  );
  const box = "flex w-full flex-col gap-2 rounded-kit border border-kit-line bg-white p-3";
  return href ? (
    <Link href={href} className={`${box} transition-colors hover:border-kit-dim ${focusRing}`}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}
