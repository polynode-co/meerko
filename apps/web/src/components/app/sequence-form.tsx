"use client";

import { Info, RotateCcw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { actions } from "@/components/app/act";
import { useFindEmails } from "@/components/app/enrich-button";
import { RunLine } from "@/components/app/leads-notes";
import { greeting, SequenceEmails, type FormTable } from "@/components/app/sequence-emails";
import { Button, ButtonLink, focusRing } from "@/components/ui/button";
import { Card, CardHead } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Checkbox } from "@/components/ui/choice";
import { ConfirmDialog } from "@/components/ui/dialog";
import { hintClass, labelClass, Select, TextInput } from "@/components/ui/field";
import { PageHeading } from "@/components/ui/heading";
import { Notice } from "@/components/ui/notice";
import { keepDraft, newDraftKey, readNewDraft, type DraftStep, type NewDraft } from "@/lib/sequence-draft";

const { createSequence } = actions;

export type FormMailbox = { id: string; email: string; status: string };

const HOURS = Array.from({ length: 25 }, (_, h) => h);

/**
 * For a table nobody has looked up emails for: finds them from here, so what's written in the form stays. The notice
 * goes once the table has an email column; what came of the search stays.
 */
function NoEmails({ table, people }: { table: FormTable; people: boolean }) {
  const emails = useFindEmails(table.id, false);
  const missing = !table.columns.some((c) => c.key === "email");
  const action = `rounded-sm font-semibold underline underline-offset-2 disabled:opacity-50 ${focusRing}`;
  return (
    <>
      {missing && (
        <Notice icon={TriangleAlert}>
          <span className="font-semibold">Nobody to email yet.</span> {table.name} has no email column, so starting this sequence would send nothing.{" "}
          {people ? (
            <button type="button" disabled={emails.running} onClick={emails.ask} className={action}>
              Find their emails
            </button>
          ) : (
            <Link href="/app/leads/find" className={action}>
              Find people at these companies
            </Link>
          )}
        </Notice>
      )}
      {emails.question}
      <RunLine run={emails.run && { ...emails.run, phoneOnly: false }} />
    </>
  );
}

/**
 * Writes a draft sequence: who it goes to (a table), who it comes from (a mailbox pool) and the emails.
 * Saving sends nothing; the sequence page then enrolls people and starts it. Renders the page header too, since its
 * save button sits there (at the end of the page on a phone). What isn't saved yet stays in this browser, so leaving the
 * page doesn't lose it.
 */
