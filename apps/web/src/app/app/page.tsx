import { CircleHelp, CornerUpRight, Hourglass, Mail, ThumbsUp, TriangleAlert, Waves, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { STAGES } from "@meerko/sdk";
import { drawnFor } from "@/components/app/drawn-for";
import { GettingStarted } from "@/components/app/getting-started";
import { SequenceStatusChip } from "@/components/app/outreach-chips";
import { label, Page } from "@/components/app/ui";
import { ButtonLink, focusRing } from "@/components/ui/button";
import { Card, CardHead, headLink, StatTile } from "@/components/ui/card";
import { Chip, CountBadge, type ChipTone } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeading } from "@/components/ui/heading";
import { Table, TableHead, Td, Th, Tr } from "@/components/ui/table";
import { conversations } from "@/lib/inbox";
import { load, mcpUrl } from "@/lib/meerko";

type ChipLook = [tone: ChipTone, icon?: LucideIcon];
type Need = { who: string; sub: string; chip: string; look: ChipLook; state: string; action: string; primary?: boolean; warn?: boolean; href: string };

const intentLook: Record<string, ChipLook> = {
  interested: ["success", ThumbsUp],
  question: ["info", CircleHelp],
  referral: ["info", CornerUpRight],
  bounce: ["danger", TriangleAlert],
};
/** Rows the "Needs you" card shows. What stops emails from going out comes first, and is always there. */
const NEEDS_SHOWN = 6;

/** Up to two letters for the circle in front of a person: "Ana L." is AL. */
const initials = (name: string) => {
  const [first = "", second] = name.trim().split(/\s+/);
  return (second ? first.charAt(0) + second.charAt(0) : first.slice(0, 2)).toUpperCase();
};

