// Approval before sending. Each workspace chooses whether a person approves every email first (the default) or
// Meerko sends on its own, separately for sequence emails and for the agent's reply drafts. Approving a sequence
// email lets the sender take that one step when it's due; the next step waits for its own approval.
import { and, asc, enrollments, eq, inArray, messages, or, sequenceSteps, sequences, sql, suppressions, tableRows, workspaces, type Db } from "@meerko/db";
import { onlyForAddress } from "./sending/copies.ts";
import { approval, emailColumns, emailVersion, isApproved, isHeld, nextEmail, stepsOf, waitsAgain } from "./sending/next-email.ts";
import { textVersion } from "./sending/text.ts";
import { ChangedError, SequenceError } from "./sequences.ts";
import { NotFoundError } from "./tables.ts";
import { templateVars } from "./template.ts";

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
  /** Its text was edited for this person, so it isn't the sequence's. */
  edited: boolean;
  /**
   * Names the text that was read here: the sequence's, a dot, and this very email. approveEmails and editEmail take it
   * back, and touch no other text. Approving a whole sequence compares only the first part.
   */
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
const unapproved = () => and(eq(enrollments.state, "active"), or(isHeld(), sql`not ${isApproved()}`), onlyForAddress())!;

/** When each lead got their last sequence email. Read once for the whole workspace: messages has no index by enrollment. */
const lastSent = (workspaceId: string) =>
  sql`select m.enrollment_id, max(m.sent_at) as sent_at from ${messages} m
    where m.workspace_id = ${workspaceId} and m.direction = 'out' and m.step is not null and m.enrollment_id is not null group by m.enrollment_id`;

/** What was already waiting at `asOf`: leads enrolled by then, and follow-ups whose previous email had gone by then. */
const waitingAt = (workspaceId: string, asOf: string) =>
  sql`(${enrollments}.created_at <= ${asOf}::timestamptz and ${enrollments}.id not in (select l.enrollment_id from (${lastSent(workspaceId)}) l where l.sent_at > ${asOf}::timestamptz))`;
/** Emails that read differently since `asOf`, or that someone put back since. */
const changedSince = (asOf: string) => sql`coalesce(${enrollments.emailChangedAt} >= ${asOf}::timestamptz, false)`;

/**
 * The time of a list, read once no change to these emails is halfway: whatever changes one holds its sequence's lock and
 * is stamped after taking it (next-email.ts). So an email changed after this time is never one the list shows.
 */
const readClock = (db: Db, workspaceId: string, sequenceId?: string) =>
  db.transaction(async (tx) => {
    await tx
      .select({ id: sequences.id })
      .from(sequences)
      .where(and(eq(sequences.workspaceId, workspaceId), eq(sequences.status, "active"), ...(sequenceId ? [eq(sequences.id, sequenceId)] : [])))
      .orderBy(asc(sequences.id))
      .for("share");
    // Microseconds kept: cut to milliseconds it could come before people enrolled just now.
    const [clock] = await tx.execute<{ now: string }>(sql`select to_json(clock_timestamp()) #>> '{}' as now`);
    return clock!.now;
  });

/**
 * Sequence emails waiting for a person, soonest first: each active lead's next step that nobody approved yet, in active
 * sequences. When the workspace sends sequence emails on its own, only those put back after "Don't send".
 */
