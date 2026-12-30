// Approval before sending. Each workspace chooses whether a person approves every email first (the default) or
// Meerko sends on its own, separately for sequence emails and for the agent's reply drafts. Approving a sequence
// email lets the sender take that one step when it's due; the next step waits for its own approval.
import { and, asc, enrollments, eq, inArray, messages, or, sequenceSteps, sequences, sql, tableRows, workspaces, type Db } from "@meerko/db";
import { onlyForAddress } from "./sending/copies.ts";
import { renderEmail } from "./sending/sender.ts";
import { textVersion } from "./sending/text.ts";

export type ApprovalMode = "approve" | "auto";

export interface SendingMode {
  sequence_emails: ApprovalMode;
  reply_drafts: ApprovalMode;
}

const mode = (approve: boolean): ApprovalMode => (approve ? "approve" : "auto");

export async function getSendingMode(db: Db, workspaceId: string): Promise<SendingMode> {
  const [ws] = await db
    .select({ seq: workspaces.approveSequenceEmails, drafts: workspaces.approveReplyDrafts })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId));
  return { sequence_emails: mode(ws?.seq ?? true), reply_drafts: mode(ws?.drafts ?? true) };
}

export async function setSendingMode(db: Db, workspaceId: string, input: Partial<SendingMode>) {
  const set: Partial<typeof workspaces.$inferInsert> = {};
  if (input.sequence_emails) set.approveSequenceEmails = input.sequence_emails === "approve";
  if (input.reply_drafts) set.approveReplyDrafts = input.reply_drafts === "approve";
  if (Object.keys(set).length) await db.update(workspaces).set(set).where(eq(workspaces.id, workspaceId));
  return getSendingMode(db, workspaceId);
}

export interface PendingEmail {
  enrollment_id: string;
  sequence_id: string;
  sequence_name: string;
  to: string;
  /** 1 is the first email, 2 the first follow-up… */
  step: number;
  subject: string;
  body: string;
  /** When it goes once approved (or later, inside the sequence's send window and the mailbox's limits). */
  send_at: string | null;
  /** Names the text of the whole sequence as it was read here. approveEmails takes it back, and approves no other text. */
  text_version: string;
}

export interface PendingEmails {
  emails: PendingEmail[];
  /** Everything waiting, also past the ones in `emails`. */
  total: number;
  /** When this was read. approveEmails takes it back with `total`, and then approves nothing that came later. */
  as_of: string;
}

/** An active lead's next step that nobody approved yet, once per address. */
const unapproved = () => and(eq(enrollments.state, "active"), sql`${enrollments.approvedStep} is distinct from ${enrollments.nextStep}`, onlyForAddress())!;

/** When each lead got their last sequence email. Read once for the whole workspace: messages has no index by enrollment. */
const lastSent = (workspaceId: string) =>
  sql`select m.enrollment_id, max(m.sent_at) as sent_at from ${messages} m
    where m.workspace_id = ${workspaceId} and m.direction = 'out' and m.step is not null and m.enrollment_id is not null group by m.enrollment_id`;

/** What was already waiting at `asOf`: leads enrolled by then, and follow-ups whose previous email had gone by then. */
const waitingAt = (workspaceId: string, asOf: string) =>
  sql`(${enrollments}.created_at <= ${asOf}::timestamptz and ${enrollments}.id not in (select l.enrollment_id from (${lastSent(workspaceId)}) l where l.sent_at > ${asOf}::timestamptz))`;

async function stepsOf(db: Pick<Db, "select">, sequenceIds: string[]) {
  const steps = await db
    .select({ sequenceId: sequenceSteps.sequenceId, subject: sequenceSteps.subject, body: sequenceSteps.body })
    .from(sequenceSteps)
    .where(inArray(sequenceSteps.sequenceId, sequenceIds))
    .orderBy(asc(sequenceSteps.position));
  const bySequence = new Map<string, { subject: string | null; body: string }[]>();
  for (const s of steps) bySequence.set(s.sequenceId, [...(bySequence.get(s.sequenceId) ?? []), s]);
  return bySequence;
}

