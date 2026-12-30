import { and, dataTables, desc, enrollments, eq, getTableColumns, inArray, messages, sequences, sql, tableRows, type ColumnDef, type Db, type SQL, type Stage } from "@meerko/db";
import { changingLeads } from "./sending/next-email.ts";
import { coerceRow, inferNewColumns, normalizeRow, toColumnKey } from "./columns.ts";
import { renderTemplate } from "./template.ts";

export class NotFoundError extends Error {}

/** A table as every surface shows it: `rowCount` is the rows it has now (the stored one only ever grows). */
const tableFields = {
  ...getTableColumns(dataTables),
  rowCount: sql<number>`(select count(*)::int from table_rows r where r.table_id = "data_tables"."id")`,
};

export async function listTables(db: Db, workspaceId: string) {
  return db.select(tableFields).from(dataTables).where(eq(dataTables.workspaceId, workspaceId)).orderBy(desc(dataTables.createdAt));
}

export async function getTable(db: Db, workspaceId: string, tableId: string) {
  const [table] = await db
    .select(tableFields)
    .from(dataTables)
    .where(and(eq(dataTables.workspaceId, workspaceId), eq(dataTables.id, tableId)));
  if (!table) throw new NotFoundError(`Table ${tableId} not found`);
  return table;
}

export async function createTable(
  db: Db,
  workspaceId: string,
  input: { name: string; columns?: Omit<ColumnDef, "key">[] },
) {
  const columns = (input.columns ?? []).map((c) => ({ ...c, key: toColumnKey(c.name) }));
  const [table] = await db.insert(dataTables).values({ workspaceId, name: input.name, columns }).returning();
  return table!;
}

export async function renameTable(db: Db, workspaceId: string, tableId: string, name: string) {
  const [table] = await db
    .update(dataTables)
    .set({ name: name.trim() })
    .where(and(eq(dataTables.workspaceId, workspaceId), eq(dataTables.id, tableId)))
    .returning(tableFields);
  if (!table) throw new NotFoundError(`Table ${tableId} not found`);
  return table;
}

/**
 * One lead (row) with what happened to it: each sequence it's in, and every email sent to it or received from it,
 * oldest first.
 */
export async function getLead(db: Db, workspaceId: string, tableId: string, rowId: string) {
  await getTable(db, workspaceId, tableId);
  const [row] = await db
    .select({ id: tableRows.id, data: tableRows.data, stage: tableRows.stage, stageChangedAt: tableRows.stageChangedAt, createdAt: tableRows.createdAt, icpAdjust: tableRows.icpAdjust, icpNote: tableRows.icpNote })
    .from(tableRows)
    .where(and(eq(tableRows.tableId, tableId), eq(tableRows.id, rowId)));
  if (!row) throw new NotFoundError(`Row ${rowId} not found`);
  const enrolled = await db
    .select({
      enrollmentId: enrollments.id,
      sequenceId: sequences.id,
      sequenceName: sequences.name,
      state: enrollments.state,
      stepsSent: enrollments.nextStep,
      nextSendAt: enrollments.nextSendAt,
      email: enrollments.email,
    })
    .from(enrollments)
    .innerJoin(sequences, eq(sequences.id, enrollments.sequenceId))
    .where(and(eq(enrollments.rowId, rowId), eq(sequences.workspaceId, workspaceId)))
    .orderBy(enrollments.createdAt);
  const emails = enrolled.length
    ? await db
        .select({
          id: messages.id,
          enrollmentId: messages.enrollmentId,
          direction: messages.direction,
          step: messages.step,
          from: messages.fromEmail,
          to: messages.toEmail,
          subject: messages.subject,
          body: messages.body,
          intent: messages.intent,
          sentAt: messages.sentAt,
        })
        .from(messages)
        .where(and(eq(messages.workspaceId, workspaceId), inArray(messages.enrollmentId, enrolled.map((e) => e.enrollmentId))))
        .orderBy(messages.sentAt)
    : [];
  const sequenceOf = new Map(enrolled.map((e) => [e.enrollmentId, e.sequenceName]));
  return {
    row,
    sequences: enrolled.map(({ enrollmentId: _, ...e }) => e),
    emails: emails.map(({ enrollmentId, ...m }) => ({ ...m, sequenceName: (enrollmentId && sequenceOf.get(enrollmentId)) || null })),
  };
}