export async function pendingEmails(db: Db, workspaceId: string, opts: { sequenceId?: string; limit?: number; asOf?: string } = {}): Promise<PendingEmails> {
  const as_of = opts.asOf ?? (await readClock(db, workspaceId, opts.sequenceId));
  const auto = (await getSendingMode(db, workspaceId)).sequence_emails === "auto";
  const where = and(
    eq(sequences.workspaceId, workspaceId),
    eq(sequences.status, "active"),
    unapproved(),
    ...(auto ? [isHeld()] : []),
    // Steps removed after a lead passed them: nothing left to send.
    sql`exists (select 1 from ${sequenceSteps} st where st.sequence_id = ${enrollments}.sequence_id and st.position = ${enrollments}.next_step)`,
    ...(opts.sequenceId ? [eq(sequences.id, opts.sequenceId)] : []),
    ...(opts.asOf ? [waitingAt(workspaceId, opts.asOf), sql`not ${changedSince(opts.asOf)}`] : []),
  );
  const rows = await db
    .select({
      ...listColumns,
      total: sql<number>`(count(*) over ())::int`,
    })
    .from(enrollments)
    .innerJoin(sequences, eq(enrollments.sequenceId, sequences.id))
    .innerJoin(tableRows, eq(enrollments.rowId, tableRows.id))
    .where(where)
    .orderBy(sql`coalesce(${enrollments.nextSendAt}, ${enrollments.heldSendAt}) asc nulls last`, asc(enrollments.createdAt))
    .limit(Math.min(opts.limit ?? 50, 200));
  if (rows.length === 0) return { emails: [], total: 0, as_of };

  const bySequence = await stepsOf(db, [...new Set(rows.map((r) => r.sequenceId))]);
  const versions = new Map([...bySequence].map(([id, steps]) => [id, textVersion(steps)]));
  const emails = rows.flatMap((r) => asPending(r, bySequence.get(r.sequenceId) ?? [], versions.get(r.sequenceId)) ?? []);
  return { emails, total: rows[0]!.total, as_of };
}

const listColumns = {
  ...emailColumns,
  sequenceName: sequences.name,
  to: enrollments.email,
  sendAt: sql<string | null>`to_json(coalesce(${enrollments.nextSendAt}, ${enrollments.heldSendAt})) #>> '{}'`,
  data: tableRows.data,
};
type Listed = Pick<typeof enrollments.$inferSelect, keyof typeof emailColumns> & { sequenceName: string; to: string; sendAt: string | null; data: Record<string, unknown> };

function asPending(r: Listed, steps: { subject: string | null; body: string }[], version = textVersion(steps)): PendingEmail | null {
  const email = nextEmail(steps, r, r.data);
  return (
    email && {
      enrollment_id: r.id,
      sequence_id: r.sequenceId,
      sequence_name: r.sequenceName,
      to: r.to,
      step: r.nextStep + 1,
      subject: email.subject,
      body: email.body,
      send_at: r.sendAt && new Date(r.sendAt).toISOString(),
      edited: email.edited,
      text_version: `${version}.${emailVersion(r.nextStep, email)}`,
    }
  );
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
  /**
   * With enrollmentIds or sequenceId: the text_version that was read. Leads whose sequence has another text now keep
   * waiting. With one lead, so does theirs if anything else changed in it; with several, `asOf` tells which changed.
   */
  textVersion?: string;
}

/**
 * Approves the next email of the given leads, or of every lead waiting in a sequence. Returns how many were approved;
 * leads that already moved on (sent, replied, stopped) are left alone. `text_changed` is there when some were left
 * waiting because their email isn't the one that was read: the sequence's text, an edit, or the lead's own data.
 */
