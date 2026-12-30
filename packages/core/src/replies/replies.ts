import type { MicrosoftOAuth } from "../mail/outlook.ts";
import {
  and,
  asc,
  desc,
  enrollments,
  eq,
  isNotNull,
  isNull,
  lte,
  mailboxes,
  messages,
  replyDrafts,
  sequences,
  sequenceSteps,
  sql,
  suppressions,
  tableRows,
  type Db,
  type SQL,
} from "@meerko/db";
import { mailClient, type InboundRef, type ListTimings, type MailClient } from "../mail/client.ts";
import { GmailError, type GmailMessage, type GoogleOAuth } from "../mail/gmail.ts";
import { ImapSessionPool, type ImapConnectors } from "../mail/imap-common.ts";
import { addressOf, bodyText, header, stripQuoted } from "../mail/parse.ts";
import { markMailboxError } from "../mailboxes.ts";
import { EncryptionNotConfiguredError, type SecretBox } from "../provider-keys.ts";
import { advanceStage } from "../pipeline.ts";
import { canStillBeEmailed } from "../sending/next-email.ts";
import { unsubscribe } from "../sending/sender.ts";
import { NotFoundError } from "../tables.ts";
import { AGENT_INTENTS, classifyByRules, type AgentIntent, type RuleIntent } from "./classify.ts";

/** Re-scan this much before the last check, so mail delivered late isn't missed. Duplicates are ignored. */
const OVERLAP_MS = 60 * 60_000;
/** Only threads with an email sent in this window are watched. */
const WATCH_DAYS = 60;
/**
 * The longest one mailbox's scan may take before it's dropped for this tick (scans take a few seconds). A mail server
 * that stops answering would otherwise hold the whole tick past Cloud Scheduler's deadline.
 */
export const MAILBOX_SCAN_TIMEOUT_MS = 30_000;
/**
 * How long a dropped scan's connection may still finish the command it's on: a slow mail server's sign-in is then kept
 * for the next tick instead of starting over each time. One that hasn't answered by then is closed, since a server
 * that stopped answering never will. The tick doesn't wait for it either way.
 */
export const DROPPED_SCAN_GRACE_MS = 60_000;
/** Gmail IMAP sessions kept signed in from one tick's scan to the next. */
const scanSessions = new ImapSessionPool();
/** Header fetches run at once, for mail whose sender the listing didn't give (the Gmail API lists ids only). */
const SENDER_LOOKUPS_AT_ONCE = 8;
/**
 * A sent email whose copy the sender couldn't find (over IMAP) is looked for again a minute after it went out, then
 * after twice as long on each miss: the tenth and last look is about 8.5 hours after the send. Gmail indexes a sent
 * copy within seconds, so one still missing by then won't turn up, and a reply to it is matched by its sender.
 */
const THREAD_LOOKUP_FIRST_WAIT_MINUTES = 1;
export const MAX_THREAD_LOOKUPS = 10;
/** Looks for sent copies per mailbox and tick, each a few round trips, so a backlog can't fill the scan's time. */
const THREAD_LOOKUPS_PER_TICK = 5;

class ScanTimedOut extends Error {}

/** Where one mailbox's scan spent its time, for the tick's log line. Counts and timings only: no addresses or subjects. */
export interface ScanStats {
  /** The step the scan was on when it ended: "done", or the one it was dropped in. */
  stage: "threads" | "list" | "senders" | "record" | "done";
  /** Messages the listing returned, and how many of them weren't stored already. */
  listed: number;
  fresh: number;
  /** Header-only fetches, each one round trip, for mail outside watched threads whose sender the listing didn't give. */
  senderLookups: number;
  /** Messages fetched in full and recorded. */
  recorded: number;
  /** Milliseconds per finished step: filling in thread ids, the listing, sender lookups, recording. */
  steps: { threads: number; list: number; senders: number; record: number };
  /** Where the listing's time went. A scan dropped while listing has no time for the part it was dropped in. */
  listing: ListTimings;
}