export function SequenceForm({ workspaceId, tables, mailboxes, defaultTableId }: { workspaceId: string; tables: FormTable[]; mailboxes: FormMailbox[]; defaultTableId?: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [tableId, setTableId] = useState(defaultTableId ?? tables[0]?.id ?? "");
  const [mailboxIds, setMailboxIds] = useState(() => mailboxes.filter((m) => m.status === "active").slice(0, 1).map((m) => m.id));
  const [steps, setSteps] = useState<DraftStep[]>(() => [{ subject: "", body: greeting(tables.find((t) => t.id === tableId)), delay_days: 0 }]);
  const [startHour, setStartHour] = useState(9);
  const [endHour, setEndHour] = useState(17);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const table = tables.find((t) => t.id === tableId);
  const columnKeys = useMemo(() => new Set(table?.columns.map((c) => c.key)), [table]);
  const people = !!table && (columnKeys.has("first_name") || columnKeys.has("last_name"));
  // Switching tables swaps an untouched greeting for the new table's.
  const chooseTable = (id: string) => {
    const before = greeting(table);
    const after = greeting(tables.find((t) => t.id === id));
    setSteps((all) => all.map((s) => (s.body === before ? { ...s, body: after } : s)));
    setTableId(id);
  };
  // The browser's time zone; set after hydration, since the server renders in its own (UTC on Cloud Run).
  const [timezone, setTimezone] = useState("UTC");
  useEffect(() => setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone), []);

  const draftKey = newDraftKey(workspaceId);
  const draft: NewDraft = { name, tableId, mailboxIds, steps, startHour, endHour };
  const written = JSON.stringify(draft);
  /** The form as it opens, before anyone writes in it. */
  const [blank] = useState(draft);
  // Null until the browser's copy has been read, after the first render: that one has to match the server's.
  const [restored, setRestored] = useState<boolean | null>(null);
  const [startingOver, setStartingOver] = useState(false);
  const fill = (d: NewDraft) => {
    setName(d.name);
    setTableId(d.tableId);
    setMailboxIds(d.mailboxIds);
    setSteps(d.steps);
    setStartHour(d.startHour);
    setEndHour(d.endHour);
  };
  useEffect(() => {
    const kept = readNewDraft(workspaceId);
    // A table or a mailbox may be gone since.
    if (kept) fill({ ...kept, tableId: tables.some((t) => t.id === kept.tableId) ? kept.tableId : blank.tableId, mailboxIds: kept.mailboxIds.filter((id) => mailboxes.some((m) => m.id === id)) });
    setRestored(!!kept);
    // Once, as the page opens: a later answer from the server must not put an old copy over what's being written.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId]);
  useEffect(() => {
    if (restored !== null) keepDraft(draftKey, written === JSON.stringify(blank) ? null : (JSON.parse(written) as NewDraft));
  }, [restored, draftKey, written, blank]);

  const submit = () =>
    start(async () => {
      const res = await createSequence({ name, tableId, mailboxIds, steps, timezone, windowStartHour: startHour, windowEndHour: endHour });
      if (!res.ok) return setError(res.error);
      keepDraft(draftKey, null);
      // On a phone the button is at the end of the page, and the next one would open that far down.
      window.scrollTo({ top: 0, behavior: "instant" });
      router.push(`/app/sequences/${res.id}`);
    });
  const save = (
    <Button variant="primary" marked full loading={pending} onClick={submit}>
      {pending ? "Saving…" : "Save as draft"}
    </Button>
  );
  const cancel = (
    <ButtonLink href="/app/sequences" variant="ghost">
      Cancel
    </ButtonLink>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        eyebrow={
          <>
            <Link href="/app/sequences">Sequences</Link> /
          </>
        }
        title="New sequence"
        meta="Saved as a draft · nothing sends until you start it"
        actions={
          <div className="flex items-center gap-2 max-sm:hidden">
            {cancel}
            <span>{save}</span>
          </div>
        }
      />
      {error && (
        <Notice tone="error" className="max-sm:hidden">
          {error}
        </Notice>
      )}
      {restored && (
        <Notice
          title="Your unsaved sequence is back."
          action={
            <Button size="sm" icon={<RotateCcw aria-hidden />} onClick={() => setStartingOver(true)}>
              Start over
            </Button>
          }
        >
          It was kept in this browser and nothing is saved in Meerko yet.
        </Notice>
      )}
      {startingOver && (
        <ConfirmDialog
          title="Start over?"
          confirm="Start over"
          onClose={() => setStartingOver(false)}
          onConfirm={() => {
            fill(blank);
            setRestored(false);
            setError(null);
          }}
        >
          What you wrote here is deleted.
        </ConfirmDialog>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card>
          <CardHead title="Setup" />
          <div className="flex flex-col gap-5 px-4 py-[18px] sm:px-[18px]">
            <TextInput label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Fintech CTOs, October" />
            <Select label="Send to the people in" value={tableId} onChange={(e) => chooseTable(e.target.value)}>
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} · {t.rowCount.toLocaleString("en")} {t.rowCount === 1 ? "row" : "rows"}
                </option>
              ))}
            </Select>
            {table && <NoEmails key={table.id} table={table} people={people} />}
            {/* min-w-0: a fieldset is as wide as its content by default, so a long address would spill out of the card. */}
            <fieldset className="flex min-w-0 flex-col gap-2.5">
              <legend className={`${labelClass} pb-2`}>Send from</legend>
              {mailboxes.map((m) => (
                <div key={m.id} className="flex min-h-[26px] items-center justify-between gap-2.5">
                  <Checkbox checked={mailboxIds.includes(m.id)} onChange={(e) => setMailboxIds((ids) => (e.target.checked ? [...ids, m.id] : ids.filter((x) => x !== m.id)))}>
                    <span className={`break-words [overflow-wrap:anywhere] ${m.status === "active" ? "" : "text-kit-muted"}`}>{m.email}</span>
                  </Checkbox>
                  {m.status !== "active" && (
                    <Chip tone="danger" icon={TriangleAlert}>
                      reconnect
                    </Chip>
                  )}
                </div>
              ))}
              <span className={hintClass}>Each person keeps one mailbox for every email.</span>
            </fieldset>
            <fieldset className="flex min-w-0 flex-col gap-2">
              <legend className={`${labelClass} pb-2`}>Sending hours</legend>
              <div className="flex flex-wrap items-center gap-2 text-[14px] text-kit-text">
                <span>Weekdays</span>
                <Select value={startHour} onChange={(e) => setStartHour(Number(e.target.value))} aria-label="From" wrapClassName="!w-[98px]">
                  {HOURS.slice(0, 24).map((h) => (
                    <option key={h} value={h}>
                      {h}:00
                    </option>
                  ))}
                </Select>
                <span>to</span>
                <Select value={endHour} onChange={(e) => setEndHour(Number(e.target.value))} aria-label="To" wrapClassName="!w-[98px]">
                  {HOURS.slice(1).map((h) => (
                    <option key={h} value={h}>
                      {h}:00
                    </option>
                  ))}
                </Select>
              </div>
              <span className={hintClass}>{timezone}</span>
            </fieldset>
          </div>
        </Card>

        <SequenceEmails steps={steps} table={table} onChange={setSteps} />
      </div>

      <p className="flex items-center gap-2 text-[13px] text-kit-muted">
        <Info aria-hidden className="size-4 shrink-0" /> Every email gets a one-click unsubscribe link.
      </p>
      <div className="flex flex-col items-center gap-2 sm:hidden">
        {error && (
          <Notice tone="error" className="w-full">
            {error}
          </Notice>
        )}
        {save}
        {cancel}
      </div>
    </div>
  );
}
