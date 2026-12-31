import { ArrowLeft, ArrowRight, Inbox, Reply as ReplyIcon, Sparkles } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Reply } from "@meerko/sdk";
import { drawnFor } from "@/components/app/drawn-for";
import { DraftPanel } from "@/components/app/draft-panel";
import { InboxLive, LoadOlder } from "@/components/app/inbox-live";
import { MailboxAlert } from "@/components/app/mailbox-alert";
import { NextStep } from "@/components/app/next-step";
import { IntentChip } from "@/components/app/outreach-chips";
import { Thread } from "@/components/app/thread";
import { formatWhen, Page } from "@/components/app/ui";
import { focusRing, linkClass } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeading } from "@/components/ui/heading";
import { AgentHint } from "@/components/ui/notice";
import { Tabs } from "@/components/ui/tabs";
import { conversationOf, conversations, needsAnswer, preview } from "@/lib/inbox";
import { inboxStamp, readInbox, viewOf, views, type View } from "@/lib/inbox-views";
import { load } from "@/lib/meerko";

// One entry per conversation on the left, the thread as a chat on the right, and the draft docked under it.

/** How many pages of replies one visit can load, and how far back a linked conversation is looked for. */
const MAX_PAGES = 50;
const SEARCH_PAGES = 10;

export default drawnFor(async function InboxPage({ searchParams }: { searchParams: Promise<{ view?: string; reply?: string; open?: string; pages?: string }> }) {
  const sp = await searchParams;
  const view = viewOf(sp.view);
  const pages = Math.min(Math.max(Math.trunc(Number(sp.pages)) || 1, 1), MAX_PAGES);
  // `?reply=` (also what Slack links to) opens the conversation that reply belongs to; `open` keeps the one on screen.
  const wanted = sp.reply ?? sp.open;
  const [inbox, onboarding, mailboxes] = await load((c) => Promise.all([readInbox(c, view), c.getOnboarding(), c.listMailboxes()]));
  const { drafts, needYou } = inbox;
  const replies = [...inbox.page.replies];
  let convs = conversations(replies, drafts);
  let next = inbox.page.next;
  let loaded = 1;
  while (next && (loaded < pages || (wanted && loaded < SEARCH_PAGES && !conversationOf(convs, wanted)))) {
    const before = next;
    const older = await load((c) => c.repliesPage({ ...views[view].opts, limit: 100, before }));
    replies.push(...older.replies);
    convs = conversations(replies, drafts);
    next = older.next;
    loaded++;
  }
  const current = conversationOf(convs, wanted);
  // Always in the address, so a new reply at the top of the list doesn't open another conversation while someone writes.
  if (!current && convs[0]) redirect(`/app/inbox?${new URLSearchParams({ view, open: convs[0].latest.id, ...(pages > 1 ? { pages: String(pages) } : {}) })}`);
  const selected: Reply | undefined = current?.latest;
  const draft = current?.draft;
  // An answer goes to the newest reply still waiting for one, else the newest.
  const answerTo = current ? ([...current.replies].reverse().find(needsAnswer) ?? current.latest) : undefined;
  const waiting = !!answerTo && needsAnswer(answerTo);
  // The user's own email is the latest in the conversation, and nothing is waiting on them.
  const answered = !waiting && selected?.thread.at(-1)?.direction === "out";
  const href = (o: { view?: View; reply?: string; open?: string; pages?: number }) => {
    const n = o.pages ?? (o.view ? 1 : loaded);
    return `?${new URLSearchParams({ view: o.view ?? view, ...(o.reply ? { reply: o.reply } : {}), ...(o.open ? { open: o.open } : {}), ...(n > 1 ? { pages: String(n) } : {}) })}`;
  };
  // On a phone the list and the conversation take turns: a picked conversation shows its thread, with a way back.
  const picked = !!sp.reply && !!selected;
  const name = (r: Reply) => (r.row?.first_name ? `${r.row.first_name} ${r.row.last_name ?? ""}`.trim() : r.from);
  const who = (r: Reply) => [r.row?.title, r.row?.company].filter(Boolean).map(String).join(" @ ");
  const initials = (s: string) =>
    s
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
  const ready = convs.filter((c) => c.draft).length;

  // A reply goes from the mailbox that got it. With one mailbox, or all of them down, that's settled; when only some
  // are, the sequence says which mailbox this lead has.
  const lost = mailboxes.filter((m) => m.status === "error").map((m) => m.email);
  const allLost = lost.length > 0 && lost.length === mailboxes.length;
  const sequenceId = answerTo?.sequenceId;
  const leadMailbox =
    lost.length > 0 && !allLost && sequenceId
      ? await load((c) => c.sequenceRecipients(sequenceId).then((rs) => rs.find((r) => r.email.toLowerCase() === answerTo.from.toLowerCase())?.mailboxEmail, () => null))
      : null;
  const blocked = allLost || (!!leadMailbox && lost.includes(leadMailbox));

  return (
    <Page className={`lg:h-[calc(100dvh-52px-var(--strip,0px))] ${lost.length ? "lg:min-h-[760px]" : "lg:min-h-[640px]"}`}>
      <InboxLive view={view} stamp={inboxStamp(inbox)} />
      <div className={picked ? "max-lg:hidden" : ""}>
        <PageHeading
          title="Inbox"
          meta={`${needYou} need you · ${ready} ${ready === 1 ? "draft" : "drafts"} ready`}
          actions={
            <Tabs
              label="Filter replies"
              value={view}
              items={(Object.keys(views) as View[]).map((v) => ({ value: v, label: views[v].label, href: href({ view: v }), count: v === "needs" && needYou > 0 ? needYou : undefined }))}
            />
          }
        />
      </div>

      {lost.length > 0 && (
        <MailboxAlert action="Reconnect in Settings">
          Meerko lost access to {lost.join(", ")}.{" "}
          {allLost
            ? `New replies don't arrive and nothing can be sent until you reconnect ${lost.length === 1 ? "it" : "them"}.`
            : `${lost.length === 1 ? "Its replies don't arrive and it can't send until you reconnect it" : "Their replies don't arrive and they can't send until you reconnect them"}. Your other mailboxes keep working.`}
        </MailboxAlert>
      )}

      <div
        className={`flex min-h-[420px] flex-1 overflow-hidden border-kit-line bg-white lg:min-h-0 ${
          convs.length ? "border-y max-sm:-mx-4 sm:rounded-kit-lg sm:border" : "rounded-kit-lg border"
        }`}
      >
        {convs.length === 0 ? (
          <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] place-items-center *:max-w-full">
            {view === "needs" ? (
              <EmptyState
                figure="/kit/layers.webp"
                title="All caught up"
                actions={
                  <span className="flex flex-wrap justify-center gap-x-6 gap-y-2">
                    <Link href={href({ view: "all" })} className={linkClass}>
                      All replies <ArrowRight aria-hidden />
                    </Link>
                    <Link href={href({ view: "automatic" })} className={linkClass}>
                      Automatic <ArrowRight aria-hidden />
                    </Link>
                  </span>
                }
              >
                Meerko checks your inbox about every minute.
              </EmptyState>
            ) : (
              <EmptyState
                title="Nothing here yet"
                actions={
                  <div className="w-[560px] max-w-full">
                    <NextStep onboarding={onboarding} />
                  </div>
                }
              >
                Replies to your sequences land here. Meerko stops the sequence for anyone who answers.
              </EmptyState>
            )}
          </div>
        ) : (
          <>
            <section
              aria-label="Conversations"
              className={`min-h-0 w-full shrink-0 flex-col overflow-y-auto border-kit-line lg:flex lg:w-[300px] lg:border-r xl:w-[372px] ${picked ? "hidden" : "flex"}`}
            >
              {convs.map((c) => {
                const r = c.latest;
                const on = c.key === current?.key;
                const messages = r.thread.length || 1;
                const said = preview(r.body, r.subject);
                return (
                  <Link
                    key={c.key}
                    href={href({ reply: r.id })}
                    aria-current={on ? "true" : undefined}
                    className={`relative flex flex-col gap-2 border-b border-kit-line px-4 py-3.5 transition-colors hover:bg-kit-surface focus-visible:!outline-offset-[-2px] ${focusRing} ${on ? "lg:bg-kit-surface" : ""}`}
                  >
                    {on && <span className="absolute inset-y-0 left-0 hidden w-[3px] bg-kit-ink lg:block" />}
                    <span className="flex min-w-0 items-baseline gap-2">
                      {c.open > 0 && <span className="size-[7px] shrink-0 self-center rounded-full bg-kit-ink" />}
                      <span className={`truncate text-[15px] text-kit-text ${c.open ? "font-semibold" : "font-medium"}`}>{name(r)}</span>
                      {!!r.row?.company && <span className="truncate text-[14px] text-kit-muted">{String(r.row.company)}</span>}
                      <span className="ml-auto shrink-0 font-label text-[12px] text-kit-muted">{formatWhen(r.receivedAt)}</span>
                    </span>
                    <span className={`line-clamp-2 text-[14px] leading-[1.45] break-words ${said && c.open ? "text-kit-text" : "text-kit-muted"}`}>
                      {said ? `“${said}”` : <span className="italic">No message text{r.subject ? ` · ${r.subject}` : ""}</span>}
                    </span>
                    <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <IntentChip intent={r.intent} />
                      {c.draft ? (
                        <Chip tone="waiting" icon={Sparkles}>
                          draft ready
                        </Chip>
                      ) : (
                        c.open > 0 && (
                          <Chip tone="outline" icon={ReplyIcon}>
                            reply needed
                          </Chip>
                        )
                      )}
                    </span>
                    <span className="min-w-0 truncate font-label text-[12px] text-kit-muted">
                      {messages} {messages === 1 ? "msg" : "msgs"}
                      {r.sequenceName && ` · ${r.sequenceName}`}
                    </span>
                  </Link>
                );
              })}
              {next && loaded < MAX_PAGES && <LoadOlder href={href({ pages: loaded + 1, ...(sp.reply ? { reply: selected?.id } : { open: selected?.id }) })} />}
            </section>

            <section aria-label="Conversation" className={`min-h-0 min-w-0 flex-1 flex-col lg:flex ${picked ? "flex" : "hidden"}`}>
              {!current || !selected || !answerTo ? (
                <div className="grid flex-1 place-items-center">
                  <EmptyState icon={Inbox} title="No conversation selected">
                    Replies to your sequences land here. Meerko stops the sequence for anyone who answers.
                  </EmptyState>
                </div>
              ) : (
                <>
                  <header className="flex flex-col gap-3 border-b border-kit-line px-4 py-3.5 sm:px-5">
                    <Link href={href({})} className={`${linkClass} w-fit !text-kit-muted hover:!text-kit-text lg:hidden`}>
                      <ArrowLeft aria-hidden /> All conversations
                    </Link>
                    <div className="flex items-center gap-3">
                      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-kit-soft text-[13px] font-semibold text-kit-muted">
                        {initials(name(selected))}
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <h2 className="flex flex-wrap items-baseline gap-x-2.5 text-kit-text">
                          <span className="min-w-0 font-head text-[18px] leading-snug font-semibold break-words">{name(selected)}</span>
                          {who(selected) && <span className="min-w-0 text-[14px] font-normal break-words text-kit-muted">{who(selected)}</span>}
                        </h2>
                        <p className="truncate text-[13px] text-kit-muted">{[selected.from, selected.sequenceName].filter(Boolean).join(" · ")}</p>
                      </div>
                      <div className="flex shrink-0 flex-wrap justify-end gap-1.5 max-sm:flex-col max-sm:items-end">
                        <IntentChip intent={selected.intent} />
                        {current.replies.length > 1 && <Chip>{current.replies.length} replies</Chip>}
                      </div>
                    </div>
                  </header>

                  {/* Reversed so a long thread opens at its newest message; `mb-auto` keeps a short one at the top. */}
                  <div
                    tabIndex={0}
                    role="group"
                    aria-label="Messages"
                    className={`flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-4 py-5 focus-visible:!outline-offset-[-2px] sm:px-5 ${focusRing}`}
                  >
                    <div className="mb-auto">
                      <Thread messages={selected.thread} prospect={name(selected)} highlightId={waiting ? answerTo.id : undefined} />
                    </div>
                  </div>

                  {/* Yellow only while a draft waits for approval. When it's short of room the text box shrinks, not the buttons. */}
                  <footer className={`flex shrink-0 flex-col overflow-y-auto px-4 py-4 sm:px-5 lg:max-h-[60%] ${draft ? "border-t-2 border-kit-accent bg-kit-accent-soft" : "border-t border-kit-line bg-white"}`}>
                    <DraftPanel
                      key={current.key}
                      conversation={current.key}
                      replyId={answerTo.id}
                      intent={answerTo.intent}
                      draft={draft ? { id: draft.id, body: draft.body } : null}
                      answered={answered}
                      waiting={waiting}
                      blocked={blocked}
                    />
                    {!draft && !answered && (
                      <div className="pt-4">
                        <AgentHint command="draft replies to my new replies">Or let your AI draft it.</AgentHint>
                      </div>
                    )}
                  </footer>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </Page>
  );
});