/**
 * Sequence emails waiting for a person, soonest first: each active lead's next step that nobody approved yet, in active
 * sequences. Empty when the workspace sends sequence emails on its own.
 */
export async function pendingEmails(db: Db, workspaceId: string, opts: { sequenceId?: string; limit?: number; asOf?: string } = {}): Promise<PendingEmails> {
  // Microseconds kept: cut to milliseconds it could come before people enrolled just now.
  const [clock] = await db.execute<{ now: string }>(sql`select to_json(now()) #>> '{}' as now`);
  const as_of = opts.asOf ?? clock!.now;
  if ((await getSendingMode(db, workspaceId)).sequence_emails === "auto") return { emails: [], total: 0, as_of };
  const where = and(
    eq(sequences.workspaceId, workspaceId),
    eq(sequences.status, "active"),
    unapproved(),
    // Steps removed after a lead passed them: nothing left to send.
    sql`exists (select 1 from ${sequenceSteps} st where st.sequence_id = ${enrollments}.sequence_id and st.position = ${enrollments}.next_step)`,
    ...(opts.sequenceId ? [eq(sequences.id, opts.sequenceId)] : []),
    ...(opts.asOf ? [waitingAt(workspaceId, opts.asOf)] : []),
  );
  const rows = await db
    .select({
      enrollmentId: enrollments.id,
      sequenceId: sequences.id,
      sequenceName: sequences.name,
      to: enrollments.email,
      nextStep: enrollments.nextStep,
      nextSendAt: enrollments.nextSendAt,
      data: tableRows.data,
      total: sql<number>`(count(*) over ())::int`,
    })
    .from(enrollments)
    .innerJoin(sequences, eq(enrollments.sequenceId, sequences.id))
    .innerJoin(tableRows, eq(enrollments.rowId, tableRows.id))
    .where(where)
    .orderBy(sql`${enrollments.nextSendAt} asc nulls last`, asc(enrollments.createdAt))
    .limit(Math.min(opts.limit ?? 50, 200));
  if (rows.length === 0) return { emails: [], total: 0, as_of };

  const ids = [...new Set(rows.map((r) => r.sequenceId))];
  const bySequence = await stepsOf(db, ids);
  const versions = new Map([...bySequence].map(([id, steps]) => [id, textVersion(steps)]));

  const emails = rows.flatMap((r) => {
    const email = renderEmail(bySequence.get(r.sequenceId) ?? [], r.nextStep, r.data);
    if (!email) return [];
    return [
      {
        enrollment_id: r.enrollmentId,
        sequence_id: r.sequenceId,
        sequence_name: r.sequenceName,
        to: r.to,
        step: r.nextStep + 1,
        subject: email.subject,
        body: email.body,
        send_at: r.nextSendAt?.toISOString() ?? null,
        text_version: versions.get(r.sequenceId)!,
      },
    ];
  });
  return { emails, total: rows[0]!.total, as_of };
}

export const listPendingEmails = async (db: Db, workspaceId: string, opts: { sequenceId?: string; limit?: number } = {}) => (await pendingEmails(db, workspaceId, opts)).emails;

export interface ApproveInput {
  /** These emails exactly: a lead who has moved on to another step since is left alone. Steps count from 1. */
  emails?: { enrollmentId: string; step: number; textVersion?: string }[];
  /** These leads' next email, whichever it is now. */
  enrollmentIds?: string[];
  /** Everyone waiting in a sequence. */
  sequenceId?: string;
  /** With sequenceId, what pendingEmails answered: approves only what was waiting then, and never more than `total`. */
  asOf?: string;
  total?: number;
  /** With enrollmentIds or sequenceId: the text_version that was read. Leads whose sequence has another text now keep waiting. */
  textVersion?: string;
}