const newStats = (): ScanStats => ({
  stage: "threads",
  listed: 0,
  fresh: 0,
  senderLookups: 0,
  recorded: 0,
  steps: { threads: 0, list: 0, senders: 0, record: 0 },
  listing: {},
});

export interface ReplyDeps {
  box: SecretBox | null;
  oauth?: GoogleOAuth;
  now?: () => Date;
  fetch?: typeof fetch;
  imap?: ImapConnectors;
  microsoft?: MicrosoftOAuth;
  /**
   * Checked before each mailbox: true stops the scan, leaving the mailboxes not reached for the next tick. With it,
   * the scan starts at a random mailbox, so a slow one early in the list can't keep the later ones from ever being
   * scanned.
   */
  stop?: () => boolean;
  random?: () => number;
  /** Overrides MAILBOX_SCAN_TIMEOUT_MS (tests). */
  mailboxTimeoutMs?: number;
  /** Overrides DROPPED_SCAN_GRACE_MS (tests). */
  dropGraceMs?: number;
  /** Where signed-in Gmail IMAP sessions wait for the next tick. Defaults to one shared by every tick in the process. */
  sessions?: ImapSessionPool;
}

export interface ReplyTickResult {
  scanned: number;
  replies: number;
  bounces: number;
  unsubscribes: number;
  outOfOffice: number;
  /** Mailboxes left for the next tick because the tick's time budget ran out. */
  unscannedMailboxes?: number;
  /** The mailbox that took longest to scan, and where its time went, to find a slow one from the tick's log line. */
  slowest?: { mailboxId: string; ms: number } & ScanStats;
  /**
   * Mailboxes whose scan ran past MAILBOX_SCAN_TIMEOUT_MS and was dropped. They stay active and keep their last check
   * time, so the next tick scans the same mail again.
   */
  timedOutMailboxes?: string[];
}

interface Watched {
  enrollmentId: string;
  workspaceId: string;
  email: string;
  originalSubject: string;
}

/**
 * Scans each connected inbox for new mail in Meerko threads (or from enrolled addresses), stores those
 * messages, and acts on them: a reply stops the person's sequences, a bounce or unsubscribe request
 * suppresses the address, and an out-of-office is recorded without stopping anything.
 * Mail unrelated to a sequence is never fetched in full or stored.
 */
export async function runReplyTick(db: Db, deps: ReplyDeps): Promise<ReplyTickResult> {
  if (!deps.box) throw new EncryptionNotConfiguredError();
  const now = (deps.now ?? (() => new Date()))();
  const result: ReplyTickResult = { scanned: 0, replies: 0, bounces: 0, unsubscribes: 0, outOfOffice: 0 };
  const watchFrom = new Date(now.getTime() - WATCH_DAYS * 24 * 60 * 60_000).toISOString();

  const all = await db.select().from(mailboxes).where(eq(mailboxes.status, "active"));
  const offset = deps.stop && all.length ? Math.floor((deps.random ?? Math.random)() * all.length) % all.length : 0;
  const boxes = [...all.slice(offset), ...all.slice(0, offset)];
  for (const [i, mb] of boxes.entries()) {
    if (deps.stop?.()) {
      result.unscannedMailboxes = boxes.length - i;
      break;
    }
    const began = Date.now();
    let client: MailClient | undefined;
    const dropped = new AbortController();
    // Opened only when the mailbox has something to check, and never once its scan was dropped.
    const open = () => {
      dropped.signal.throwIfAborted();
      return (client ??= mailClient(mb, {
        box: deps.box!,
        oauth: deps.oauth,
        microsoft: deps.microsoft,
        fetch: deps.fetch,
        imap: deps.imap,
        db,
        sessions: deps.sessions ?? scanSessions,
      }));
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stats = newStats();
    let scanning: Promise<void> | undefined;
    try {
      scanning = scanMailbox(db, mb, open, now, watchFrom, result, stats, dropped.signal);
      // A dropped scan may still fail later, once its connection is gone; nothing waits for it then.
      scanning.catch(() => {});
      const limit = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new ScanTimedOut()), deps.mailboxTimeoutMs ?? MAILBOX_SCAN_TIMEOUT_MS);
      });
      await Promise.race([scanning, limit]);
    } catch (err) {
      if (err instanceof ScanTimedOut) {
        // Not an error of the mailbox's: it stays active, keeps its last check time, and the next tick tries again.
        dropped.abort();
        // The scan stops before its next step. If the command it's on finishes within the grace, its client closes,
        // which keeps a Gmail IMAP session signed in for the next tick; otherwise its connection is dropped.
        const grace = setTimeout(() => client?.abort?.(), deps.dropGraceMs ?? DROPPED_SCAN_GRACE_MS);
        grace.unref?.();
        scanning!
          .catch(() => {})
          .then(() => {
            clearTimeout(grace);
            return client?.close();
          })
          .catch(() => {});
        (result.timedOutMailboxes ??= []).push(mb.id);
      } else if (err instanceof GmailError && err.needsReconnect) await markMailboxError(db, mb.id, err.message);
      else throw err;
    } finally {
      clearTimeout(timer);
      // A dropped scan's client closes once the scan stops, above.
      if (!dropped.signal.aborted) await client?.close();
      const ms = Date.now() - began;
      // A copy: a dropped scan may still update its own stats until it reaches its next step.
      if (!result.slowest || ms > result.slowest.ms) result.slowest = { mailboxId: mb.id, ms, ...stats, steps: { ...stats.steps }, listing: { ...stats.listing } };
    }
  }
  return result;
}