export async function addColumn(db: Db, workspaceId: string, tableId: string, column: Omit<ColumnDef, "key">) {
  const table = await getTable(db, workspaceId, tableId);
  const key = toColumnKey(column.name);
  const existing = table.columns.find((c) => c.key === key);
  // An existing column only changes when it gets a new AI prompt.
  if (existing && (column.prompt === undefined || column.prompt === existing.prompt)) return table;
  const columns = existing
    ? table.columns.map((c) => (c.key === key ? { ...c, prompt: column.prompt } : c))
    : [...table.columns, { ...column, key }];
  const [updated] = await db
    .update(dataTables)
    .set({ columns })
    .where(eq(dataTables.id, tableId))
    .returning(tableFields);
  return updated!;
}

/** Inserts rows, normalizing keys and auto-adding any columns the table doesn't have yet. */
export async function insertRows(db: Db, workspaceId: string, tableId: string, rawRows: Record<string, unknown>[]) {
  const table = await getTable(db, workspaceId, tableId);
  if (rawRows.length === 0) return { inserted: 0, addedColumns: [] as ColumnDef[] };
  const rows = rawRows.map(normalizeRow);
  // Keep the original header (e.g. "First Name") as the display name of auto-added columns.
  const headerNames = new Map(rawRows.flatMap((r) => Object.keys(r)).map((name) => [toColumnKey(name), name.trim()]));
  const addedColumns = inferNewColumns(table.columns, rows).map((c) => ({ ...c, name: headerNames.get(c.key) ?? c.key }));
  const columns = [...table.columns, ...addedColumns];
  const typedRows = rows.map((r) => coerceRow(r, columns));

  await db.transaction(async (tx) => {
    for (let i = 0; i < rows.length; i += 1000) {
      await tx.insert(tableRows).values(typedRows.slice(i, i + 1000).map((data) => ({ tableId, data })));
    }
    await tx
      .update(dataTables)
      .set({
        columns,
        rowCount: sql`${dataTables.rowCount} + ${rows.length}`,
      })
      .where(eq(dataTables.id, tableId));
  });
  return { inserted: rows.length, addedColumns };
}

/** Text without capitals or accents, so "garcia" finds "García". Plain ASCII, most of it, skips the slow part. */
const folded = (text: SQL) =>
  sql`lower(case when octet_length(${text}) = length(${text}) then ${text} else translate(regexp_replace(normalize(${text}, NFD), '[\\u0300-\\u036f]', '', 'g'), 'ØŁĐøłđðħı', 'oldolddhi') end)`;

/**
 * Rows with `search` as part of the lead's name, company, email or job title. It reads every row of the table: the
 * columns are taken out of the JSON in one go, since reading them one by one unpacks a long row once for each.
 */
export function rowsMatching(search: string): SQL {
  const wanted = search.replaceAll("\0", "").trim().replace(/\s+/g, " ");
  return sql`exists (
    select 1 from (
      select concat_ws(chr(10), concat_ws(' ', first_name, last_name), name, full_name, company, company_name, email, title, job_title) as found
      from jsonb_to_record(${tableRows.data}) as lead(first_name text, last_name text, name text, full_name text, company text, company_name text, email text, title text, job_title text)
      offset 0
    ) as lead where position(${folded(sql`${wanted}::text`)} in ${folded(sql`lead.found`)}) > 0
  )`;
}

export async function queryRows(
  db: Db,
  workspaceId: string,
  tableId: string,
  opts: { filter?: Record<string, unknown>; stage?: Stage; search?: string; limit?: number; offset?: number } = {},
) {
  await getTable(db, workspaceId, tableId);
  const conds = [eq(tableRows.tableId, tableId)];
  if (opts.filter && Object.keys(opts.filter).length > 0) conds.push(sql`${tableRows.data} @> ${JSON.stringify(opts.filter)}::jsonb`);
  if (opts.stage) conds.push(eq(tableRows.stage, opts.stage));
  if (opts.search) conds.push(rowsMatching(opts.search));
  const where = and(...conds);
  return db
    .select({ id: tableRows.id, data: tableRows.data, stage: tableRows.stage, stageChangedAt: tableRows.stageChangedAt, createdAt: tableRows.createdAt, icpAdjust: tableRows.icpAdjust, icpNote: tableRows.icpNote })
    .from(tableRows)
    .where(where)
    .orderBy(tableRows.seq)
    .limit(Math.min(opts.limit ?? 50, 1000))
    .offset(opts.offset ?? 0);
}

