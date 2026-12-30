"use client";

import { Info, Pause, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { actions } from "@/components/app/act";
import { SequenceEmails, type FormTable } from "@/components/app/sequence-emails";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { PageHeading } from "@/components/ui/heading";
import { Notice } from "@/components/ui/notice";
import { editDraftKey, keepDraft, readEditDraft, type DraftStep, type EditDraft } from "@/lib/sequence-draft";

const { checkSequenceEmails, setSequenceRunning, updateSequenceEmails } = actions;

export interface SavedSequence {
  id: string;
  name: string;
  status: "draft" | "active" | "paused";
  steps: DraftStep[];
  /** Names the steps. An older API doesn't send it. */
  version: string;
}

const same = (a: DraftStep[], b: DraftStep[]) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Changes the emails of a saved sequence, in the form a new one is written in. Before saving it says how many approved
 * emails will wait for approval again. Changes that aren't saved stay in this browser; if the sequence changed
 * underneath them, the person chooses which to keep.
 */
export function SequenceEditor({ workspaceId, sequence, table }: { workspaceId: string; sequence: SavedSequence; table: FormTable }) {
  const router = useRouter();
  const draftKey = editDraftKey(workspaceId, sequence.id);
  const back = `/app/sequences/${sequence.id}`;
  /** The person's own version. Null while the form shows what is saved. */
  const [mine, setMine] = useState<EditDraft | null>(null);
  // False until the browser's copy has been read, after the first render: that one has to match the server's.
  const [ready, setReady] = useState(false);
  const [restored, setRestored] = useState(false);
  const [asking, setAsking] = useState<number | "discard" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  /** Saved, and on the way back: the sequence that now arrives changed because of this, so there's nothing to ask. */
  const [saved, setSaved] = useState(false);

  const steps = mine?.steps ?? sequence.steps;
  const dirty = useMemo(() => !!mine && !same(mine.steps, sequence.steps), [mine, sequence.steps]);
  const conflict = dirty && !saved && mine!.version !== sequence.version;
  const running = sequence.status === "active";
  const blocked = running || conflict || saved;

  useEffect(() => {
    const kept = readEditDraft(workspaceId, sequence.id);
    setMine(kept);
    setRestored(!!kept);
    setReady(true);
  }, [workspaceId, sequence.id]);
  useEffect(() => {
    if (ready) keepDraft(draftKey, dirty && !saved ? mine : null);
  }, [ready, draftKey, dirty, saved, mine]);

  const change = (next: DraftStep[]) => {
    setError(null);
    setMine({ steps: next, version: dirty ? mine!.version : sequence.version });
  };
  const refused = (res: { error: string; changed?: true }) => {
    setError(res.changed ? null : res.error);
    // Brings the saved emails as they are now, and with them the question of which to keep.
    if (res.changed) router.refresh();
  };
  const save = () =>
    start(async () => {
      const res = await updateSequenceEmails(sequence.id, steps, sequence.version || undefined);
      if (!res.ok) return refused(res);
      keepDraft(draftKey, null);
      setSaved(true);
      // On a phone the button is at the end of the page, and the next one would open that far down.
      window.scrollTo({ top: 0, behavior: "instant" });
      router.push(`${back}?saved=${res.waitingAgain}`);
    });
  const askAndSave = () =>
    start(async () => {
      setError(null);
      const res = await checkSequenceEmails(sequence.id, steps, sequence.version || undefined);
      if (!res.ok) return refused(res);
      if (res.waitingAgain) setAsking(res.waitingAgain);
      else save();
    });

  const saveButton = (
    <Button variant="primary" marked full loading={pending} disabled={blocked || !dirty} onClick={askAndSave}>
      {pending ? "Saving…" : "Save emails"}
    </Button>
  );
  const cancel = (
    <ButtonLink href={back} variant="ghost">
      Back
    </ButtonLink>
  );
  const problem = error && <Notice tone="error">{error}</Notice>;

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        eyebrow={
          <>
            <Link href="/app/sequences">Sequences</Link> / <Link href={back}>{sequence.name}</Link> /
          </>
        }
        title="Edit emails"
        meta="Changes apply to every email that hasn’t gone out yet. Emails you edited for one person keep their text."
        actions={
          <div className="flex items-center gap-2 max-sm:hidden">
            {cancel}
            <span>{saveButton}</span>
          </div>
        }
      />
      <div className="contents max-sm:hidden">{problem}</div>
      {running && (
        <Notice
          title="This sequence is sending."
          action={
            <Button
              size="sm"
              icon={<Pause aria-hidden />}
              loading={pending}
              onClick={() =>
                start(async () => {
                  const res = await setSequenceRunning(sequence.id, false);
                  setError(res.ok ? null : res.error);
                })
              }
            >
              Pause sending
            </Button>
          }
        >
          Pause it to change its emails. Nothing goes out until you resume.
        </Notice>
      )}
      {conflict ? (
        <Notice
          tone="error"
          title="This sequence changed after you started editing."
          action={
            <span className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setMine({ steps, version: sequence.version })}>
                Keep my changes
              </Button>
              <Button size="sm" onClick={() => setMine(null)}>
                Use the saved emails
              </Button>
            </span>
          }
        >
          Your changes are below, and the emails saved now are under them. Choose which to go on with.
        </Notice>
      ) : (
        restored &&
        dirty && (
          <Notice
            title="Your unsaved changes are back."
            action={
              <Button size="sm" icon={<RotateCcw aria-hidden />} onClick={() => setAsking("discard")}>
                Start over
              </Button>
            }
          >
            They were kept in this browser and aren’t saved in Meerko yet.
          </Notice>
        )
      )}

      <fieldset disabled={blocked} aria-label="Emails" className="min-w-0 disabled:opacity-70">
        <SequenceEmails steps={steps} table={table} onChange={change} />
      </fieldset>
      {conflict && (
        <section aria-label="The emails saved now" className="flex flex-col gap-2.5">
          <h2 className="font-head text-[17px] leading-snug font-semibold text-kit-text">Saved now</h2>
          <fieldset disabled className="min-w-0 opacity-70">
            <SequenceEmails steps={sequence.steps} onChange={() => {}} />
          </fieldset>
        </section>
      )}

      <p className="flex items-center gap-2 text-[13px] text-kit-muted">
        <Info aria-hidden className="size-4 shrink-0" /> Every email gets a one-click unsubscribe link.
      </p>
      <div className="flex flex-col items-center gap-2 sm:hidden">
        {problem && <div className="w-full">{problem}</div>}
        {saveButton}
        {cancel}
      </div>

      {typeof asking === "number" && (
        <ConfirmDialog title="Save these emails?" confirm="Save emails" variant="primary" onClose={() => setAsking(null)} onConfirm={save}>
          {asking === 1 ? "1 email you approved gets another text, so it waits" : `${asking.toLocaleString("en")} emails you approved get another text, so they wait`} for your approval again.
        </ConfirmDialog>
      )}
      {asking === "discard" && (
        <ConfirmDialog
          title="Start over?"
          confirm="Start over"
          onClose={() => setAsking(null)}
          onConfirm={() => {
            setMine(null);
            setRestored(false);
            setError(null);
          }}
        >
          Your changes are deleted and the saved emails come back.
        </ConfirmDialog>
      )}
    </div>
  );
}
