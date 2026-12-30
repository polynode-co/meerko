"use client";

import { Check, CircleCheck, CircleDashed, CirclePause, Globe, Mail, RefreshCw, Settings2, TrendingUp, TriangleAlert, X } from "lucide-react";
import { useState, useTransition } from "react";
import type { DomainHealth, Mailbox, MailboxAssignment, SequencePool } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { BrandLogo } from "@/components/ui/brand";
import { Button, focusRing } from "@/components/ui/button";
import { Card, CardHead } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { checkClass } from "@/components/ui/choice";
import { Details } from "@/components/ui/details";
import { Dialog, DialogBody, DialogFoot } from "@/components/ui/dialog";
import { labelClass } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

const { updatePool } = actions;

const domainOf = (email: string) => email.split("@")[1]!;

function MailboxChip({ status, rampDay, held }: { status: "active" | "error"; rampDay: number | null; held?: boolean }) {
  if (status === "error")
    return (
      <Chip tone="danger" icon={TriangleAlert}>
        reconnect
      </Chip>
    );
  if (held)
    return (
      <Chip tone="danger" icon={CirclePause}>
        paused · see Settings
      </Chip>
    );
  if (rampDay)
    return (
      <Chip tone="note" icon={TrendingUp}>
        ramping · {rampDay}/21
      </Chip>
    );
  return (
    <Chip tone="success" icon={CircleCheck}>
      ready
    </Chip>
  );
}

/** The provider's mark: Gmail's or Outlook's, an envelope for anything else. */
function MailIcon({ provider }: { provider?: Mailbox["provider"] }) {
  return (
    <span aria-hidden className="grid size-[30px] shrink-0 place-items-center rounded-kit-sm bg-kit-soft text-kit-muted">
      {provider === "gmail" || provider === "gmail_imap" ? <BrandLogo brand="gmail" /> : provider === "outlook" ? <BrandLogo brand="outlook" /> : <Mail className="size-4" />}
    </span>
  );
}

/** Whether inboxes can check that a domain's mail is really from it, in plain words, with the records behind Details. */
function DomainChecks({ d }: { d: DomainHealth }) {
  if (d.spf === "managed") return <span className="text-[13px] text-kit-muted">A Gmail address: Google sets it up for you.</span>;
  const missing = missingOf(d);
  return (
    <>
      {missing.length > 0 ? (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-[1.45] text-kit-danger">
          Not fully set up, so your emails may land in spam.
          <a href="/guides/email-deliverability" className={`rounded-sm font-semibold underline-offset-4 hover:underline ${focusRing}`}>
            How to fix it →
          </a>
        </span>
      ) : (
        <span className="text-[13px] leading-[1.45] text-kit-muted">
          {d.dkim === "unconfirmed" ? "Almost sure it's set up: one check is left for you. See Details." : "Set up: inboxes can check your emails are really from you."}
        </span>
      )}
      <Details>
        {missing.length > 0 && <p>Add {missing.join(" and ")} where you manage the domain.</p>}
        <span className="flex flex-wrap items-center gap-1.5">
          {(["spf", "dkim", "dmarc"] as const).map((k) => {
            const ok = d[k] === "pass";
            if (k === "dkim" && !ok)
              return (
                <Chip key={k} tone="note" icon={CircleDashed}>
                  DKIM unconfirmed
                </Chip>
              );
            return (
              <Chip key={k} tone={ok ? "success" : "danger"} icon={ok ? Check : X}>
                {k.toUpperCase()}
                {!ok && <span className="sr-only"> missing</span>}
              </Chip>
            );
          })}
        </span>
        {d.dkimNote && <p className="[overflow-wrap:anywhere]">{d.dkimNote}</p>}
      </Details>
    </>
  );
}

/** DKIM is never here: a key we can't find may still exist, so it shows as unconfirmed. */
const missingOf = (d: DomainHealth) => (["spf", "dmarc"] as const).filter((k) => d[k] === "missing").map((k) => k.toUpperCase());

