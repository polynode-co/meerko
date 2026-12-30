import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { drawnFor } from "@/components/app/drawn-for";
import { NextStep } from "@/components/app/next-step";
import { SequenceStatusChip } from "@/components/app/outreach-chips";
import { Page } from "@/components/app/ui";
import { ButtonLink, focusRing } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeading } from "@/components/ui/heading";
import { AgentHint } from "@/components/ui/notice";
import { rowClass, thText } from "@/components/ui/table";
import { load } from "@/lib/meerko";

const cols = "grid grid-cols-[minmax(160px,1fr)_150px_92px_76px_82px_minmax(150px,230px)] items-center px-2";

export default drawnFor(async function SequencesPage() {
  const [sequences, onboarding] = await load((c) => Promise.all([c.listSequences(), c.getOnboarding()]));
  const stats = await load((c) => Promise.all(sequences.map((s) => c.sequenceStats(s.id))));
  const activity = (s: (typeof stats)[number]) => s.activity ?? (s.status === "active" ? "sending" : s.status);
  const count = (...is: string[]) => stats.filter((s) => is.includes(activity(s))).length;
  const meta = [
    `${stats.length} ${stats.length === 1 ? "sequence" : "sequences"}`,
    count("sending") && `${count("sending")} sending`,
    count("waiting_approval") && `${count("waiting_approval")} ${count("waiting_approval") === 1 ? "needs" : "need"} approval`,
    count("mailbox_paused", "mailbox_lost") && `${count("mailbox_paused", "mailbox_lost")} stopped`,
    count("paused") && `${count("paused")} paused`,
    count("draft") && `${count("draft")} ${count("draft") === 1 ? "draft" : "drafts"}`,
  ]
    .filter(Boolean)
    .join(" · ");
  // An API from before `replied` only has the state, which also counts answers to other sequences.
  const replied = (s: (typeof stats)[number]) => s.replied ?? s.states.replied ?? 0;
  const n = (x: number) => x.toLocaleString("en");
  return (
    <Page>
      <PageHeading
        title="Sequences"
        meta={meta}
        actions={
          <span className="w-full sm:w-auto">
            <ButtonLink href="/app/sequences/new" variant="primary" icon={<Plus aria-hidden />} marked full>
              New sequence
            </ButtonLink>
          </span>
        }
      />
      {stats.length === 0 ? (
        <Card className="grid grid-cols-[minmax(0,1fr)] place-items-center *:max-w-full sm:min-h-[600px]">
          <EmptyState
            figure="/kit/switch.webp"
            title="No sequences yet"
            actions={
              <div className="flex w-[640px] max-w-full flex-col gap-3.5">
                <NextStep
                  onboarding={onboarding}
                  skip="start_sequence"
                  why={{
                    connect_ai: "Connect your AI and it can write the sequence for you",
                    find_leads: "A sequence goes to the leads in a table, so find some first",
                    find_emails: "Your leads need emails before a sequence can reach them",
                    connect_mailbox: "A sequence sends from your own mailbox, so connect one first",
                  }}
                />
                <AgentHint command="write a 3-step sequence for my agencies table and show me a preview">Your agent can write it too.</AgentHint>
              </div>
            }
          >
            Write one with “New sequence”, or let your agent draft it.
          </EmptyState>
        </Card>
      ) : (
        <>
          <Card className="hidden md:block">
            <div className={`${cols} h-10 border-b border-kit-line bg-kit-head`}>
              {["Name", "Status", "Enrolled", "Sent", "Replied", "Reply rate"].map((h) => (
                <span key={h} className={`px-2 ${thText}`}>
                  {h}
                </span>
              ))}
            </div>
            {stats.map((s) => (
              <Link key={s.id} href={`/app/sequences/${s.id}`} className={`${cols} min-h-14 py-2 text-[14px] text-kit-text ${rowClass({ clickable: true })}`}>
                <span title={s.name} className="truncate px-2 font-medium">
                  {s.name}
                </span>
                <span className="px-2">
                  <SequenceStatusChip status={activity(s)} />
                </span>
                <span className="px-2 tabular-nums">{n(s.enrolled)}</span>
                <span className="px-2 tabular-nums">{n(s.emailsSent)}</span>
                <span className="px-2 tabular-nums">{n(replied(s))}</span>
                <span className="flex items-center gap-3 px-2">
                  {s.emailsSent > 0 && (
                    <>
                      <span className={`w-11 tabular-nums ${s.replyRate ? "font-semibold" : "text-kit-muted"}`}>{s.replyRate}%</span>
                      <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-kit-soft">
                        <span className="block h-full rounded-full bg-kit-black" style={{ width: `${Math.min(100, s.replyRate * 6)}%` }} />
                      </span>
                    </>
                  )}
                </span>
              </Link>
            ))}
          </Card>
          <ul className="-mx-4 border-t border-kit-line sm:mx-0 md:hidden">
            {stats.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/app/sequences/${s.id}`}
                  className={`flex items-center gap-3 border-b border-kit-line px-4 py-3.5 text-[14px] text-kit-muted transition-colors hover:bg-kit-surface focus-visible:!outline-offset-[-2px] ${focusRing}`}
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="text-[15px] font-semibold break-words text-kit-text">{s.name}</span>
                    <span className="flex flex-wrap items-center gap-2.5">
                      <SequenceStatusChip status={activity(s)} />
                      {s.emailsSent > 0 && `${s.replyRate}% reply rate`}
                    </span>
                    <span className="text-[13px]">
                      {n(s.enrolled)} enrolled · {n(s.emailsSent)} sent · {n(replied(s))} replied
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="size-4 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Page>
  );
});