export default drawnFor(async function OverviewPage() {
  const [pipeline, sequences, needsYou, drafts, mailboxes, onboarding] = await load((c) =>
    // The same list the Inbox's "Needs you" tab and the sidebar badge count.
    Promise.all([c.pipeline(), c.listSequences(), c.repliesPage({ needsYou: true, limit: 100 }), c.listDrafts(), c.listMailboxes(), c.getOnboarding()]),
  );
  const stats = await load((c) => Promise.all(sequences.map((s) => c.sequenceStats(s.id))));

  // One row per conversation waiting on the person, as in the Inbox.
  const waiting = conversations(needsYou.replies, drafts).filter((c) => c.open > 0);
  // The page's one black button: the first draft that's ready.
  const firstDraft = waiting.find((c) => c.draft)?.latest.id;
  const answers: Need[] = [
    ...waiting.map(({ latest: r, draft }) => {
      const intent = draft?.intent ?? r.intent;
      return {
        who: r.row?.first_name ? `${r.row.first_name} ${r.row.last_name ?? ""}`.trim() : r.from,
        sub: r.sequenceName ?? r.from,
        chip: intent ? label(intent) : "new reply",
        look: (intent && intentLook[intent]) || (["neutral"] as ChipLook),
        state: draft ? "Draft ready" : intent ? "Reply needed" : "Not sorted yet",
        action: draft ? "Review" : "Reply",
        primary: r.id === firstDraft,
        href: `/app/inbox?reply=${r.id}`,
      };
    }),
  ];
  const blocking: Need[] = [
    ...mailboxes
      .filter((m) => m.status === "error")
      .map((m) => ({ who: m.email, sub: "Mailbox", chip: "lost access", look: ["danger", TriangleAlert] as ChipLook, state: "Sending paused", action: "Reconnect", warn: true, href: "/app/settings#mailboxes" })),
    ...mailboxes
      .filter((m) => m.status === "active" && m.heldAt)
      .map((m) => ({ who: m.email, sub: m.holdDetail ?? "Mailbox", chip: "paused", look: ["danger", TriangleAlert] as ChipLook, state: "Sending paused", action: "Resume", warn: true, href: "/app/settings#mailboxes" })),
    ...stats
      .filter((s) => s.waitingApproval)
      .map((s) => ({
        who: s.name,
        sub: `${s.waitingApproval!.toLocaleString("en")} ${s.waitingApproval === 1 ? "email" : "emails"} waiting`,
        chip: "approval",
        look: ["waiting", Hourglass] as ChipLook,
        state: "Not sent yet",
        action: "Approve",
        href: `/app/sequences/${s.id}#approval`,
      })),
  ];
  const needs = [...blocking, ...answers.slice(0, Math.max(1, NEEDS_SHOWN - blocking.length))];
  const needYou = needsYou.conversations;

  const sent = stats.reduce((n, s) => n + s.emailsSent, 0);
  // People who replied, each once: the same number whatever happened to their sequence or stage since.
  const replied = pipeline.replied;
  const sending = stats.filter((s) => (s.activity ? s.activity === "sending" : s.status === "active")).length;
  const max = Math.max(1, ...STAGES.map((s) => pipeline.stages[s]));
  const contacted = STAGES.filter((s) => s !== "new").reduce((n, s) => n + pipeline.stages[s], 0);
  const meetings = pipeline.stages.meeting + pipeline.stages.won;

  const metrics: [string, string, boolean][] = [
    ["Emails sent", sent.toLocaleString("en"), false],
    ["Replies", replied.toLocaleString("en"), false],
    ["Reply rate", contacted ? `${((Math.min(replied, contacted) / contacted) * 100).toFixed(1)}%` : "—", false],
    ["Meetings", pipeline.stages.meeting.toLocaleString("en"), true],
    ["Won", pipeline.stages.won.toLocaleString("en"), true],
  ];

  const list = stats.map((s) => {
    return {
      id: s.id,
      name: s.name,
      href: `/app/sequences/${s.id}`,
      enrolled: s.enrolled.toLocaleString("en"),
      sent: s.emailsSent.toLocaleString("en"),
      replied: s.emailsSent ? `${s.replyRate}%` : "—",
      status: <SequenceStatusChip status={s.activity ?? s.status} />,
    };
  });

  return (
    <Page>
      <PageHeading
        title="Overview"
        meta={`${sending} ${sending === 1 ? "sequence" : "sequences"} sending · ${mailboxes.length} ${mailboxes.length === 1 ? "mailbox" : "mailboxes"} · ${pipeline.total.toLocaleString("en")} leads`}
      />

      <GettingStarted onboarding={onboarding} mcpUrl={mcpUrl()} />

      <section aria-label="Results" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-5">
        {metrics.map(([name, value, outcome]) => (
          <StatTile key={name} label={name} value={outcome && value !== "0" ? <span className="text-kit-accent-ink">{value}</span> : value} />
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(510px,1fr)_minmax(0,380px)]">
        <Card className="self-start">
          <CardHead
            title={
              <>
                Needs you {needYou > 0 && <CountBadge>{needYou}</CountBadge>}
              </>
            }
          >
            <Link href="/app/inbox" className={headLink}>
              Open inbox →
            </Link>
          </CardHead>
          {needs.length === 0 ? (
            <p className="px-[18px] py-5 text-[15px] leading-[1.5] text-kit-muted">Nothing waiting. New replies show up here within a couple of minutes.</p>
          ) : (
            needs.map((n, i) => (
              <div key={i} className="flex min-h-[65px] flex-wrap items-center gap-x-3.5 gap-y-1.5 border-b border-kit-line px-[18px] py-2.5 last:border-0">
                <span
                  aria-hidden
                  className={`grid size-[34px] shrink-0 place-items-center rounded-full text-[13px] font-semibold ${n.warn ? "bg-kit-danger-soft text-kit-danger" : "border border-kit-line bg-white text-kit-accent-ink"}`}
                >
                  {n.warn ? "!" : initials(n.who)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[14px] leading-[1.45] font-medium text-kit-text">{n.who}</span>
                  <span className="truncate text-[13px] leading-[1.45] text-kit-muted">{n.sub}</span>
                </span>
                {/* On a phone these two go on a line of their own, under the name. */}
                <span className="flex items-center gap-2.5 max-sm:order-last max-sm:w-full max-sm:pl-12 sm:gap-3.5">
                  <span className="sm:w-[116px]">
                    <Chip tone={n.look[0]} icon={n.look[1]}>
                      {n.chip}
                    </Chip>
                  </span>
                  <span className="text-[13px] whitespace-nowrap text-kit-muted sm:w-[104px]">{n.state}</span>
                </span>
                <ButtonLink href={n.href} variant={n.primary ? "primary" : "outline"} size="sm" className="sm:w-[92px]" aria-label={`${n.action}: ${n.who}`}>
                  {n.action}
                </ButtonLink>
              </div>
            ))
          )}
        </Card>

        <Card className="self-start">
          <CardHead title="Pipeline">
            <span className="text-[13px] text-kit-muted">{pipeline.total.toLocaleString("en")} leads</span>
          </CardHead>
          {pipeline.total === 0 ? (
            <EmptyState icon={Waves} title="No leads yet">
              Ask your agent to “find 50 social media agency founders in Spain” and they’ll land here.
            </EmptyState>
          ) : (
            <>
              <dl className="flex flex-col gap-2 px-[18px] py-4">
                {STAGES.map((s) => {
                  const n = pipeline.stages[s];
                  return (
                    <div key={s} className="flex items-center text-[14px] leading-[21px]">
                      <dt className="w-[84px] shrink-0 text-kit-muted">{s}</dt>
                      <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-kit-soft">
                        <span
                          className={`block h-full ${s === "meeting" || s === "won" ? "bg-kit-accent" : s === "lost" ? "bg-kit-line-strong" : "bg-kit-ink"}`}
                          style={{ width: `${Math.max(n ? 2 : 1, (n / max) * 100)}%` }}
                        />
                      </span>
                      <dd className="min-w-[60px] pl-2 text-right font-label text-[13px] text-kit-text">{n.toLocaleString("en")}</dd>
                    </div>
                  );
                })}
              </dl>
              <div className="flex justify-between border-t border-kit-line px-[18px] py-2.5 text-[13px] leading-5">
                <span className="text-kit-muted">Contacted → meeting</span>
                <span className="font-label font-medium text-kit-text">{contacted ? `${((meetings / contacted) * 100).toFixed(1)}%` : "—"}</span>
              </div>
            </>
          )}
        </Card>
      </div>

      <Card>
        <CardHead title="Sequences">
          <Link href="/app/sequences" className={headLink}>
            All sequences →
          </Link>
        </CardHead>
        {list.length === 0 ? (
          <EmptyState icon={Mail} title="No sequences yet">
            Ask your agent to “write a 3-step sequence for this table and show me a preview”.
          </EmptyState>
        ) : (
          <>
            <Table label="Sequences" className="max-sm:hidden">
              <TableHead>
                <Th className="first:!pl-[18px]">Sequence</Th>
                {["Enrolled", "Sent", "Replied", "Status"].map((h) => (
                  <Th key={h} className="w-[17%] lg:w-[136px]">
                    {h}
                  </Th>
                ))}
              </TableHead>
              <tbody>
                {list.map((s) => (
                  <Tr key={s.id}>
                    <Td className="first:!pl-[18px]">
                      <Link href={s.href} className={`rounded-sm font-medium underline-offset-4 hover:underline ${focusRing}`}>
                        {s.name}
                      </Link>
                    </Td>
                    <Td className="font-label text-[13px]">{s.enrolled}</Td>
                    <Td className="font-label text-[13px]">{s.sent}</Td>
                    <Td className="font-label text-[13px] font-medium">{s.replied}</Td>
                    <Td>{s.status}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <div className="sm:hidden">
              {list.map((s) => (
                <Link key={s.id} href={s.href} className={`flex flex-col gap-1 border-b border-kit-line px-[18px] py-3 last:border-0 focus-visible:!outline-offset-[-2px] ${focusRing}`}>
                  <span className="flex items-center justify-between gap-3">
                    <span className="min-w-0 text-[14px] leading-[1.45] font-medium break-words text-kit-text">{s.name}</span>
                    {s.status}
                  </span>
                  <span className="text-[13px] leading-[1.45] text-kit-muted">
                    {s.enrolled} enrolled · {s.sent} sent · {s.replied} replied
                  </span>
                </Link>
              ))}
            </div>
          </>
        )}
      </Card>
    </Page>
  );
});