/** "Sending from": the sequence's mailbox pool, today's sending, and its domains' health. */
export function MailboxPoolCard({
  sequenceId,
  pool,
  domains,
  mailboxes,
  nextSend,
}: {
  sequenceId: string;
  pool: SequencePool;
  domains: DomainHealth[];
  mailboxes: Mailbox[];
  nextSend?: { at: string; from?: string };
}) {
  const [editing, setEditing] = useState(false);
  const poolDomains = domains.filter((d) => pool.mailboxes.some((m) => domainOf(m.email) === d.domain));
  const total = Math.max(pool.capacityToday, 1);
  const providerOf = (id: string) => mailboxes.find((m) => m.id === id)?.provider;
  const assignmentText =
    (pool.assignment === "even" ? "New leads are split evenly across the mailboxes." : "New leads go to the mailbox with the most room today.") +
    " Follow-ups always come from the lead's mailbox, in the same thread. If a mailbox needs reconnecting, its leads wait; the others keep sending.";
  return (
    <Card>
      <CardHead
        title={
          <>
            Sending from
            {pool.mailboxes.length > 1 && (
              <span title={assignmentText}>
                <Chip icon={RefreshCw}>rotation on</Chip>
              </span>
            )}
          </>
        }
      >
        <Button size="sm" icon={<Settings2 aria-hidden />} onClick={() => setEditing(true)}>
          Edit pool
        </Button>
      </CardHead>

      <div className="flex flex-col gap-2.5 border-b border-kit-line px-4 py-3.5">
        <span className="flex items-baseline gap-2">
          <span className="font-head text-[26px] leading-none font-semibold tracking-[-0.6px] text-kit-text">{pool.sentToday}</span>
          <span className="text-[14px] text-kit-muted">of {pool.capacityToday} today</span>
        </span>
        <div aria-hidden className="flex h-1.5 overflow-hidden rounded-full bg-kit-soft">
          {pool.mailboxes.map((m, i) => (
            <span
              key={m.id}
              style={{ width: `${(m.sentToday / total) * 100}%`, opacity: m.status === "error" ? 1 : Math.max(0.3, 1 - i * 0.35) }}
              className={m.status === "error" ? "bg-kit-danger" : "bg-kit-black"}
            />
          ))}
        </div>
        {nextSend && (
          <span className="text-[13px] [overflow-wrap:anywhere] text-kit-muted">
            Next {nextSend.at}
            {nextSend.from ? ` from ${nextSend.from}` : ""}
          </span>
        )}
      </div>

      {/* A list, not a table: a long address truncates instead of pushing the card into a horizontal scroll. */}
      <ul>
        {pool.mailboxes.map((m) => (
          <li key={m.id} className="flex items-center gap-3 border-b border-kit-line px-4 py-3 last:border-0">
            <MailIcon provider={providerOf(m.id)} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-[14px] font-medium text-kit-text" title={m.email}>
                {m.email}
              </span>
              <span className="font-label text-[12px] text-kit-muted">
                {m.sentToday} / {m.effectiveLimit} today · {m.leads.toLocaleString("en")} {m.leads === 1 ? "lead" : "leads"}
              </span>
            </span>
            <MailboxChip status={m.status} rampDay={m.rampDay} held={m.held} />
          </li>
        ))}
      </ul>

      {poolDomains.map((d) => (
        <div key={d.domain} className="flex flex-col gap-2 border-t border-kit-line bg-kit-head px-4 py-3">
          <span className="flex min-w-0 items-baseline gap-2.5 text-[14px]">
            <span className="text-[13px] text-kit-muted">Domain</span>
            <span className="min-w-0 truncate font-medium text-kit-text" title={d.domain}>
              {d.domain}
            </span>
          </span>
          <DomainChecks d={d} />
        </div>
      ))}

      {editing && <EditPoolModal sequenceId={sequenceId} pool={pool} mailboxes={mailboxes} domains={domains} onClose={() => setEditing(false)} />}
    </Card>
  );
}

