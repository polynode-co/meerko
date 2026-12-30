"use client";

import { MailSearch, Phone, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { actions } from "@/components/app/act";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/choice";
import type { Run } from "./leads-notes";

const { enrichEmailsBatch, findPhones } = actions;

const PER_CLICK = 25;

/**
 * Finds and verifies emails for up to 25 rows per click, in batches of 5 so the page can count up and the table
 * fills in as emails are found (each row takes a few seconds). With an ICP, it offers to spend credits on good fits
 * (70+) only, on by default.
 */
export function useFindEmails(tableId: string, scored: boolean) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [goodFitsOnly, setGoodFitsOnly] = useState(true);

  const start = async () => {
    setRunning(true);
    setRun({ state: "running", text: "Finding emails…", phoneOnly: true });
    const minScore = scored && goodFitsOnly ? 70 : undefined;
    let done = 0;
    let found = 0;
    let notFound = 0;
    let inProgress = 0;
    try {
      while (done < PER_CLICK) {
        const r = await enrichEmailsBatch(tableId, minScore, Math.min(5, PER_CLICK - done));
        if (!r.ok) {
          setRun({ state: "failed", text: r.error });
          return;
        }
        done += r.processed;
        found += r.found;
        notFound += r.notFound;
        inProgress = r.inProgress;
        const total = Math.min(PER_CLICK, done + r.remaining);
        setRun({ state: "running", text: `${done} of ${total} checked · ${found} found`, progress: { done, total } });
        router.refresh();
        if (r.outOfCredits) {
          setRun({ state: "failed", text: `Out of credits after ${done} rows: ${found} emails found` });
          return;
        }
        if (r.processed === 0 || r.remaining === 0) break;
      }
      setRun({
        state: "done",
        text:
          done === 0
            ? inProgress > 0
              ? "Another run is already finding emails for these rows"
              : minScore
                ? "No leads at 70+ fit still need an email"
                : "Every row already has an email or a result"
            : `${found} ${found === 1 ? "email" : "emails"} found, ${notFound} not found. Misses are free.`,
      });
    } catch (err) {
      setRun(null);
      throw err;
    } finally {
      setRunning(false);
    }
  };
  return { running, run, start, scored, goodFitsOnly, setGoodFitsOnly };
}
export type FindEmails = ReturnType<typeof useFindEmails>;

export const FIT_TITLE = "Only leads whose ICP fit is 70 or more";

export function EnrichButton({ emails }: { emails: FindEmails }) {
  const { running, run } = emails;
  return (
    <>
      {emails.scored && (
        <span title={FIT_TITLE} className="inline-flex">
          <Checkbox checked={emails.goodFitsOnly} disabled={running} onChange={(e) => emails.setGoodFitsOnly(e.target.checked)}>
            <span className="text-kit-muted">Fit 70+ only</span>
          </Checkbox>
        </span>
      )}
      <Button disabled={running} onClick={emails.start} className={running ? "!px-3" : ""} icon={running ? <MailSearch aria-hidden /> : <Sparkles aria-hidden />}>
        {running ? (run?.progress ? `Finding emails… ${run.progress.done}/${run.progress.total}` : "Finding emails…") : "Find & verify emails"}
      </Button>
    </>
  );
}

/** Finds phone numbers for up to 25 rows per click: 40 credits per number found, on Pro (0 on your own Icypeas key). */
export function useFindPhones(tableId: string) {
  const [running, start] = useTransition();
  const [result, setResult] = useState<Run | null>(null);
  return {
    running,
    run: running ? ({ state: "running", text: "Finding phones…", phoneOnly: true } satisfies Run) : result,
    start: () =>
      start(async () => {
        const res = await findPhones(tableId);
        if (!res.ok) setResult({ state: "failed", text: res.error });
        // Running out of credits still comes back as a result, with what was found before that.
        else setResult({ state: res.message?.startsWith("Out of credits") ? "failed" : "done", text: res.message ?? "" });
      }),
  };
}

export const PHONE_TITLE = "40 credits per number found; misses are free. Rows need a LinkedIn profile or an email";

export function PhoneButton({ running, onClick }: { running: boolean; onClick: () => void }) {
  return (
    <Button disabled={running} onClick={onClick} title={PHONE_TITLE} icon={<Phone aria-hidden />}>
      {running ? "Finding phones…" : "Find phones"}
    </Button>
  );
}