type MailboxRow = typeof mailboxes.$inferSelect;

/** `dropped` aborts once the tick gave up on this scan: it then stops before its next step, and records no check time. */
async function scanMailbox(
  db: Db,
  mb: MailboxRow,
  open: () => MailClient,
  now: Date,
  watchFrom: string,
  result: ReplyTickResult,
  stats: ScanStats,
  dropped: AbortSignal,
) {
  let stepBegan = Date.now();
  const finish = (step: keyof ScanStats["steps"], next: ScanStats["stage"]) => {
    stats.steps[step] = Date.now() - stepBegan;
    stats.stage = next;
    stepBegan = Date.now();
  };
  await fillMissingThreadIds(db, mb.id, open, now, watchFrom, dropped);
  // Threads this mailbox started for a sequence, with the first step's subject. A lead whose sent copy was never
  // found has no thread id, and is still watched: a reply from them is matched by its sender.
  const watched = await db
    .selectDistinctOn([enrollments.id], {
      enrollmentId: enrollments.id,
      workspaceId: sequences.workspaceId,
      email: enrollments.email,
      threadId: enrollments.gmailThreadId,
      messageIds: enrollments.messageIds,
      originalSubject: sequenceSteps.subject,
      firstSentAt: sql<string>`(select min(${messages.sentAt}) from ${messages} where ${messages.enrollmentId} = ${enrollments.id})`,
    })
    .from(enrollments)
    .innerJoin(sequences, eq(enrollments.sequenceId, sequences.id))
    .innerJoin(sequenceSteps, and(eq(sequenceSteps.sequenceId, sequences.id), eq(sequenceSteps.position, 0)))
    .where(
      and(
        // The mailbox this lead was emailed from (rotation spreads a sequence over several).
        eq(enrollments.mailboxId, mb.id),
        sql`exists (select 1 from ${messages} where ${messages.enrollmentId} = ${enrollments.id} and ${messages.sentAt} >= ${watchFrom})`,
      ),
    );
  if (watched.length === 0) return finish("threads", "done");

  const byThread = new Map<string, Watched>();
  const byEmail = new Map<string, Watched>();
  for (const w of watched) {
    const entry = { enrollmentId: w.enrollmentId, workspaceId: w.workspaceId, email: w.email, originalSubject: w.originalSubject ?? "" };
    if (w.threadId) byThread.set(w.threadId, entry);
    // Generic IMAP replies are matched by the Message-IDs they answer.
    for (const id of w.messageIds) byThread.set(id, entry);
    byEmail.set(w.email, entry);
  }

  const earliest = Math.min(...watched.map((w) => Date.parse(w.firstSentAt)));
  const since = Math.max(earliest, (mb.repliesCheckedAt?.getTime() ?? earliest) - OVERLAP_MS);

  finish("threads", "list");
  const client = open();
  const { listing } = stats;
  let partBegan = Date.now();
  // Already open when sent copies were looked for above, or when the last tick left its session signed in; then this
  // takes next to no time.
  if (client.open) {
    await client.open();
    listing.connect = Date.now() - partBegan;
    dropped.throwIfAborted();
  }
  const ids = await client.listInbound(new Date(since), listing);
  partBegan = Date.now();
  const known = new Set(
    (
      await db
        .select({ gmailId: messages.gmailId })
        .from(messages)
        .where(and(eq(messages.mailboxId, mb.id), sql`${messages.gmailId} in ${ids.length ? ids.map((i) => i.id) : [""]}`))
    ).map((m) => m.gmailId),
  );
  listing.db = Date.now() - partBegan;

  const fresh = ids.filter((m) => !known.has(m.id));
  stats.listed = ids.length;
  stats.fresh = fresh.length;
  result.scanned += fresh.length;
  finish("list", "senders");

  // Mail outside our threads matters only if an enrolled person wrote in fresh, which its sender tells. Most
  // listings carry the sender; for the rest, a cheap header-only fetch, a few at a time.
  const inThread = (m: InboundRef) => byThread.get(m.threadId) ?? m.refs?.map((r) => byThread.get(r)).find(Boolean);
  const senders = new Map(fresh.filter((m) => m.from !== undefined).map((m) => [m.id, m.from!]));
  await eachAtMost(
    fresh.filter((m) => !inThread(m) && m.from === undefined),
    SENDER_LOOKUPS_AT_ONCE,
    async ({ id }) => {
      dropped.throwIfAborted();
      stats.senderLookups++;
      senders.set(id, addressOf(header(await client.getMessage(id, "metadata", ["From"]), "From")));
    },
  );
  finish("senders", "record");

  for (const m of fresh) {
    dropped.throwIfAborted();
    const target = inThread(m) ?? byEmail.get(senders.get(m.id) ?? "");
    if (!target) continue;
    const full = await client.getMessage(m.id, "full");
    stats.recorded++;
    const intent = await recordInbound(db, mb.id, mb.email, target, full);
    if (intent === undefined) continue;
    if (intent === "bounce") result.bounces++;
    else if (intent === "unsubscribe") result.unsubscribes++;
    else if (intent === "out_of_office") result.outOfOffice++;
    else result.replies++;
  }
  dropped.throwIfAborted();
  await db.update(mailboxes).set({ repliesCheckedAt: now }).where(eq(mailboxes.id, mb.id));
  finish("record", "done");
}