function EditPoolModal({
  sequenceId,
  pool,
  mailboxes,
  domains,
  onClose,
}: {
  sequenceId: string;
  pool: SequencePool;
  mailboxes: Mailbox[];
  domains: DomainHealth[];
  onClose: () => void;
}) {
  const [selected, setSelected] = useState(new Set(pool.mailboxes.map((m) => m.id)));
  const [assignment, setAssignment] = useState<MailboxAssignment>(pool.assignment);
  const [error, setError] = useState<string>();
  const [saving, start] = useTransition();

  const byDomain = Object.entries(
    mailboxes.reduce<Record<string, Mailbox[]>>((acc, m) => ((acc[domainOf(m.email)] ??= []).push(m), acc), {}),
  );
  const chosen = mailboxes.filter((m) => selected.has(m.id));
  const capacity = chosen.filter((m) => m.status === "active").reduce((n, m) => n + m.effectiveLimit, 0);
  const badDomains = domains.filter((d) => chosen.some((m) => domainOf(m.email) === d.domain) && missingOf(d).length > 0);
  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Dialog title="Mailbox pool" onClose={onClose} width={600}>
      <DialogBody>
        <p>This sequence sends from every mailbox you tick.</p>
        {byDomain.map(([domain, list]) => (
          <div key={domain} className="flex flex-col gap-1.5">
            <p className="flex items-center gap-1.5 text-[13px] break-words">
              <Globe aria-hidden className="size-3.5 shrink-0" /> {domain}
            </p>
            <div className="overflow-hidden rounded-kit border border-kit-line-strong">
              {list.map((m) => {
                const on = selected.has(m.id);
                return (
                  <label
                    key={m.id}
                    className={`flex cursor-pointer flex-wrap items-center gap-x-2.5 gap-y-1.5 border-kit-line px-3 py-2.5 transition-colors hover:bg-kit-surface [&:not(:first-child)]:border-t ${on ? "bg-kit-surface" : ""}`}
                  >
                    <input type="checkbox" checked={on} onChange={() => toggle(m.id)} className={checkClass} />
                    <MailIcon provider={m.provider} />
                    <span className="min-w-0 flex-1 truncate text-[14px] text-kit-text max-sm:basis-[60%]" title={m.email}>
                      {m.email}
                    </span>
                    <span className="font-label text-[12px] max-sm:hidden">{m.rampDay ? `${m.effectiveLimit}/day → ${m.dailyLimit}` : `${m.dailyLimit}/day`}</span>
                    <span className="max-sm:ml-[68px]">
                      <MailboxChip status={m.status} rampDay={m.rampDay} held={m.heldAt !== null} />
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}

        <div role="group" aria-labelledby="assign-leads" className="flex flex-col gap-2">
          <p id="assign-leads" className={labelClass}>
            Assign new leads
          </p>
          <div className="grid gap-1 rounded-kit bg-kit-soft p-1 sm:grid-cols-2">
            {(
              [
                ["capacity", "Most room today", "Fills the emptiest mailbox first"],
                ["even", "Even split", "Same number of leads each"],
              ] as const
            ).map(([value, title, desc]) => (
              <button
                key={value}
                type="button"
                onClick={() => setAssignment(value)}
                aria-pressed={assignment === value}
                className={`flex flex-col gap-0.5 rounded-kit-sm border px-3 py-2 text-left transition-colors ${focusRing} ${assignment === value ? "border-kit-line-strong bg-white" : "border-transparent hover:bg-white/60"}`}
              >
                <span className={`text-[14px] font-semibold ${assignment === value ? "text-kit-text" : "text-kit-muted"}`}>{title}</span>
                <span className="text-[13px] text-kit-muted">{desc}</span>
              </button>
            ))}
          </div>
        </div>

        {badDomains.map((d) => (
          <Notice
            key={d.domain}
            tone="error"
            action={
              <a href="/guides/email-deliverability" className={`rounded-sm whitespace-nowrap text-kit-danger underline-offset-4 hover:underline ${focusRing}`}>
                Fix it →
              </a>
            }
          >
            {d.domain} isn&apos;t fully set up for email, so its emails may land in spam.
            <Details className="mt-1">
              <p>It has no {missingOf(d).join(" or ")} record.</p>
            </Details>
          </Notice>
        ))}
        {error && <Notice tone="error">{error}</Notice>}
      </DialogBody>

      <DialogFoot>
        <span className="mr-auto flex min-w-0 flex-col text-[13px] text-kit-muted">
          <span className="text-[14px] font-semibold text-kit-text">
            {chosen.length} {chosen.length === 1 ? "mailbox" : "mailboxes"} · up to {capacity} emails today
          </span>
          Leads already emailed keep their mailbox.
        </span>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          marked
          loading={saving}
          disabled={chosen.length === 0}
          onClick={() =>
            start(async () => {
              const res = await updatePool(sequenceId, [...selected], assignment);
              if (res.ok) onClose();
              else setError(res.error);
            })
          }
        >
          {saving ? "Saving…" : "Save pool"}
        </Button>
      </DialogFoot>
    </Dialog>
  );
}
