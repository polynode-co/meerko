"use client";

import { Hourglass, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { EmailChip } from "@/components/app/outreach-chips";
import { focusRing, IconButton } from "@/components/ui/button";
import { Card, CardHead } from "@/components/ui/card";
import { fieldClass, Textarea, TextInput } from "@/components/ui/field";
import type { DraftStep } from "@/lib/sequence-draft";

export type FormTable = { id: string; name: string; rowCount: number; columns: { key: string; name: string }[] };

// The greeting a new email starts with: by first name only when the table has one (a companies-only table doesn't).
export const greeting = (table?: FormTable) => (table?.columns.some((c) => c.key === "first_name") ? "Hi {{first_name}},\n\n" : "Hi,\n\n");
// Columns that aren't for writing with: enrichment verdicts and internal identifiers.
const NOT_PLACEHOLDERS = /^(email_certainty|email_verification|phone_type|phone_verification)$|(^|_)(urn|uuid)$/;
const VAR_RE = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
const varsIn = (text: string) => [...new Set([...text.matchAll(VAR_RE)].map((m) => m[1]!))];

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

/** The emails of a sequence, with the table's columns to put in them. A new sequence and a saved one are written here. */
export function SequenceEmails({ steps, table, onChange }: { steps: DraftStep[]; table?: FormTable; onChange: (steps: DraftStep[]) => void }) {
  // The box a placeholder chip is inserted into: the last subject or body the user was in.
  const focused = useRef<{ step: number; key: "subject" | "body"; el: HTMLInputElement | HTMLTextAreaElement } | null>(null);
  const placeholders = useMemo(() => table?.columns.map((c) => c.key).filter((k) => !NOT_PLACEHOLDERS.test(k)) ?? [], [table]);
  const columnKeys = useMemo(() => new Set(table?.columns.map((c) => c.key)), [table]);
  const unknownIn = (text: string) => varsIn(text).filter((v) => !columnKeys.has(v));
  const update = (i: number, patch: Partial<DraftStep>) => onChange(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)));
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

  return (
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
                <IconButton label={`Remove email ${i + 1}`} icon={<Trash2 aria-hidden />} onClick={() => onChange(steps.filter((_, j) => j !== i))} className="ml-auto" />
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
          onClick={() => onChange([...steps, { subject: "", body: greeting(table), delay_days: 3 }])}
          className={`flex h-12 w-full items-center justify-center gap-2 px-4 text-[14px] font-semibold text-kit-text transition-colors hover:bg-kit-surface focus-visible:!outline-offset-[-3px] ${focusRing}`}
        >
          <Plus aria-hidden className="size-4" /> Add a follow-up
        </button>
      )}
    </Card>
  );
}