export async function approveEmails(db: Db, workspaceId: string, input: ApproveInput): Promise<{ approved: number; text_changed?: true }> {
  if (!input.emails?.length && !input.enrollmentIds?.length && !input.sequenceId) return { approved: 0 };
  return db.transaction(async (tx) => {
    const leads = [...(input.emails ?? []).map((e) => e.enrollmentId), ...(input.enrollmentIds ?? [])];
    const found = leads.length ? await tx.select({ id: enrollments.id, sequenceId: enrollments.sequenceId }).from(enrollments).where(inArray(enrollments.id, leads)) : [];
    const sequenceOf = new Map(found.map((e) => [e.id, e.sequenceId]));
    // Whatever changes an email waits for this lock, and this for its: the text compared here is the one that gets approved.
    const locked = await tx
      .select({ id: sequences.id })
      .from(sequences)
      .where(and(eq(sequences.workspaceId, workspaceId), inArray(sequences.id, input.sequenceId ? [input.sequenceId] : [...new Set(sequenceOf.values())])))
      .orderBy(asc(sequences.id))
      .for("share");
    if (!locked.length) return { approved: 0 };
    const ids = locked.map((s) => s.id);
    const steps = await stepsOf(tx, ids);
    // A text_version from before each email had its own part is only the sequence's.
    const [ofSequence, ofEmail] = [(v: string) => v.split(".")[0]!, (v: string | undefined) => v?.split(".")[1]];
    const now = new Map(ids.map((id) => [id, textVersion(steps.get(id) ?? [])]));
    let changed = false;
    const sameText = (sequenceId: string | undefined, read: string | undefined) => {
      const same = read === undefined || !sequenceId || !now.has(sequenceId) || now.get(sequenceId) === ofSequence(read);
      if (!same) changed = true;
      return same;
    };
    const emails = input.emails?.filter((e) => sameText(sequenceOf.get(e.enrollmentId), e.textVersion));
    const enrollmentIds = input.enrollmentIds?.filter((id) => sameText(sequenceOf.get(id), input.textVersion));
    const whole = sameText(input.sequenceId, input.textVersion);
    const note = changed ? ({ text_changed: true } as const) : {};
    // A list with nothing left in it must not turn into no condition at all.
    if (!whole || (input.emails?.length && !emails?.length) || (input.enrollmentIds?.length && !enrollmentIds?.length)) return { approved: 0, ...note };

    /** The exact emails that were read, by lead. */
    const read = new Map(emails?.map((e) => [e.enrollmentId, ofEmail(e.textVersion)]));
    if (enrollmentIds?.length === 1) read.set(enrollmentIds[0]!, ofEmail(input.textVersion));

    const asked = and(
      inArray(enrollments.sequenceId, ids),
      unapproved(),
      ...(emails?.length ? [sql`(${enrollments}.id, ${enrollments}.next_step) in (${sql.join(emails.map((e) => sql`(${e.enrollmentId}::uuid, ${e.step - 1}::int)`), sql`, `)})`] : []),
      ...(enrollmentIds?.length ? [inArray(enrollments.id, enrollmentIds)] : []),
      ...(input.asOf ? [waitingAt(workspaceId, input.asOf)] : []),
    );
    if (input.asOf) {
      const [other] = await tx.select({ id: enrollments.id }).from(enrollments).where(and(asked, changedSince(input.asOf))).limit(1);
      if (other) changed = true;
    }
    const chosen = input.asOf ? and(asked, sql`not ${changedSince(input.asOf)}`) : asked;
    // An email that was going out while the list was read is stamped before `asOf` without having been on the list. It's
    // the newest one, so the oldest `total` leave it waiting.
    const leadsToApprove = tx
      .select({ id: enrollments.id })
      .from(enrollments)
      .leftJoin(sql`(${lastSent(workspaceId)}) l`, sql`l.enrollment_id = ${enrollments}.id`)
      .where(chosen)
      .orderBy(sql`greatest(${enrollments}.created_at, l.sent_at)`, asc(enrollments.id));
    const list = await (input.total === undefined ? leadsToApprove : leadsToApprove.limit(input.total));

    let approved = 0;
    for (let i = 0; i < list.length; i += APPROVE_BATCH) {
      const batch = await tx
        .select({ ...emailColumns, data: tableRows.data })
        .from(enrollments)
        .innerJoin(tableRows, eq(enrollments.rowId, tableRows.id))
        .where(inArray(enrollments.id, list.slice(i, i + APPROVE_BATCH).map((e) => e.id)));
      const versions: Record<string, string> = {};
      for (const lead of batch) {
        const email = nextEmail(steps.get(lead.sequenceId) ?? [], lead, lead.data);
        if (!email) continue;
        const version = emailVersion(lead.nextStep, email);
        const seen = read.get(lead.id);
        if (seen && seen !== version) changed = true;
        else versions[lead.id] = version;
      }
      if (!Object.keys(versions).length) continue;
      // Asked again on the row itself: someone may have chosen "Don't send", or the person replied, since it was listed.
      const done = await tx
        .update(enrollments)
        .set(approval(sql`${JSON.stringify(versions)}::jsonb ->> ${enrollments.id}::text`))
        .where(and(inArray(enrollments.id, Object.keys(versions)), eq(enrollments.state, "active"), or(isHeld(), sql`not ${isApproved()}`)))
        .returning({ id: enrollments.id });
      approved += done.length;
    }
    return { approved, ...(changed ? { text_changed: true as const } : {}) };
  });
}