/** Merges `data` into existing rows (by id, within this table), auto-adding any new columns. */
export async function updateRows(
  db: Db,
  workspaceId: string,
  tableId: string,
  updates: { id: string; data: Record<string, unknown> }[],
) {
  const table = await getTable(db, workspaceId, tableId);
  if (updates.length === 0) return { updated: 0, addedColumns: [] as ColumnDef[] };
  const patches = updates.map((u) => ({ id: u.id, data: normalizeRow(u.data) }));
  const addedColumns = inferNewColumns(table.columns, patches.map((p) => p.data));
  const columns = [...table.columns, ...addedColumns];

  let updated = 0;
  await db.transaction(async (tx) => {
    // An approved email that reads differently afterwards waits for approval again.
    await changingLeads(tx, tableId, [...new Set(patches.map((p) => p.id))], async () => {
      for (const p of patches) {
        const res = await tx
          .update(tableRows)
          .set({ data: sql`${tableRows.data} || ${JSON.stringify(coerceRow(p.data, columns))}::jsonb` })
          .where(and(eq(tableRows.tableId, tableId), eq(tableRows.id, p.id)))
          .returning({ id: tableRows.id });
        updated += res.length;
      }
    });
    if (addedColumns.length) await tx.update(dataTables).set({ columns }).where(eq(dataTables.id, tableId));
  });
  return { updated, addedColumns };
}

/**
 * Deletes rows (leads) from a table. Their sequence enrollments go with them, so nothing more is sent;
 * emails already sent stay in the history, and do-not-email entries (unsubscribes, bounces) are kept
 * so a deleted person can't be imported and emailed again.
 */
export async function deleteRows(db: Db, workspaceId: string, tableId: string, rowIds: string[]) {
  await getTable(db, workspaceId, tableId);
  if (rowIds.length === 0) return { deleted: 0 };
  const res = await db
    .delete(tableRows)
    .where(and(eq(tableRows.tableId, tableId), inArray(tableRows.id, rowIds)))
    .returning({ id: tableRows.id });
  return { deleted: res.length };
}

/** A table can't be deleted while one of its sequences is sending. */
export class TableInUseError extends Error {}

/**
 * Deletes a table with its rows and its (paused or draft) sequences. Refuses while a sequence is active,
 * so an agent can't stop a live campaign by accident: pause it first.
 */
export async function deleteTable(db: Db, workspaceId: string, tableId: string) {
  await getTable(db, workspaceId, tableId);
  const active = await db
    .select({ name: sequences.name })
    .from(sequences)
    .where(and(eq(sequences.tableId, tableId), eq(sequences.status, "active")));
  if (active.length) {
    throw new TableInUseError(`Pause ${active.map((s) => `"${s.name}"`).join(", ")} first: ${active.length === 1 ? "it's" : "they're"} still sending to this table.`);
  }
  const [{ rows, seqs }] = (await db.execute(
    sql`select (select count(*) from ${tableRows} where ${tableRows.tableId} = ${tableId})::int as rows,
               (select count(*) from ${sequences} where ${sequences.tableId} = ${tableId})::int as seqs`,
  )) as unknown as [{ rows: number; seqs: number }];
  await db.delete(dataTables).where(and(eq(dataTables.workspaceId, workspaceId), eq(dataTables.id, tableId)));
  return { deleted: true, rows, sequences: seqs };
}

/**
 * Rows whose AI column is still empty, each with the column's instruction rendered from that row.
 * The caller (the user's agent) answers them and saves the values with `updateRows`.
 */
export async function getPendingCells(
  db: Db,
  workspaceId: string,
  tableId: string,
  column: string,
  opts: { filter?: Record<string, unknown>; limit?: number } = {},
) {
  const table = await getTable(db, workspaceId, tableId);
  const key = toColumnKey(column);
  const col = table.columns.find((c) => c.key === key);
  if (!col?.prompt) throw new NotFoundError(`Column "${column}" has no prompt. Add one with manage_table (add_column).`);

  const conds = [eq(tableRows.tableId, tableId), sql`coalesce(${tableRows.data}->>${key}, '') = ''`];
  if (opts.filter && Object.keys(opts.filter).length > 0) conds.push(sql`${tableRows.data} @> ${JSON.stringify(opts.filter)}::jsonb`);
  const where = and(...conds);

  const rows = await db
    .select({ id: tableRows.id, data: tableRows.data })
    .from(tableRows)
    .where(where)
    .orderBy(tableRows.seq)
    .limit(Math.min(opts.limit ?? 25, 200));
  const [left] = await db.select({ n: sql<string>`count(*)` }).from(tableRows).where(where);

  return {
    column: key,
    prompt: col.prompt,
    remaining: Number(left?.n ?? 0),
    rows: rows.map((r) => ({ id: r.id, instruction: renderTemplate(col.prompt!, r.data), data: r.data })),
  };
}
