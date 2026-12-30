"use client";

import { Ban, Check, CheckCheck, Pencil, Undo2 } from "lucide-react";
import { Fragment, useState, useTransition } from "react";
import type { ApproveEmails, PendingEmail } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { EmailChip } from "@/components/app/outreach-chips";
import { Button } from "@/components/ui/button";
import { Chip, StatusChip } from "@/components/ui/chip";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Textarea, TextInput } from "@/components/ui/field";
import { Outcome } from "@/components/ui/notice";

const { approveEmails, editEmail, refuseEmail, restoreEmail } = actions;

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/**
 * Sequence emails waiting for the person's approval, each as the lead will get it. Approving one lets it go when due.
 * `total` and `asOf` come from the same answer as `emails`: "Approve all" covers what was waiting then, nothing later.
 * Each email carries the version of the text it shows, so a text changed since isn't approved unread.
 * Each one can also be edited for that person, or not sent at all: that stops them in this sequence, and can be undone.
 * `names`: the lead's name by enrollment. `quiet`: another button is the screen's main action.
 */
export function PendingEmails({ sequenceId, emails, total, asOf, names = {}, quiet = false }: { sequenceId: string; emails: PendingEmail[]; total: number; asOf: string | null; names?: Record<string, string>; quiet?: boolean }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; text: string; undo?: string; at?: number }>();
  // `at`: the place in the list it is about. It shows there, since the top can be far off the screen on a phone.
  /** The email being edited, as it was when it was opened. */
  const [editing, setEditing] = useState<PendingEmail | null>(null);
  const [asking, setAsking] = useState(false);
  const n = (x: number) => x.toLocaleString("en");
  const only = (list: PendingEmail[]) => ({ emails: list.map(({ enrollment_id, step, text_version }) => ({ enrollment_id, step, text_version })) });
  const act = (input: ApproveEmails, at?: number) =>
    start(async () => {
      const res = await approveEmails(input);
      setResult(res.ok ? { ok: true, text: res.message ?? "Approved", at } : { ok: false, text: res.error, at });
    });
  const dontSend = (e: PendingEmail, who: string, at: number) =>
    start(async () => {
      const res = await refuseEmail(e.enrollment_id, e.step);
      setResult(res.ok ? { ok: true, text: `Not sending to ${who}. They get no more emails from this sequence.`, undo: e.enrollment_id, at } : { ok: false, text: res.error, at });
    });
  const undo = (enrollmentId: string, at?: number) =>
    start(async () => {
      const res = await restoreEmail(enrollmentId);
      setResult(res.ok ? { ok: true, text: res.message ?? "Undone", at } : { ok: false, text: res.error, undo: enrollmentId, at });
    });
  // Gone from the list while it was open: it went out, or someone else dealt with it. What was typed stays to copy.
  const orphan = editing && !emails.some((e) => e.enrollment_id === editing.enrollment_id) ? editing : null;
  const rows = orphan ? [orphan, ...emails] : emails;
  const outcome = result && (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-kit-line px-4 py-2.5 last:border-0">
      <Outcome ok={result.ok}>{result.text}</Outcome>
      {result.undo && (
        <Button size="sm" icon={<Undo2 aria-hidden />} disabled={pending} onClick={() => undo(result.undo!, result.at)}>
          Undo
        </Button>
      )}
    </div>
  );
  if (!rows.length) return outcome ? <section id="approval" aria-label="Approval" className="rounded-kit-lg border border-kit-line bg-white">{outcome}</section> : null;

  return (
    <section id="approval" aria-labelledby="approval-title" className="min-w-0 overflow-hidden rounded-kit-lg border-2 border-kit-accent bg-white">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3 border-b border-kit-line bg-kit-accent-soft px-4 py-3">
        <span className="[&>span]:bg-white">
          <StatusChip status="waiting for approval" />
        </span>
        <div className="flex min-w-0 flex-1 basis-72 flex-col gap-0.5">
          <h2 id="approval-title" className="font-head text-[17px] leading-snug font-semibold text-kit-text">
            Waiting for your approval · {n(total)}
          </h2>
          <p className="text-[14px] leading-5 text-kit-text">Nothing is sent until you approve. Approved emails go when due; each follow-up waits again.</p>
        </div>
        <span className="w-full sm:w-auto">
          <Button variant={quiet ? "outline" : "primary"} marked={!quiet} full icon={<CheckCheck aria-hidden />} loading={pending} disabled={!!editing} title={editing ? "Save or cancel the email you’re editing first" : undefined} onClick={() => (total > emails.length ? setAsking(true) : act(only(emails)))}>
            {pending ? "Approving…" : `Approve all ${n(total)}`}
          </Button>
        </span>
      </div>
      {asking && (
        <ConfirmDialog
          title={`Approve all ${n(total)}?`}
          confirm={`Approve all ${n(total)}`}
          variant="primary"
          onClose={() => setAsking(false)}
          // Without a time to go by, only what is on the screen.
          onConfirm={() => act(asOf ? { sequenceId, asOf, total, textVersion: emails[0]?.text_version } : only(emails))}
        >
          You have seen {n(emails.length)} of them. Emails that start waiting after you opened this page are not included.
        </ConfirmDialog>
      )}
      {result?.at === undefined && outcome}
      {rows.map((e, i) => {
        const name = names[e.enrollment_id];
        return (
          <Fragment key={e.enrollment_id}>
            {result?.at === i && outcome}
            <div className="grid gap-x-6 gap-y-2.5 border-b border-kit-line px-4 py-4 last:border-0 md:grid-cols-[206px_minmax(0,1fr)_auto]">
              <span className="flex min-w-0 items-start gap-2.5">
                <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-kit-soft text-[12px] font-semibold text-kit-muted uppercase">
                  {name
                    ? name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((w) => w[0])
                        .join("")
                    : e.to.slice(0, 2)}
                </span>
                <span className={`flex min-w-0 flex-col ${name ? "" : "pt-1.5"}`}>
                  {name && <span className="truncate text-[14px] font-medium text-kit-text">{name}</span>}
                  <span title={e.to} className={`truncate text-[13px] ${name ? "text-kit-muted" : "text-kit-text"}`}>
                    {e.to}
                  </span>
                </span>
              </span>
              <span className="flex min-w-0 flex-col gap-1.5">
                <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <EmailChip n={e.step} />
                  {e.edited && (
                    <Chip tone="outline" icon={Pencil}>
                      edited
                    </Chip>
                  )}
                  {e.send_at && <span className="font-label text-[12px] text-kit-muted">due {when(e.send_at)}</span>}
                </span>
                {editing?.enrollment_id === e.enrollment_id ? (
                  <EditOne
                    email={editing}
                    who={name || e.to}
                    onDone={(text) => {
                      setEditing(null);
                      if (text) setResult({ ok: true, text, at: i });
                    }}
                  />
                ) : (
                  <>
                    <span className="text-[14px] font-semibold break-words text-kit-text">{e.subject}</span>
                    <span className="text-[14px] leading-[1.5] break-words whitespace-pre-line text-kit-muted">{e.body}</span>
                  </>
                )}
              </span>
              {editing?.enrollment_id !== e.enrollment_id && (
                <span className="flex flex-wrap gap-2 md:w-[112px] md:flex-col">
                  <Button size="sm" icon={<Check aria-hidden />} disabled={pending} aria-label={`Approve the email to ${name || e.to}`} onClick={() => act(only([e]), i)} className="max-md:!h-10 max-md:w-full">
                    Approve
                  </Button>
                  <Button size="sm" variant="ghost" icon={<Pencil aria-hidden />} disabled={pending || !!editing} aria-label={`Edit the email to ${name || e.to}`} onClick={() => setEditing(e)} className="max-md:!h-10 max-md:flex-1">
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" icon={<Ban aria-hidden />} disabled={pending} aria-label={`Don’t send the email to ${name || e.to}`} onClick={() => dontSend(e, name || e.to, i)} className="max-md:!h-10 max-md:flex-1">
                    Don’t send
                  </Button>
                </span>
              )}
            </div>
          </Fragment>
        );
      })}
      {result?.at !== undefined && result.at >= rows.length && outcome}
      {total > emails.length && (
        <p className="bg-kit-head px-4 py-2.5 text-[13px] text-kit-muted">
          Showing the next {n(emails.length)} of {n(total)} · Approve all covers every one
        </p>
      )}
    </section>
  );
}

