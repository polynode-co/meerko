import { createHash } from "node:crypto";
import { and, asc, enrollments, eq, inArray, sequenceSteps, sequences, sql, tableRows, type Db } from "@meerko/db";
import { renderTemplate } from "../template.ts";

// The next email of one person in a sequence: what it says, whether it's approved, and what takes that approval back.
//
// Locks, always in this order: the sequence, its enrollments, the lead's row. Approving shares the sequence's lock;
// whatever changes an email (its steps, an edit, the lead's data, undoing "Don't send") takes it alone, so an approval
// and a change never see half of each other. An email on its way out holds its enrollment: a change waits for it.

type Tx = Pick<Db, "select" | "update">;
type Step = { subject: string | null; body: string };

/** The columns nextEmail reads. */
export const emailColumns = {
  id: enrollments.id,
  sequenceId: enrollments.sequenceId,
  rowId: enrollments.rowId,
  nextStep: enrollments.nextStep,
  editedSubject: enrollments.editedSubject,
  editedBody: enrollments.editedBody,
  editedStep: enrollments.editedStep,
};
type Lead = Pick<typeof enrollments.$inferSelect, keyof typeof emailColumns>;

/**
 * The subject and text of a person's next email, exactly as they will get it (the sender adds the unsubscribe line).
 * An edit made for them wins over the sequence's text and is sent as it was written. Follow-ups reply to the first
 * subject. Null when no step is left.
 */
export function nextEmail(steps: Step[], lead: Pick<Lead, "nextStep" | "editedSubject" | "editedBody" | "editedStep">, data: Record<string, unknown>) {
  const step = steps[lead.nextStep];
  if (!step) return null;
  const first = lead.editedSubject ?? renderTemplate(steps[0]!.subject ?? "", data);
  const edited = lead.editedStep === lead.nextStep && lead.editedBody !== null;
  return { subject: lead.nextStep === 0 ? first : `Re: ${first}`, body: edited ? lead.editedBody! : renderTemplate(step.body, data), edited };
}

/** Names one exact email, so what goes out can be compared with what was approved. */
export const emailVersion = (step: number, email: { subject: string; body: string }) =>
  createHash("sha256").update(JSON.stringify([step, email.subject, email.body])).digest("base64url").slice(0, 16);

// ---------- Approved or not ----------

/** An email with something edited for this person: their own text now, or the subject their thread started with. */
const personal = () => sql`(${enrollments.editedSubject} is not null or ${enrollments.editedStep} is not distinct from ${enrollments.nextStep})`;

/**
 * True when a person approved the next email. One edited for this person counts only with `approvedText`: an older
 * version of Meerko knows just `approvedStep`, and it would show and send the sequence's text.
 */
export const isApproved = () => sql`(case when ${personal()} then ${enrollments.approvedText} is not null else ${enrollments.approvedStep} is not distinct from ${enrollments.nextStep} end)`;

/** Put back after "Don't send": it waits for approval even in a workspace that sends on its own. */
export const isHeld = () => sql`${enrollments.nextSendAt} is null`;

/** What approving writes, given each email's version. */
export const approval = (version: ReturnType<typeof sql>) => ({
  approvedStep: sql`case when ${personal()} then null else ${enrollments.nextStep} end`,
  approvedText: version,
  nextSendAt: sql`coalesce(${enrollments.nextSendAt}, ${enrollments.heldSendAt}, now())`,
  heldSendAt: null,
});

/** What a changed email writes: it waits again, and a list read before now doesn't approve it. For whoever holds the sequence's lock. */
export const waitsAgain = () => ({ approvedStep: null, approvedText: null, emailChangedAt: sql`clock_timestamp()` });

/** People the sequence may still write to: also those someone chose not to email, since that can be undone. */
export const canStillBeEmailed = () => sql`(${enrollments.state} = 'active' or (${enrollments.state} = 'stopped' and ${enrollments.refusedAt} is not null))`;

export async function stepsOf(db: Pick<Db, "select">, sequenceIds: string[]) {
  const steps = await db
    .select({ sequenceId: sequenceSteps.sequenceId, subject: sequenceSteps.subject, body: sequenceSteps.body })
    .from(sequenceSteps)
    .where(inArray(sequenceSteps.sequenceId, sequenceIds))
    .orderBy(asc(sequenceSteps.position));
  const bySequence = new Map<string, Step[]>();
  for (const s of steps) bySequence.set(s.sequenceId, [...(bySequence.get(s.sequenceId) ?? []), s]);
  return bySequence;
}

// ---------- When a lead changes ----------

/**
 * Runs `change`, which writes the data of these rows, and makes the emails it alters wait for approval again. One that
 * reads the same afterwards keeps its approval. Everything that writes `table_rows.data` of existing rows goes through
 * here. The sender compares once more before sending, for writes that don't (an older version still running).
 */
export async function changingLeads<T>(tx: Tx, tableId: string, rowIds: string[], change: () => Promise<T>): Promise<T> {
  if (!rowIds.length) return change();
  const locked = await tx
    .select({ id: sequences.id })
    .from(sequences)
    .where(and(eq(sequences.tableId, tableId), sql`exists (select 1 from ${enrollments} e where e.sequence_id = ${sequences}.id and e.row_id in ${rowIds} and e.state = 'active')`))
    .orderBy(asc(sequences.id))
    .for("no key update");
  if (!locked.length) return change();
  const ids = locked.map((s) => s.id);
  const leads = await tx
    .select(emailColumns)
    .from(enrollments)
    .where(and(inArray(enrollments.sequenceId, ids), inArray(enrollments.rowId, rowIds), eq(enrollments.state, "active")))
    .orderBy(asc(enrollments.id))
    .for("update");
  const read = async () => new Map((await tx.select({ id: tableRows.id, data: tableRows.data }).from(tableRows).where(inArray(tableRows.id, rowIds))).map((r) => [r.id, r.data]));
  const [steps, before] = [await stepsOf(tx, ids), await read()];
  const result = await change();
  const after = await read();
  const changed = leads.filter((l) => {
    const version = (data: Record<string, unknown> | undefined) => {
      const email = nextEmail(steps.get(l.sequenceId) ?? [], l, data ?? {});
      return email && emailVersion(l.nextStep, email);
    };
    return version(before.get(l.rowId)) !== version(after.get(l.rowId));
  });
  if (changed.length) await tx.update(enrollments).set(waitsAgain()).where(inArray(enrollments.id, changed.map((l) => l.id)));
  return result;
}
