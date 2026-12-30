"use client";

import { MailSearch, Phone, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { EnrichCost } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/choice";
import { PER_PRESS } from "@/lib/enrich-cost";
import type { Run } from "./leads-notes";
import { SpendQuestion } from "./spend-question";

const { enrichCost, enrichEmailsBatch, findPhones } = actions;

/**
 * Asks what a run costs, then `start`s it with the number of rows it may take: right away when it can't cost credits
 * (self-hosting, the workspace's own key, nobody to look up), or once the person has said yes to `question`.
 */
function useCostFirst(kind: "emails" | "phones", tableId: string, start: (rows: number) => void, onError: (error: string) => void) {
  const [asking, setAsking] = useState(false);
  const [cost, setCost] = useState<EnrichCost | null>(null);
  const go = (c: EnrichCost) => start(Math.min(PER_PRESS, c.remaining));
  const ask = async (minScore?: number) => {
    setCost(null);
    setAsking(true);
    try {
      const res = await enrichCost(tableId, { phones: kind === "phones", minScore });
      if (!res.ok) onError(res.error);
      else if (res.cost.maxCredits === 0) go(res.cost);
      else setCost(res.cost);
    } finally {
      setAsking(false);
    }
  };
  const close = () => setCost(null);
  const question = cost && <SpendQuestion kind={kind} cost={cost} onConfirm={() => (close(), go(cost))} onCancel={close} />;
  return { asking, ask, close, question };
}

/**
 * Finds and verifies emails for up to 25 rows per press, after saying what that costs, in batches of 5 so the page can count up and the table
 * fills in as emails are found (each row takes a few seconds). With an ICP, it offers to spend credits on good fits
 * (70+) only, on by default.
 */
export function useFindEmails(tableId: string, scored: boolean) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [goodFitsOnly, setGoodFitsOnly] = useState(true);

  const minScore = scored && goodFitsOnly ? 70 : undefined;

  const start = async (rows: number) => {
    // Never more rows than were priced. With none, one look still says why there's nothing to do.
    const most = Math.max(1, rows);
    setRunning(true);
    setRun({ state: "running", text: "Finding emails…", phoneOnly: true });
    let done = 0;
    let found = 0;
    let notFound = 0;
    let inProgress = 0;
    try {
      while (done < most) {
        const r = await enrichEmailsBatch(tableId, minScore, Math.min(5, most - done));
        if (!r.ok) {
          setRun({ state: "failed", text: r.error });
          return;
        }
        done += r.processed;
        found += r.found;
        notFound += r.notFound;
        inProgress = r.inProgress;
        const total = Math.min(most, done + r.remaining);
        setRun({ state: "running", text: `${done} of ${total} checked · ${found} found`, progress: { done, total } });
        router.refresh();
        if (r.outOfCredits) {
          setRun({ state: "failed", text: `Out of credits after ${done} ${done === 1 ? "row" : "rows"}: ${found} ${found === 1 ? "email" : "emails"} found`, buy: r.canBuy });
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
  const cost = useCostFirst("emails", tableId, start, (text) => setRun({ state: "failed", text }));
  return {
    running: running || cost.asking,
    run,
    question: cost.question,
    ask: () => {
      setRun(null);
      return cost.ask(minScore);
    },
    scored,
    goodFitsOnly,
    // The answer was for the other choice.
    setGoodFitsOnly: (on: boolean) => {
      cost.close();
      setGoodFitsOnly(on);
    },
  };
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
      <Button disabled={running} onClick={emails.ask} className={running ? "!px-3" : ""} icon={running ? <MailSearch aria-hidden /> : <Sparkles aria-hidden />}>
        {running && run ? (run.progress ? `Finding emails… ${run.progress.done}/${run.progress.total}` : "Finding emails…") : "Find & verify emails"}
      </Button>
    </>
  );
}

/** Finds phone numbers for up to 25 rows per press, on Pro, after saying what that costs. */
export function useFindPhones(tableId: string) {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<Run | null>(null);
  const start = async (rows: number) => {
    setRunning(true);
    try {
      const res = await findPhones(tableId, Math.max(1, rows));
      // Running out of credits still comes back as a result, with what was found before that.
      if (!res.ok) setResult({ state: "failed", text: res.error });
      else setResult({ state: res.outOfCredits ? "failed" : "done", text: res.message ?? "", buy: res.canBuy });
    } finally {
      setRunning(false);
    }
  };
  const cost = useCostFirst("phones", tableId, start, (text) => setResult({ state: "failed", text }));
  return {
    running: running || cost.asking,
    run: running ? ({ state: "running", text: "Finding phones…", phoneOnly: true } satisfies Run) : result,
    question: cost.question,
    ask: () => {
      setResult(null);
      return cost.ask();
    },
  };
}

export const PHONE_TITLE = "Rows need a LinkedIn profile or an email";

export function PhoneButton({ running, finding, onClick }: { running: boolean; finding: boolean; onClick: () => void }) {
  return (
    <Button disabled={running} onClick={onClick} title={PHONE_TITLE} icon={<Phone aria-hidden />}>
      {finding ? "Finding phones…" : "Find phones"}
    </Button>
  );
}