/** One person's email, to change before it goes. What is saved is what they get. Saving alone leaves it waiting. */
function EditOne({ email, who, onDone }: { email: PendingEmail; who: string; onDone: (text?: string) => void }) {
  const [subject, setSubject] = useState(email.subject);
  const [body, setBody] = useState(email.body);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<"save" | "approve" | null>(null);
  const [, start] = useTransition();
  const first = email.step === 1;
  const save = (approve: boolean) => {
    setSaving(approve ? "approve" : "save");
    start(async () => {
      const res = await editEmail(email.enrollment_id, { step: email.step, text_version: email.text_version ?? "", body, ...(first ? { subject } : {}) }, approve);
      setSaving(null);
      if (res.ok) onDone(res.message);
      else setError(res.error);
    });
  };
  return (
    <span role="group" aria-label={`Edit the email to ${who}`} className="flex min-w-0 flex-col gap-3">
      {first ? (
        <TextInput label="Subject" value={subject} maxLength={500} onChange={(e) => setSubject(e.target.value)} autoFocus />
      ) : (
        <span className="text-[14px] break-words text-kit-text">
          <span className="font-semibold">{email.subject}</span> <span className="text-kit-muted">· a follow-up keeps its thread’s subject</span>
        </span>
      )}
      <Textarea label="Text" hint="Only for this person, sent as you write it. The unsubscribe link is added at the end." value={body} onChange={(e) => setBody(e.target.value)} rows={8} autoFocus={!first} className="resize-y" />
      {error && <Outcome>{error}</Outcome>}
      <span className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" icon={<Check aria-hidden />} loading={saving === "approve"} disabled={!!saving} onClick={() => save(true)} className="max-md:!h-10 max-md:w-full">
          Save and approve
        </Button>
        <Button size="sm" loading={saving === "save"} disabled={!!saving} onClick={() => save(false)} className="max-md:!h-10 max-md:flex-1">
          Save
        </Button>
        <Button size="sm" variant="ghost" disabled={!!saving} onClick={() => onDone()} className="max-md:!h-10 max-md:flex-1">
          Cancel
        </Button>
      </span>
    </span>
  );
}
