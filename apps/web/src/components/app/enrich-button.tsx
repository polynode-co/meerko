"use client";

import { MailSearch, Phone } from "lucide-react";
import { useState, useTransition } from "react";
import { enrichEmailsBatch, findPhones, type ActionResult } from "@/app/app/actions";
import { useRouter } from "next/navigation";
import { buttonClass, monoLabel } from "./ui";

const PER_CLICK = 25;

/**
 * Finds and verifies emails for up to 25 rows per click, in batches of 5 so the button can count up and the table
 * fills in as emails are found (each row takes a few seconds). With an ICP, it offers to spend credits on good fits
 * (70+) only, on by default.
 */
export function EnrichButton({ tableId, scored = false }: { tableId: string; scored?: boolean }) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; found: number } | null>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [goodFitsOnly, setGoodFitsOnly] = useState(true);

  const run = async () => {
    setRunning(true);
    setResult(null);
    const minScore = scored && goodFitsOnly ? 70 : undefined;
    let done = 0;
    let found = 0;
    let notFound = 0;
    let total = PER_CLICK;
    let inProgress = 0;
    try {
      while (done < PER_CLICK) {
        const r = await enrichEmailsBatch(tableId, minScore, Math.min(5, PER_CLICK - done));
        if (!r.ok) {
          setResult({ ok: false, error: r.error });
          return;
        }
        done += r.processed;
        found += r.found;
        notFound += r.notFound;
        inProgress = r.inProgress;
        total = Math.min(PER_CLICK, done + r.remaining);
        setProgress({ done, total, found });
        router.refresh();
        if (r.outOfCredits) {
          setResult({ ok: false, error: `Out of credits after ${done} rows: ${found} emails found` });
          return;
        }
        if (r.processed === 0 || r.remaining === 0) break;
      }
      setResult({
        ok: true,
        message:
          done === 0
            ? inProgress > 0
              ? "Another run is already finding emails for these rows"
              : minScore
                ? "No leads at 70+ fit still need an email"
                : "Every row already has an email or a result"
            : `${found} ${found === 1 ? "email" : "emails"} found, ${notFound} not found. Misses are free.`,
      });
    } finally {
      setRunning(false);
      setProgress(null);
    }
  };

  return (
    <div className="flex items-center gap-3">
      {(progress || result) && (
        <span role="status" aria-live="polite" className={`max-w-xs text-[12.5px] ${result && !result.ok ? "text-ws-red" : progress ? "text-lk-fg" : "text-lk-muted"}`}>
          {progress ? `${progress.done} of ${progress.total} checked · ${progress.found} found` : result?.ok ? result.message : result?.error}
        </span>
      )}
      {scored && (
        <label className={`flex cursor-pointer items-center gap-2 ${monoLabel} !text-lk-muted`} title="Only leads whose ICP fit is 70 or more">
          <input type="checkbox" checked={goodFitsOnly} disabled={running} onChange={(e) => setGoodFitsOnly(e.target.checked)} className="size-3.5 accent-lk-fg" />
          Fit 70+ only
        </label>
      )}
      <button disabled={running} onClick={run} className={buttonClass("secondary")}>
        <MailSearch className={running ? "animate-pulse text-ws-acc-ink" : ""} />
        {running ? (progress ? `Finding emails… ${progress.done}/${progress.total}` : "Finding emails…") : "Find & verify emails"}
      </button>
    </div>
  );
}

/** Finds phone numbers for up to 25 rows per click: 40 credits per number found, on Pro (0 on your own Icypeas key). */
export function PhoneButton({ tableId }: { tableId: string }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  return (
    <div className="flex items-center gap-3">
      {result && (
        <span role="status" className={`max-w-xs text-[12.5px] ${result.ok ? "text-lk-muted" : "text-ws-red"}`}>
          {result.ok ? result.message : result.error}
        </span>
      )}
      <button
        disabled={pending}
        onClick={() => start(async () => setResult(await findPhones(tableId)))}
        className={buttonClass("ghost")}
        title="40 credits per number found; misses are free. Rows need a LinkedIn profile or an email"
      >
        <Phone />
        {pending ? "Finding phones…" : "Find phones"}
      </button>
    </div>
  );
}
