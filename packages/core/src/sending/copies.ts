import { enrollments, sql, type Db } from "@meerko/db";

// One email per address in a sequence. enrollRows adds an address once; these cover the people who were enrolled twice
// before it did: one of the two keeps going and the other never sends.

/**
 * True for an enrollment that must not email its address, because another one in its sequence does. A copy whose person
 * already answered, left or finished comes first (then nobody else writes to them), then the one furthest along, then
 * the oldest.
 */
const isCopy = () => sql`exists (
  select 1 from ${enrollments} o
  where o.sequence_id = ${enrollments}.sequence_id and o.email = ${enrollments}.email and o.id <> ${enrollments}.id
    and (
      (${over("o")}, o.next_step) > (${over("enrollments")}, ${enrollments}.next_step)
      or ((${over("o")}, o.next_step) = (${over("enrollments")}, ${enrollments}.next_step) and (o.created_at, o.id) < (${enrollments}.created_at, ${enrollments}.id))
    )
)`;
/** True for the one enrollment that may email its address in its sequence. */
export const onlyForAddress = () => sql`not ${isCopy()}`;
const over = (alias: "o" | "enrollments") => sql.raw(`(${alias}.state in ('replied', 'unsubscribed', 'bounced', 'completed'))`);

/**
 * Stops the extra copies still waiting to send. Skips rows another worker is sending right now; the next tick has them.
 * It asks for `isCopy` itself: Postgres can't join on a double negative, and would read the whole table once per person.
 */
export async function stopCopies(db: Db) {
  const stopped = await db
    .update(enrollments)
    .set({ state: "stopped", nextSendAt: null, lastError: "Same address as another person in this sequence" })
    .where(sql`${enrollments}.id in (select ${enrollments}.id from ${enrollments} where ${enrollments}.state = 'active' and ${isCopy()} for update skip locked)`)
    .returning({ id: enrollments.id });
  return stopped.length;
}
