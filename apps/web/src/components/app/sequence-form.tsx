"use client";

import { Hourglass, Info, Plus, Trash2, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { actions } from "@/components/app/act";
import { useFindEmails } from "@/components/app/enrich-button";
import { RunLine } from "@/components/app/leads-notes";
import { EmailChip } from "@/components/app/outreach-chips";
import { Button, ButtonLink, focusRing, IconButton } from "@/components/ui/button";
import { Card, CardHead } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Checkbox } from "@/components/ui/choice";
import { fieldClass, hintClass, labelClass, Select, Textarea, TextInput } from "@/components/ui/field";
import { PageHeading } from "@/components/ui/heading";
import { Notice } from "@/components/ui/notice";

const { createSequence } = actions;

type Step = { subject: string; body: string; delay_days: number };
export type FormTable = { id: string; name: string; rowCount: number; columns: { key: string; name: string }[] };
export type FormMailbox = { id: string; email: string; status: string };

// The greeting a new email starts with: by first name only when the table has one (a companies-only table doesn't).
const greeting = (table?: FormTable) => (table?.columns.some((c) => c.key === "first_name") ? "Hi {{first_name}},\n\n" : "Hi,\n\n");
// Columns that aren't for writing with: enrichment verdicts and internal identifiers.
const NOT_PLACEHOLDERS = /^(email_certainty|email_verification|phone_type|phone_verification)$|(^|_)(urn|uuid)$/;
const VAR_RE = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
const varsIn = (text: string) => [...new Set([...text.matchAll(VAR_RE)].map((m) => m[1]!))];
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

/** Days, 1 to 60. It can be empty while someone types; left empty, it goes back to the last number. */
function DaysInput({ value, onChange, label }: { value: number; onChange: (days: number) => void; label: string }) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <input
      type="number"
      min={1}
      max={60}
      value={typed ?? value}
      onChange={(e) => {
        setTyped(e.target.value);
        const days = Math.round(Number(e.target.value));
        if (e.target.value && days >= 1) onChange(Math.min(60, days));
      }}
      onBlur={() => setTyped(null)}
      aria-label={label}
      className={`${fieldClass} !min-h-9 !w-[62px] shrink-0 !px-2 !py-1 text-center`}
    />
  );
}

/**
 * Writes a draft sequence: who it goes to (a table), who it comes from (a mailbox pool) and the emails.
 * Saving sends nothing; the sequence page then enrolls people and starts it. Renders the page header too, since its
 * save button sits there (at the end of the page on a phone).
 */
