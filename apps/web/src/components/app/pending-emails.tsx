"use client";

import { Check, CheckCheck } from "lucide-react";
import { useState, useTransition } from "react";
import type { PendingEmail } from "@meerko/sdk";
import { approveEmails } from "@/app/app/actions";
import { EmailChip } from "@/components/app/outreach-chips";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/chip";

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/**
 * Sequence emails waiting for the person's approval, each as the lead will get it. Approving one lets it go when due.
 * `names`: the lead's name by enrollment. `quiet`: another button is the screen's main action.
 */
export function PendingEmails({ sequenceId, emails, total, names = {}, quiet = false }: { sequenceId: string; emails: PendingEmail[]; total: number; names?: Record<string, string>; quiet?: boolean }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; text: string }>();
  const act = (input: { enrollmentIds?: string[]; sequenceId?: string }) =>
    start(async () => {
      const res = await approveEmails(input);
      setResult(res.ok ? { ok: true, text: res.message ?? "Approved" } : { ok: false, text: res.error });
    });

  return (
    <section id="approval" aria-labelledby="approval-title" className="min-w-0 overflow-hidden rounded-kit-lg border-2 border-kit-accent bg-white">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3 border-b border-kit-line bg-kit-accent-soft px-4 py-3">
        <span className="[&>span]:bg-white">
          <StatusChip status="waiting for approval" />
        </span>
        <div className="flex min-w-0 flex-1 basis-72 flex-col gap-0.5">
          <h2 id="approval-title" className="font-head text-[17px] leading-snug font-semibold text-kit-text">
            Waiting for your approval · {total}
          </h2>
          <p className="text-[14px] leading-5 text-kit-text">Nothing is sent until you approve. Approved emails go when due; each follow-up waits again.</p>
        </div>
        <span className="w-full sm:w-auto">
          <Button variant={quiet ? "outline" : "primary"} marked={!quiet} full icon={<CheckCheck aria-hidden />} loading={pending} onClick={() => act({ sequenceId })}>
            {pending ? "Approving…" : `Approve all ${total}`}
          </Button>
        </span>
      </div>
      {result && (
        <p role="status" className={`border-b border-kit-line px-4 py-2.5 text-[14px] ${result.ok ? "bg-kit-success-soft text-kit-success" : "bg-kit-danger-soft text-kit-danger"}`}>
          {result.text}
        </p>
      )}
      {emails.map((e) => {
        const name = names[e.enrollment_id];
        return (
          <div key={e.enrollment_id} className="grid gap-x-6 gap-y-2.5 border-b border-kit-line px-4 py-4 last:border-0 md:grid-cols-[206px_minmax(0,1fr)_auto]">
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
                {e.send_at && <span className="font-label text-[12px] text-kit-muted">due {when(e.send_at)}</span>}
              </span>
              <span className="text-[14px] font-semibold break-words text-kit-text">{e.subject}</span>
              <span className="text-[14px] leading-[1.5] break-words whitespace-pre-line text-kit-muted">{e.body}</span>
            </span>
            <Button size="sm" icon={<Check aria-hidden />} disabled={pending} aria-label={`Approve the email to ${name || e.to}`} onClick={() => act({ enrollmentIds: [e.enrollment_id] })} className="max-md:!h-10 max-md:w-full md:self-start">
              Approve
            </Button>
          </div>
        );
      })}
      {total > emails.length && (
        <p className="bg-kit-head px-4 py-2.5 text-[13px] text-kit-muted">
          Showing the next {emails.length} of {total} · Approve all covers every one
        </p>
      )}
    </section>
  );
}