/** Emails approved at a time: each one is read as it will be sent, to know it again. */
const APPROVE_BATCH = 2000;

// ---------- One person's email: edit it, or don't send it ----------

/** The person's place in the sequence, with the sequence locked against approvals when `exclusive`, and theirs against the sender. */
async function lockLead(tx: Db, workspaceId: string, enrollmentId: string, exclusive: boolean) {
  const [found] = await tx
    .select({ sequenceId: sequences.id, name: sequences.name })
    .from(enrollments)
    .innerJoin(sequences, eq(enrollments.sequenceId, sequences.id))
    .where(and(eq(enrollments.id, enrollmentId), eq(sequences.workspaceId, workspaceId)));
  if (found && exclusive) await tx.select({ id: sequences.id }).from(sequences).where(eq(sequences.id, found.sequenceId)).for("no key update");
  // If the email is going out right now, this waits for it.
  const [lead] = found ? await tx.select().from(enrollments).where(eq(enrollments.id, enrollmentId)).for("update") : [];
  if (!found || !lead) throw new NotFoundError(`Email ${enrollmentId} not found`);
  const steps = (await stepsOf(tx, [found.sequenceId])).get(found.sequenceId) ?? [];
  return { lead, steps, sequenceName: found.name };
}

const GONE = "This email already went out. Reload the list to see the next one.";

/** Why a person gets no more emails from a sequence, or null while they can. */
function whyOver(lead: typeof enrollments.$inferSelect, steps: unknown[]) {
  if (lead.state === "active") return steps[lead.nextStep] ? null : "There is no email left to send to this person.";
  if (lead.state === "stopped" && lead.refusedAt) return "You chose not to send this email. Undo that first.";
  const why = { completed: "There is no email left to send to this person.", replied: "This person replied, so they get no more emails.", unsubscribed: "This person unsubscribed, so they get no more emails.", bounced: "This address bounced, so it gets no more emails." };
  return why[lead.state as keyof typeof why] ?? "This person gets no more emails from this sequence.";
}

export interface EditEmailInput {
  /** The step that was read, from 1. */
  step: number;
  /** The text_version that was read: an email that changed since isn't edited unseen. */
  textVersion: string;
  /** For the first email. A follow-up keeps the subject of its thread. */
  subject?: string;
  body: string;
}

/**
 * Changes the subject and text of one person's next email. It never approves it: an email that was approved waits again.
 * What is saved is what they get, so it takes no {{placeholders}}, and later changes to the sequence leave it alone.
 */
