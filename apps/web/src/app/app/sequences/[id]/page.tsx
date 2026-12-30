import { CircleCheck, CircleDashed, CirclePause, CircleStop, Hourglass, MailX, Reply, Send, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { MeerkoApiError } from "@meerko/sdk";
import { drawnFor } from "@/components/app/drawn-for";
import { DeleteSequence } from "@/components/app/delete-sequence";
import { EditEmailsButton } from "@/components/app/edit-emails-button";
import { EnrollButton } from "@/components/app/enroll-button";
import { MailboxAlert } from "@/components/app/mailbox-alert";
import { MailboxPoolCard } from "@/components/app/mailbox-pool";
import { EmailChip, SequenceStatusChip } from "@/components/app/outreach-chips";
import { PendingEmails } from "@/components/app/pending-emails";
import { SequenceToggle } from "@/components/app/sequence-toggle";
import { UndoRefusal } from "@/components/app/undo-refusal";
import { formatWhen, Page } from "@/components/app/ui";
import { capsLabel, Card, CardHead, StatTile } from "@/components/ui/card";
import { Chip, type ChipTone } from "@/components/ui/chip";
import { PageHeading } from "@/components/ui/heading";
import { Notice } from "@/components/ui/notice";
import { Table, TableHead, Td, Th, Tr } from "@/components/ui/table";
import { load, loadOrGone } from "@/lib/meerko";

type Recipient = Awaited<ReturnType<import("@meerko/sdk").MeerkoClient["sequenceRecipients"]>>[number];

/** The most emails the API lists as waiting for approval in one go. */
const PENDING_LIMIT = 200;

// Greetings make useless step summaries ("Hi {{first_name}},"), so skip them.
const GREETING = /^(hi|hello|hey|hola|dear|buenas|bonjour|hallo|ciao|ol[aá])\b/i;
const summaryLine = (body: string) => body.split("\n").map((l) => l.trim()).find((l) => l && !GREETING.test(l)) ?? body.trim();

const days = (n: number) => (n === 0 ? "the same day" : n === 1 ? "1 day later" : `${n} days later`);

function formatSendTime(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

interface PersonStatus {
  text: string;
  tone: ChipTone;
  icon: LucideIcon;
  detail?: string;
}

/**
 * What happens next for one person, in plain words. `approval`: whether their next email waits for the person's
 * approval, or null when that isn't known. `lost`: their mailbox needs reconnecting.
 */
function personStatus(r: Recipient, totalSteps: number, sending: boolean, approval: boolean | null, lost: boolean): PersonStatus {
  switch (r.state) {
    case "active": {
      const next = r.stepsSent + 1;
      if (!sending) return { text: `waiting for email ${next}`, tone: "outline", icon: CirclePause, detail: "on hold while the sequence isn't sending" };
      if (approval) return { text: "waiting for approval", tone: "waiting", icon: Hourglass, detail: `email ${next}${r.nextSendAt ? ` · due ${formatSendTime(r.nextSendAt)}` : ""}` };
      if (approval === false && r.stepsSent > 0)
        return {
          text: "sent",
          tone: "info",
          icon: Send,
          detail: `email ${r.stepsSent}${lost ? " · next one waits for the mailbox" : r.nextSendAt ? ` · next around ${formatSendTime(r.nextSendAt)}` : ""}`,
        };
      return { text: `waiting for email ${next}`, tone: "outline", icon: CircleDashed, detail: lost ? "waits for the mailbox" : r.nextSendAt ? `~${formatSendTime(r.nextSendAt)}` : undefined };
    }
    case "replied":
      return { text: "replied", tone: "success", icon: Reply, detail: "emails stopped · see Inbox" };
    case "completed":
      return { text: "finished, no reply", tone: "neutral", icon: CircleCheck, detail: `got all ${totalSteps} emails` };
    case "bounced":
      return { text: "bounced", tone: "danger", icon: TriangleAlert, detail: "address doesn't exist" };
    case "unsubscribed":
      return { text: "unsubscribed", tone: "neutral", icon: MailX, detail: "won't be emailed again" };
    case "failed":
      return { text: "failed", tone: "danger", icon: TriangleAlert, detail: r.lastError ?? undefined };
    default:
      return { text: "stopped", tone: "neutral", icon: CircleStop, detail: r.lastError ?? "won't get more emails" };
  }
}

/** After saving its emails: `n` approved ones wait for approval again. */
function savedText(n: number, paused: boolean) {
  const again = n >= 1 ? `${n.toLocaleString("en")} approved ${n === 1 ? "email waits" : "emails wait"} for your approval again. ` : "";
  return `${again}${paused ? "Resume sending when you’re ready." : "Nothing goes out until you start sending."}`;
}

export default drawnFor(async function SequencePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ row?: string; saved?: string }> }) {
  const { id } = await params;
  const { row, saved } = await searchParams;
  const [seq, stats, mailboxes, recipients, pool, domains, approvals] = await loadOrGone((c) =>
    Promise.all([
      c.getSequence(id),
      c.sequenceStats(id),
      c.listMailboxes(),
      c.sequenceRecipients(id),
      c.sequencePool(id),
      c.mailboxHealth(),
      // Empty when the workspace sends sequence emails on its own.
      c.pendingEmails({ sequenceId: id, limit: PENDING_LIMIT }),
    ]),
  );
  const table = await load((c) => c.getTable(seq.tableId));
  // The table may have no rows yet; the preview is optional.
  const preview = await load((c) => c.previewSequence(id, row).catch((e) => (e instanceof MeerkoApiError && e.status === 404 ? null : Promise.reject(e))));
  const waiting = approvals.emails;
  const working = pool.mailboxes.filter((m) => m.status === "active" && !m.held);
  const waitingIds = new Set(waiting.map((e) => e.enrollment_id));
  // Mailboxes that send nothing now: Meerko lost access to them, or paused them.
  const stopped = new Set(mailboxes.filter((m) => m.status === "error" || m.heldAt).map((m) => m.email));
  const next = recipients.filter((r) => r.state === "active" && r.nextSendAt && !waitingIds.has(r.enrollmentId) && !(r.mailboxEmail && stopped.has(r.mailboxEmail))).sort((a, b) => a.nextSendAt!.localeCompare(b.nextSendAt!))[0];
  const nextSend = next?.nextSendAt ?? undefined;

  // One line on what is happening, when it needs saying: the header, the approval card and the pool already show the rest.
  // An API that doesn't say what the sequence is doing yet leaves it to the mailboxes.
  const activity = stats.activity ?? seq.status;
  const stoppedAll = seq.status === "active" && (working.length === 0 || activity === "mailbox_paused" || activity === "mailbox_lost");
  const paused = pool.mailboxes.filter((m) => m.status === "active" && m.held);
  const holdReason = paused.length === 1 ? mailboxes.find((m) => m.id === paused[0]!.id)?.holdDetail : undefined;
  const banner: { title: string; text: string } | null =
    seq.status === "draft"
      ? {
          title: "Not started yet",
          text: stats.enrolled ? "Check the emails below, then start sending. Nothing goes out until you do." : "Add the people below and check what they'll receive, then start sending.",
        }
      : seq.status === "paused"
        ? { title: "Paused", text: "No emails go out until you resume. Replies are still detected." }
        : stoppedAll || waiting.length > 0
          ? null
          : stats.remaining === 0
            ? {
                title: "Nothing left to send",
                text: stats.enrolled ? "Everyone has replied, finished or stopped. Add more people to keep going." : "No one is in it yet. Add the people from the table below.",
              }
            : {
                title: `Sending to ${stats.remaining} ${stats.remaining === 1 ? "person" : "people"}`,
                text: nextSend ? `Next email around ${formatSendTime(nextSend)}. Anyone who replies stops getting emails.` : "Anyone who replies stops getting emails.",
              };

  const pct = (n: number) => (stats.enrolled ? `${Math.round((n / stats.enrolled) * 100)}% of people` : undefined);
  const replied = stats.replied ?? stats.states.replied ?? 0;
  const results: { label: string; value: number; note?: ReactNode }[] = [
    { label: "People", value: stats.enrolled },
    { label: "Emails sent", value: stats.emailsSent },
    { label: "Replied", value: replied, note: replied ? <span className="font-semibold text-kit-success">{pct(replied)}</span> : pct(replied) },
    { label: "Finished, no reply", value: stats.states.completed ?? 0, note: pct(stats.states.completed ?? 0) },
    { label: "Bounced", value: stats.states.bounced ?? 0, note: pct(stats.states.bounced ?? 0) },
    { label: "Unsubscribed", value: stats.states.unsubscribed ?? 0, note: pct(stats.states.unsubscribed ?? 0) },
  ];
  const firstSent = Math.max(1, ...stats.steps.map((x) => x.sent));
  const multiple = pool.mailboxes.length > 1;

  const nameOf = (r: Recipient) => [r.firstName, r.lastName].filter(Boolean).join(" ");
  const people = recipients.map((r) => {
    const name = nameOf(r);
    // With a full list there may be more waiting than it shows, so someone missing from it isn't surely approved.
    const approval = waitingIds.has(r.enrollmentId) ? true : waiting.length >= approvals.total ? false : null;
    return {
      ...r,
      title: name || r.email,
      sub: [name ? r.email : "", r.company ?? ""].filter(Boolean).join(" · "),
      status: personStatus(r, seq.steps.length, seq.status === "active", approval, !!r.mailboxEmail && stopped.has(r.mailboxEmail)),
    };
  });

  return (
    <Page>
      <PageHeading
        eyebrow={
          <>
            <Link href="/app/sequences">Sequences</Link> /
          </>
        }
        title={seq.name}
        beside={<SequenceStatusChip status={stoppedAll && paused.length ? "mailbox_paused" : stoppedAll ? "mailbox_lost" : activity} />}
        meta={
          <span className="[overflow-wrap:anywhere]">
            {pool.mailboxes.length === 1 ? pool.mailboxes[0]!.email : `${pool.mailboxes.length} mailboxes`} · up to {pool.capacityToday} emails today · weekdays{" "}
            {seq.windowStartHour}:00–{seq.windowEndHour}:00 {seq.timezone.replace(/_/g, " ")} · people from{" "}
            <Link href={`/app/leads/${table.id}`} className="text-kit-text underline decoration-kit-mark underline-offset-4 hover:decoration-kit-text">
              {table.name}
            </Link>
          </span>
        }
        actions={
          seq.status === "active" ? (
            <SequenceToggle id={id} status={seq.status} />
          ) : (
            <DeleteSequence sequenceId={id} name={seq.name}>
              <SequenceToggle id={id} status={seq.status} />
            </DeleteSequence>
          )
        }
      />

      {stoppedAll && paused.length > 0 && (
        <MailboxAlert status="mailbox paused" title={pool.mailboxes.length === 1 ? "Stopped: Meerko paused the mailbox" : "Stopped: the mailboxes it needs can't send"} action="Go to Connections">
          {holdReason ? `${holdReason}. ` : ""}Nothing goes out until you resume {paused.length === 1 ? paused[0]!.email : "them"} in Connections.
        </MailboxAlert>
      )}
      {stoppedAll && paused.length === 0 && (
        <MailboxAlert title={pool.mailboxes.length === 1 ? "Stopped: the mailbox lost access" : "Stopped: every mailbox lost access"} action="Go to Connections">
          Reconnect in Connections and sending picks up where it left off.
        </MailboxAlert>
      )}
      {saved !== undefined && seq.status !== "active" && <Notice tone="success" title="Emails saved.">{savedText(Number(saved), seq.status === "paused")}</Notice>}
      {banner && <Notice title={banner.title}>{banner.text}</Notice>}

      {/* Also with nobody waiting: it still says what came of the last press. */}
      {seq.status === "active" && (
        <PendingEmails
          sequenceId={id}
          emails={waiting.slice(0, 20)}
          total={approvals.total}
          asOf={approvals.as_of}
          names={Object.fromEntries(recipients.filter((r) => waitingIds.has(r.enrollmentId) && nameOf(r)).map((r) => [r.enrollmentId, nameOf(r)]))}
          quiet={stoppedAll}
        />
      )}

      <section aria-label="Results" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {results.map((r) => (
          <StatTile key={r.label} label={r.label} value={r.value.toLocaleString("en")} note={r.note} />
        ))}
      </section>

      <div className="grid items-start gap-5 min-[1360px]:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardHead title="Emails">
              <span className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
                <span className="text-[13px] text-kit-muted max-sm:hidden">{seq.steps.length} · one thread, stop on reply</span>
                <EditEmailsButton sequenceId={id} running={seq.status === "active"} />
              </span>
            </CardHead>
            {seq.steps.map((s, i) => {
              const result = stats.steps.find((x) => x.position === s.position);
              const sent = result?.sent ?? 0;
              return (
                <div key={s.position} className="grid gap-x-8 gap-y-3 border-b border-kit-line px-4 py-4 last:border-0 sm:grid-cols-[minmax(0,1fr)_150px]">
                  <span className="flex min-w-0 flex-col gap-1.5 text-[14px] leading-[1.45]">
                    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <EmailChip n={i + 1} />
                      <span className="font-label text-[12px] text-kit-muted">{i === 0 ? "sent first" : `no reply? ${days(s.delayDays)}, same thread`}</span>
                    </span>
                    <span className={`break-words text-kit-text ${s.subject ? "font-semibold" : "line-clamp-3"}`}>{s.subject ?? summaryLine(s.body)}</span>
                    {s.subject && <span className="line-clamp-2 break-words text-kit-muted">{summaryLine(s.body)}</span>}
                  </span>
                  <span className="flex flex-col gap-1.5 self-center text-[13px] text-kit-muted">
                    <span className="flex items-center justify-between">
                      Sent <span className="text-kit-text tabular-nums">{sent.toLocaleString("en")}</span>
                    </span>
                    <span aria-hidden className="h-1 overflow-hidden rounded-full bg-kit-soft max-sm:hidden">
                      <span className="block h-full rounded-full bg-kit-line-strong" style={{ width: `${(sent / firstSent) * 100}%` }} />
                    </span>
                    <span className="flex items-center justify-between">
                      Replied after <span className={`tabular-nums ${result?.repliedAfter ? "font-semibold text-kit-success" : "text-kit-text"}`}>{result?.repliedAfter ?? 0}</span>
                    </span>
                  </span>
                </div>
              );
            })}
          </Card>

          <Card>
            <CardHead title={`People · ${stats.enrolled.toLocaleString("en")}`}>
              <EnrollButton sequenceId={id} tableName={table.name} />
            </CardHead>
            {people.length === 0 ? (
              <p className="px-[18px] py-6 text-[14px] leading-[1.5] text-kit-muted">
                Nobody yet. Add everyone from {table.name} who has an email, or ask your agent to “enroll the verified leads from {table.name}”. Nothing sends until
                you start.
              </p>
            ) : (
              <>
                <Table label="People in this sequence" className="max-md:hidden">
                  <TableHead>
                    <Th>Person</Th>
                    <Th>Status</Th>
                    <Th>Emails</Th>
                    {multiple && <Th>From</Th>}
                    <Th>Last</Th>
                  </TableHead>
                  <tbody>
                    {people.map((p) => (
                      <Tr key={p.enrollmentId}>
                        <Td sub={p.sub} className="max-w-[240px] py-3 [overflow-wrap:anywhere]">
                          {p.title}
                        </Td>
                        <Td className="py-3">
                          <span className="flex flex-col gap-1">
                            <Chip tone={p.status.tone} icon={p.status.icon}>
                              {p.status.text}
                            </Chip>
                            {p.status.detail && <span className="text-[13px] text-kit-muted">{p.status.detail}</span>}
                            {p.refused && <UndoRefusal enrollmentId={p.enrollmentId} who={p.title} />}
                          </span>
                        </Td>
                        <Td className="font-label text-[13px] whitespace-nowrap">
                          {p.stepsSent} / {seq.steps.length}
                        </Td>
                        {multiple && <Td className="max-w-[150px] text-[13px] [overflow-wrap:anywhere] text-kit-muted">{p.mailboxEmail ?? "—"}</Td>}
                        <Td className="font-label text-[13px] whitespace-nowrap text-kit-muted">{p.lastSentAt ? formatWhen(p.lastSentAt) : "—"}</Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
                <ul className="md:hidden">
                  {people.map((p) => (
                    <li key={p.enrollmentId} className="flex flex-col gap-1.5 border-b border-kit-line px-4 py-3.5 text-[13px] text-kit-muted last:border-0">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 text-[15px] font-semibold break-words text-kit-text">{p.title}</span>
                        <span className="shrink-0 font-label text-kit-text">
                          {p.stepsSent} / {seq.steps.length}
                        </span>
                      </span>
                      {p.sub && <span className="break-words">{p.sub}</span>}
                      <Chip tone={p.status.tone} icon={p.status.icon}>
                        {p.status.text}
                      </Chip>
                      {p.status.detail && <span className="break-words">{p.status.detail}</span>}
                      {p.refused && <UndoRefusal enrollmentId={p.enrollmentId} who={p.title} />}
                      {(multiple || p.lastSentAt) && (
                        <span className="break-words">
                          {[multiple && `from ${p.mailboxEmail ?? "—"}`, p.lastSentAt && `last email ${formatWhen(p.lastSentAt)}`].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                {stats.enrolled > people.length && (
                  <p className="bg-kit-head px-4 py-2.5 text-[13px] text-kit-muted">
                    Showing the {people.length.toLocaleString("en")} most recent of {stats.enrolled.toLocaleString("en")}
                  </p>
                )}
              </>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <MailboxPoolCard
            sequenceId={id}
            pool={pool}
            domains={domains}
            mailboxes={mailboxes}
            nextSend={seq.status === "active" && !stoppedAll && next ? { at: formatSendTime(next.nextSendAt!), from: next.mailboxEmail ?? undefined } : undefined}
          />

          <section aria-labelledby="receive" className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <h2 id="receive" className="font-head text-[17px] leading-snug font-semibold text-kit-text">
                What they receive
              </h2>
              {preview && <span className="min-w-0 truncate text-[13px] text-kit-muted">{preview.to ?? "a person without an email"}</span>}
            </div>
            {!preview ? (
              <Card>
                <p className="px-[18px] py-6 text-[14px] text-kit-muted">Add people to {table.name} to see what they’ll receive.</p>
              </Card>
            ) : (
              <>
                <Card>
                  {preview.steps.map((s) => (
                    <article key={s.position} className="flex flex-col gap-2 border-b border-kit-line px-4 py-3.5 text-[14px] text-kit-text">
                      <div className="flex flex-wrap items-center justify-between gap-x-3">
                        <span className={capsLabel}>Email {s.position + 1}</span>
                        {s.position > 0 && <span className="font-label text-[12px] text-kit-muted">{days(s.delayDays)}, if no reply</span>}
                      </div>
                      <p className="font-semibold break-words">{s.subject}</p>
                      <p className="leading-[1.55] break-words whitespace-pre-line">{s.body}</p>
                    </article>
                  ))}
                  <p className="bg-kit-head px-4 py-2.5 text-[13px] text-kit-muted">Every email ends with a one-click unsubscribe link.</p>
                </Card>
                {preview.missingVars.length === 0 ? (
                  <p className="flex items-center gap-2 text-[14px] text-kit-success">
                    <CircleCheck aria-hidden className="size-4 shrink-0" />
                    Every placeholder filled in
                  </p>
                ) : (
                  <p className="flex items-start gap-2 text-[14px] leading-5 text-kit-danger">
                    <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                    Missing {preview.missingVars.join(", ")}, so this person is skipped
                  </p>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </Page>
  );
});