/**
 * Approves the next email of the given leads, or of every lead waiting in a sequence. Returns how many were approved;
 * leads that already moved on (sent, replied, stopped) are left alone. `text_changed` is there when some were left
 * waiting because their sequence's text isn't the one that was read.
 */
export async function approveEmails(db: Db, workspaceId: string, input: ApproveInput): Promise<{ approved: number; text_changed?: true }> {
  if (!input.emails?.length && !input.enrollmentIds?.length && !input.sequenceId) return { approved: 0 };
  return db.transaction(async (tx) => {
    const leads = [...(input.emails ?? []).map((e) => e.enrollmentId), ...(input.enrollmentIds ?? [])];
    const found = leads.length ? await tx.select({ id: enrollments.id, sequenceId: enrollments.sequenceId }).from(enrollments).where(inArray(enrollments.id, leads)) : [];
    const sequenceOf = new Map(found.map((e) => [e.id, e.sequenceId]));
    // updateSequence waits for this lock, and this for its: the text compared here is the one that gets approved.
    const locked = await tx
      .select({ id: sequences.id })
      .from(sequences)
      .where(and(eq(sequences.workspaceId, workspaceId), inArray(sequences.id, input.sequenceId ? [input.sequenceId] : [...new Set(sequenceOf.values())])))
      .orderBy(asc(sequences.id))
      .for("share");
    if (!locked.length) return { approved: 0 };
    const ids = locked.map((s) => s.id);
    const steps = await stepsOf(tx, ids);
    const now = new Map(ids.map((id) => [id, textVersion(steps.get(id) ?? [])]));
    let changed = false;
    const sameText = (sequenceId: string | undefined, read: string | undefined) => {
      const same = read === undefined || !sequenceId || !now.has(sequenceId) || now.get(sequenceId) === read;
      if (!same) changed = true;
      return same;
    };
    const emails = input.emails?.filter((e) => sameText(sequenceOf.get(e.enrollmentId), e.textVersion));
    const enrollmentIds = input.enrollmentIds?.filter((id) => sameText(sequenceOf.get(id), input.textVersion));
    const whole = sameText(input.sequenceId, input.textVersion);
    const note = changed ? ({ text_changed: true } as const) : {};
    // A list with nothing left in it must not turn into no condition at all.
    if (!whole || (input.emails?.length && !emails?.length) || (input.enrollmentIds?.length && !enrollmentIds?.length)) return { approved: 0, ...note };

    const chosen = and(
      inArray(enrollments.sequenceId, ids),
      unapproved(),
      ...(emails?.length ? [sql`(${enrollments}.id, ${enrollments}.next_step) in (${sql.join(emails.map((e) => sql`(${e.enrollmentId}::uuid, ${e.step - 1}::int)`), sql`, `)})`] : []),
      ...(enrollmentIds?.length ? [inArray(enrollments.id, enrollmentIds)] : []),
      ...(input.asOf ? [waitingAt(workspaceId, input.asOf)] : []),
    );
    // An email that was going out while the list was read is stamped before `asOf` without having been on the list. It's
    // the newest one, so the oldest `total` leave it waiting.
    const capped =
      input.total === undefined
        ? chosen
        : and(
            chosen,
            inArray(
              enrollments.id,
              tx
                .select({ id: enrollments.id })
                .from(enrollments)
                .leftJoin(sql`(${lastSent(workspaceId)}) l`, sql`l.enrollment_id = ${enrollments}.id`)
                .where(chosen)
                .orderBy(sql`greatest(${enrollments}.created_at, l.sent_at)`, asc(enrollments.id))
                .limit(input.total),
            ),
          );
    const approved = await tx
      .update(enrollments)
      .set({ approvedStep: sql`${enrollments.nextStep}` })
      .where(capped)
      .returning({ id: enrollments.id });
    return { approved: approved.length, ...note };
  });
}