export async function editEmail(db: Db, workspaceId: string, enrollmentId: string, input: EditEmailInput): Promise<PendingEmail> {
  return db.transaction(async (t) => {
    const tx = t as unknown as Db;
    const { lead, steps, sequenceName } = await lockLead(tx, workspaceId, enrollmentId, true);
    if (lead.nextStep >= input.step) throw new ChangedError(GONE);
    const over = whyOver(lead, steps);
    if (over) throw new SequenceError(over);
    const [row] = await tx.select({ data: tableRows.data }).from(tableRows).where(eq(tableRows.id, lead.rowId));
    const view = (l: typeof lead) => asPending({ ...l, sequenceName, to: l.email, sendAt: (l.nextSendAt ?? l.heldSendAt)?.toISOString() ?? null, data: row!.data }, steps)!;
    const now = view(lead);
    if (now.step !== input.step || now.text_version.split(".")[1] !== input.textVersion.split(".")[1]) throw new ChangedError("This email changed after you read it. Read it again before editing it.");
    if (lead.nextSendAt && (await getSendingMode(tx, workspaceId)).sequence_emails === "auto") throw new SequenceError("This workspace sends sequence emails on its own, so no email waits to be edited.");

    const first = lead.nextStep === 0;
    const subject = input.subject === undefined ? now.subject : input.subject.replace(/\s+/g, " ").trim();
    if (!subject) throw new SequenceError("The email needs a subject");
    if (!first && subject !== now.subject) throw new SequenceError("A follow-up keeps the subject of the first email: it's a reply in the same thread");
    if (!input.body.trim()) throw new SequenceError("The email needs a text");
    if (subject === now.subject && input.body === now.body) return now;
    const [placeholder] = templateVars(`${first ? subject : ""}\n${input.body}`);
    if (placeholder) throw new SequenceError(`{{${placeholder}}} isn't filled in here: this text goes to one person as it is. Write it out`);

    const [saved] = await tx
      .update(enrollments)
      .set({ ...waitsAgain(), editedBody: input.body, editedStep: lead.nextStep, ...(first ? { editedSubject: subject } : {}) })
      .where(eq(enrollments.id, lead.id))
      .returning();
    return view(saved!);
  });
}

/** What a person sees next to someone they chose not to email. */
export const REFUSED = "You chose not to send";

/**
 * "Don't send": stops one person in this sequence, this email and the ones after it. restoreEmail undoes it. With
 * `step`, only if that email hasn't gone out yet.
 */
export async function refuseEmail(db: Db, workspaceId: string, enrollmentId: string, input: { step?: number } = {}) {
  return db.transaction(async (t) => {
    const tx = t as unknown as Db;
    const { lead, steps } = await lockLead(tx, workspaceId, enrollmentId, false);
    const answer = { enrollment_id: lead.id, to: lead.email, stopped: true };
    if (lead.state === "stopped" && lead.refusedAt) return answer;
    if (input.step !== undefined && lead.nextStep >= input.step) throw new ChangedError(GONE);
    const over = whyOver(lead, steps);
    if (over) throw new SequenceError(over);
    await tx
      .update(enrollments)
      // Kept for the undo: when it was due.
      .set({ state: "stopped", refusedAt: sql`now()`, lastError: REFUSED, approvedStep: null, approvedText: null, heldSendAt: sql`coalesce(${enrollments.nextSendAt}, ${enrollments.heldSendAt})`, nextSendAt: null })
      .where(eq(enrollments.id, lead.id));
    return answer;
  });
}

/**
 * Undoes "Don't send". Nothing goes out by itself: the email waits for a person's approval, also in a workspace that
 * sends on its own. Someone who replied, unsubscribed or bounced in the meantime stays out.
 */
export async function restoreEmail(db: Db, workspaceId: string, enrollmentId: string) {
  return db.transaction(async (t) => {
    const tx = t as unknown as Db;
    const { lead, steps } = await lockLead(tx, workspaceId, enrollmentId, true);
    if (lead.state === "active") throw new SequenceError("This person isn't stopped");
    if (lead.state !== "stopped" || !lead.refusedAt) throw new SequenceError(whyOver(lead, steps)!);
    if (!steps[lead.nextStep]) throw new SequenceError("There is no email left to send to this person.");
    const [suppressed] = await tx
      .select({ reason: suppressions.reason })
      .from(suppressions)
      .where(and(eq(suppressions.workspaceId, workspaceId), eq(suppressions.email, lead.email)));
    if (suppressed) throw new SequenceError(`${lead.email} is on the do-not-email list (${suppressed.reason})`);
    await tx
      .update(enrollments)
      .set({ ...waitsAgain(), state: "active", refusedAt: null, lastError: null })
      .where(eq(enrollments.id, lead.id));
    return { enrollment_id: lead.id, to: lead.email, stopped: false };
  });
}