/** Runs `fn` on each item, at most `limit` at a time. The first failure stops the rest from starting, and is thrown. */
async function eachAtMost<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  let next = 0;
  let failed = false;
  const worker = async () => {
    while (!failed && next < items.length) {
      try {
        await fn(items[next++]!);
      } catch (err) {
        failed = true;
        throw err;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

/**
 * Over IMAP a sent email's Gmail ids come from finding its copy, which can lag the send. Looks up the ones still
 * missing whose next look is due (see THREAD_LOOKUP_FIRST_WAIT_MINUTES), so their threads are watched for replies.
 */
async function fillMissingThreadIds(db: Db, mailboxId: string, open: () => MailClient, now: Date, watchFrom: string, dropped: AbortSignal) {
  const due = sql`${messages.sentAt} + interval '${sql.raw(String(THREAD_LOOKUP_FIRST_WAIT_MINUTES))} minute' * power(2, ${messages.threadLookups})`;
  const missing = await db
    .select({ id: messages.id, enrollmentId: messages.enrollmentId, rfcMessageId: messages.rfcMessageId })
    .from(messages)
    .where(
      and(
        eq(messages.mailboxId, mailboxId),
        eq(messages.direction, "out"),
        isNull(messages.gmailThreadId),
        isNotNull(messages.rfcMessageId),
        sql`${messages.sentAt} >= ${watchFrom}`,
        sql`${messages.threadLookups} < ${MAX_THREAD_LOOKUPS}`,
        sql`${due} <= ${now.toISOString()}::timestamptz`,
      ),
    )
    // The longest overdue first.
    .orderBy(asc(due))
    .limit(THREAD_LOOKUPS_PER_TICK);
  if (!missing.length) return;
  const client = open();
  if (!client.findByMessageId) return;
  for (const m of missing) {
    const found = await client.findByMessageId(m.rfcMessageId!);
    dropped.throwIfAborted();
    if (!found.id || !found.threadId) {
      await db
        .update(messages)
        .set({ threadLookups: sql`${messages.threadLookups} + 1` })
        .where(eq(messages.id, m.id));
      continue;
    }
    await db.update(messages).set({ gmailId: found.id, gmailThreadId: found.threadId }).where(eq(messages.id, m.id));
    if (m.enrollmentId) {
      await db
        .update(enrollments)
        .set({ gmailThreadId: found.threadId })
        .where(and(eq(enrollments.id, m.enrollmentId), isNull(enrollments.gmailThreadId)));
    }
  }
}

/** Stores one inbound message and applies its effect. Returns undefined if it was already stored. */
async function recordInbound(db: Db, mailboxId: string, mailboxEmail: string, target: Watched, msg: GmailMessage) {
  const replyText = stripQuoted(bodyText(msg));
  const intent: RuleIntent | null = classifyByRules(msg, replyText, target.originalSubject);

  const inserted = await db
    .insert(messages)
    .values({
      workspaceId: target.workspaceId,
      mailboxId,
      enrollmentId: target.enrollmentId,
      direction: "in",
      gmailId: msg.id,
      gmailThreadId: msg.threadId,
      rfcMessageId: header(msg, "Message-ID") ?? null,
      fromEmail: addressOf(header(msg, "From")) || "unknown",
      toEmail: mailboxEmail,
      subject: header(msg, "Subject") ?? null,
      body: replyText || msg.snippet || "",
      intent,
      // Rule-handled messages need no human attention; real replies wait in the inbox.
      handledAt: intent ? new Date() : null,
      sentAt: msg.internalDate ? new Date(Number(msg.internalDate)) : new Date(),
    })
    .onConflictDoNothing()
    .returning({ id: messages.id });
  if (inserted.length === 0) return undefined;

  if (intent === "bounce") {
    await db.transaction(async (tx) => {
      await tx.insert(suppressions).values({ workspaceId: target.workspaceId, email: target.email, reason: "bounced" }).onConflictDoNothing();
      await stopPerson(tx, target.workspaceId, target.email, "bounced");
    });
  } else if (intent === "unsubscribe") {
    await unsubscribe(db, target.workspaceId, target.email);
  } else if (intent === null) {
    // A human answered: stop every sequence to them in this workspace, finished ones included for stats,
    // and move their lead forward in the pipeline.
    await stopPerson(db, target.workspaceId, target.email, "replied", true);
    const [en] = await db.select({ rowId: enrollments.rowId }).from(enrollments).where(eq(enrollments.id, target.enrollmentId));
    if (en) await advanceStage(db, [en.rowId], "replied");
  }
  return intent;
}

async function stopPerson(
  db: Pick<Db, "update">,
  workspaceId: string,
  email: string,
  state: "replied" | "bounced",
  includeCompleted = false,
) {
  await db
    .update(enrollments)
    .set({ state, nextSendAt: null })
    .where(
      and(
        eq(enrollments.email, email),
        includeCompleted ? sql`(${enrollments.state} = 'completed' or ${canStillBeEmailed()})` : canStillBeEmailed(),
        sql`${enrollments.sequenceId} in (select id from ${sequences} where ${sequences.workspaceId} = ${workspaceId})`,
      ),
    );
}

// ---------- Inbox for the user's agent ----------

export interface ListRepliesOptions {
  sequenceId?: string;
  intent?: string;
  /** Only replies no one has classified yet (the default). */
  unclassified?: boolean;
  /** Include out-of-office, bounces and unsubscribes (hidden by default). */
  includeAutomatic?: boolean;
  /** Only out-of-office, bounces and unsubscribes. */
  automatic?: boolean;
  /** What waits on the person: replies from people, labelled or not, until they're answered or marked as done. */
  needsYou?: boolean;
  /** A reply's id: only replies older than it, to page back. */
  before?: string;
  limit?: number;
}

/** What the rules handle on their own: these never wait on anyone. */
const AUTOMATIC = sql`('bounce', 'out_of_office', 'unsubscribe')`;

/** An inbound message nobody has dealt with: not marked as done, and no answer written since in its conversation. */
export const unanswered = () =>
  sql`${messages.handledAt} is null and not exists (
    select 1 from ${messages} answer
    where answer.direction = 'out' and answer.step is null and answer.workspace_id = ${messages.workspaceId} and answer.sent_at > ${messages.sentAt}
      and (answer.enrollment_id = ${messages.enrollmentId}
        or (${messages.enrollmentId} is null and answer.gmail_thread_id = ${messages.gmailThreadId} and answer.mailbox_id = ${messages.mailboxId})))`;

function repliesWhere(workspaceId: string, opts: ListRepliesOptions) {
  const conds: SQL[] = [eq(messages.workspaceId, workspaceId), eq(messages.direction, "in")];
  if (opts.sequenceId) conds.push(eq(enrollments.sequenceId, opts.sequenceId));
  if (opts.intent) conds.push(eq(messages.intent, opts.intent));
  else if (opts.needsYou) {
    conds.push(
      sql`(${unanswered()} or (${messages.handledAt} is null and exists (select 1 from ${replyDrafts} where ${replyDrafts.replyId} = ${messages.id} and ${replyDrafts.status} = 'pending')))`,
    );
  } else if (opts.automatic) conds.push(sql`${messages.intent} in ${AUTOMATIC}`);
  else if (opts.unclassified ?? true) conds.push(sql`${messages.intent} is null`);
  if (!opts.includeAutomatic && !opts.automatic && !opts.intent) conds.push(sql`coalesce(${messages.intent}, '') not in ${AUTOMATIC}`);
  return conds;
}

/** One page of replies, the id to pass as `before` for the next one, and how many conversations match in all. */
export async function listRepliesPage(db: Db, workspaceId: string, opts: ListRepliesOptions = {}) {
  const limit = Math.min(opts.limit ?? 25, 100);
  const [found, [total]] = await Promise.all([
    listReplies(db, workspaceId, { ...opts, limit }, 1),
    db
      .select({
        n: sql<number>`count(distinct coalesce(${messages.enrollmentId}::text, ${messages.mailboxId}::text || ' ' || ${messages.gmailThreadId}, ${messages.id}::text))`.mapWith(Number),
      })
      .from(messages)
      .leftJoin(enrollments, eq(messages.enrollmentId, enrollments.id))
      .where(and(...repliesWhere(workspaceId, opts))),
  ]);
  const replies = found.slice(0, limit);
  return { replies, next: found.length > limit ? replies.at(-1)!.id : null, conversations: total!.n };
}

/** Inbound replies with the conversation so far and the prospect's row, for the agent to read and classify. */
export async function listReplies(db: Db, workspaceId: string, opts: ListRepliesOptions = {}, extra = 0) {
  const conds = repliesWhere(workspaceId, opts);
  if (opts.before) {
    conds.push(
      sql`(${messages.sentAt}, ${messages.id}) < (select cursor.sent_at, cursor.id from ${messages} cursor where cursor.workspace_id = ${workspaceId} and cursor.id = ${opts.before})`,
    );
  }

  const found = await db
    .select({
      id: messages.id,
      from: messages.fromEmail,
      subject: messages.subject,
      body: messages.body,
      intent: messages.intent,
      receivedAt: messages.sentAt,
      handledAt: messages.handledAt,
      enrollmentId: messages.enrollmentId,
      mailboxId: messages.mailboxId,
      threadId: messages.gmailThreadId,
      step: messages.step,
      sequenceId: enrollments.sequenceId,
      sequenceName: sequences.name,
      row: tableRows.data,
    })
    .from(messages)
    .leftJoin(enrollments, eq(messages.enrollmentId, enrollments.id))
    .leftJoin(sequences, eq(enrollments.sequenceId, sequences.id))
    .leftJoin(tableRows, eq(enrollments.rowId, tableRows.id))
    .where(and(...conds))
    .orderBy(desc(messages.sentAt), desc(messages.id))
    .limit(Math.min(opts.limit ?? 25, 100) + extra);

  const historyCols = {
    enrollmentId: messages.enrollmentId,
    mailboxId: messages.mailboxId,
    threadId: messages.gmailThreadId,
    id: messages.id,
    direction: messages.direction,
    step: messages.step,
    subject: messages.subject,
    body: messages.body,
    sentAt: messages.sentAt,
  };
  const ids = [...new Set(found.map((r) => r.enrollmentId).filter((v): v is string => !!v))];
  const history = ids.length
    ? await db.select(historyCols).from(messages).where(sql`${messages.enrollmentId} in ${ids}`).orderBy(asc(messages.sentAt))
    : [];
  // A reply no longer tied to a lead (its sequence or row was deleted) keeps its email thread: the messages
  // in the same mailbox thread, which still hold the email it answered.
  const loose = [...new Set(found.filter((r) => !r.enrollmentId && r.threadId).map((r) => r.threadId!))];
  const looseHistory = loose.length
    ? await db
        .select(historyCols)
        .from(messages)
        .where(and(eq(messages.workspaceId, workspaceId), sql`${messages.gmailThreadId} in ${loose}`))
        .orderBy(asc(messages.sentAt))
    : [];
  return found.map(({ mailboxId, threadId, step, ...r }) => {
    const thread = r.enrollmentId
      ? history.filter((h) => h.enrollmentId === r.enrollmentId)
      : threadId
        ? looseHistory.filter((h) => h.threadId === threadId && h.mailboxId === mailboxId)
        : [];
    // Never an empty conversation: the reply itself is always in its thread.
    const own = { id: r.id, direction: "in" as const, step, subject: r.subject, body: r.body, sentAt: r.receivedAt };
    const messagesInThread = thread.some((h) => h.id === r.id) ? thread : [...thread, own].sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime());
    return { ...r, thread: messagesInThread.map(({ id, direction, step, subject, body, sentAt }) => ({ id, direction, step, subject, body, sentAt })) };
  });
}

export class ReplyError extends Error {}

/**
 * Sets a reply's intent. `handled` marks it as done, with the earlier replies in its conversation: they stop waiting
 * on the person.
 */
export async function classifyReply(db: Db, workspaceId: string, messageId: string, intent: AgentIntent, handled = false) {
  if (!AGENT_INTENTS.includes(intent)) throw new ReplyError(`intent must be one of: ${AGENT_INTENTS.join(", ")}`);
  const [row] = await db
    .update(messages)
    .set({ intent, ...(handled ? { handledAt: new Date() } : {}) })
    .where(and(eq(messages.workspaceId, workspaceId), eq(messages.id, messageId), eq(messages.direction, "in")))
    .returning();
  if (!row) throw new NotFoundError(`Reply ${messageId} not found`);
  const conversation = row.enrollmentId
    ? eq(messages.enrollmentId, row.enrollmentId)
    : row.gmailThreadId && row.mailboxId
      ? and(isNull(messages.enrollmentId), eq(messages.gmailThreadId, row.gmailThreadId), eq(messages.mailboxId, row.mailboxId))
      : undefined;
  if (handled && conversation) {
    await db
      .update(messages)
      .set({ handledAt: row.handledAt })
      .where(and(eq(messages.workspaceId, workspaceId), eq(messages.direction, "in"), isNull(messages.handledAt), lte(messages.sentAt, row.sentAt), conversation));
  }
  return { id: row.id, intent: row.intent, handledAt: row.handledAt };
}