export function SequenceForm({ tables, mailboxes, defaultTableId }: { tables: FormTable[]; mailboxes: FormMailbox[]; defaultTableId?: string }) {
  const [name, setName] = useState("");
  const [tableId, setTableId] = useState(defaultTableId ?? tables[0]?.id ?? "");
  const [mailboxIds, setMailboxIds] = useState(() => mailboxes.filter((m) => m.status === "active").slice(0, 1).map((m) => m.id));
  const [steps, setSteps] = useState<Step[]>(() => [{ subject: "", body: greeting(tables.find((t) => t.id === tableId)), delay_days: 0 }]);
  const [startHour, setStartHour] = useState(9);
  const [endHour, setEndHour] = useState(17);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // The box a placeholder chip is inserted into: the last subject or body the user was in.
  const focused = useRef<{ step: number; key: "subject" | "body"; el: HTMLInputElement | HTMLTextAreaElement } | null>(null);

  const table = tables.find((t) => t.id === tableId);
  const placeholders = useMemo(() => table?.columns.map((c) => c.key).filter((k) => !NOT_PLACEHOLDERS.test(k)) ?? [], [table]);
  const columnKeys = useMemo(() => new Set(table?.columns.map((c) => c.key)), [table]);
  const people = !!table && (columnKeys.has("first_name") || columnKeys.has("last_name"));
  const unknownIn = (text: string) => varsIn(text).filter((v) => !columnKeys.has(v));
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

  const update = (i: number, patch: Partial<Step>) => setSteps((all) => all.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const insert = (key: string) => {
    const f = focused.current;
    if (!f) return;
    const value = f.el.value;
    const at = f.el.selectionStart ?? value.length;
    const token = `{{${key}}}`;
    update(f.step, { [f.key]: value.slice(0, at) + token + value.slice(f.el.selectionEnd ?? at) });
    requestAnimationFrame(() => {
      f.el.focus();
      f.el.setSelectionRange(at + token.length, at + token.length);
    });
  };
  const track = (step: number, key: "subject" | "body") => (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    focused.current = { step, key, el: e.currentTarget };
  };

  const submit = () =>
    start(async () => {
      const res = await createSequence({ name, tableId, mailboxIds, steps, timezone, windowStartHour: startHour, windowEndHour: endHour });
      // Success redirects to the new sequence, so only a refusal comes back.
      if (res && !res.ok) setError(res.error);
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

        <Card>
          <CardHead title="Emails">
            <span className="text-[13px] text-kit-muted">
              {steps.length} {steps.length === 1 ? "email" : "emails"}
            </span>
          </CardHead>
          {placeholders.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-kit-line bg-kit-head px-4 py-2.5 sm:px-[18px]">
              <span className="pr-1.5 text-[13px] break-words text-kit-muted max-sm:w-full" title="Filled in per person. Click one to add it where you're typing.">
                From {table?.name}
              </span>
              {placeholders.map((key) => (
                <button
                  key={key}
                  type="button"
                  // Keep the focus (and the cursor) in the box being edited.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insert(key)}
                  className={`max-w-full rounded-kit-sm border border-kit-line-strong bg-white px-2 py-[3px] font-label text-[13px] [overflow-wrap:anywhere] text-kit-info transition-colors hover:border-kit-info ${focusRing}`}
                >
                  {`{{${key}}}`}
                </button>
              ))}
            </div>
          )}

          {steps.map((s, i) => {
            const unknown = table ? unknownIn(`${s.subject}\n${s.body}`) : [];
            return (
              <div key={i}>
                {i > 0 && (
                  <div className="flex items-center gap-2.5 border-b border-kit-line bg-kit-head px-4 py-2 text-[14px] text-kit-text sm:px-[18px]">
                    <Hourglass aria-hidden className="size-4 shrink-0 text-kit-muted" />
                    If no reply after
                    <DaysInput value={s.delay_days} onChange={(delay_days) => update(i, { delay_days })} label={`Days before email ${i + 1}`} />
                    days
                    <IconButton label={`Remove email ${i + 1}`} icon={<Trash2 aria-hidden />} onClick={() => setSteps((all) => all.filter((_, j) => j !== i))} className="ml-auto" />
                  </div>
                )}
                <div className="flex flex-col gap-3 border-b border-kit-line px-4 py-4 sm:px-[18px]">
                  <span className="flex flex-wrap items-center gap-2.5 text-[13px] text-kit-muted">
                    <EmailChip n={i + 1} />
                    {i === 0 ? "first email" : "follow-up, same thread"}
                  </span>
                  {i === 0 && <TextInput label="Subject" value={s.subject} onChange={(e) => update(i, { subject: e.target.value })} onFocus={track(i, "subject")} />}
                  <Textarea
                    label="Text"
                    value={s.body}
                    onChange={(e) => update(i, { body: e.target.value })}
                    onFocus={track(i, "body")}
                    rows={i === 0 ? 7 : 5}
                    aria-label={`Text of email ${i + 1}`}
                    className="resize-y"
                  />
                  {table && unknown.length > 0 && (
                    <p role="alert" className="flex items-start gap-2 text-[14px] leading-5 text-kit-danger">
                      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                      <span className="min-w-0 break-words">
                        {unknown.map((v) => `{{${v}}}`).join(", ")} {unknown.length === 1 ? "isn't a column" : "aren't columns"} in {table.name}, so everyone would be
                        skipped. Use one of the placeholders above, or remove it.
                      </span>
                    </p>
                  )}
                </div>
              </div>
            );
          })}

          {steps.length < 10 && (
            <button
              type="button"
              onClick={() => setSteps((all) => [...all, { subject: "", body: greeting(table), delay_days: 3 }])}
              className={`flex h-12 w-full items-center justify-center gap-2 px-4 text-[14px] font-semibold text-kit-text transition-colors hover:bg-kit-surface focus-visible:!outline-offset-[-3px] ${focusRing}`}
            >
              <Plus aria-hidden className="size-4" /> Add a follow-up
            </button>
          )}
        </Card>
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
