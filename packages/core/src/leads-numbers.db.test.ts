// The numbers the leads and sequences pages show (#315): rows after a delete, a search that finds nobody, and the
// reply rate of a sequence whose people answered another one.
import { afterAll, describe, expect, it } from "vitest";
import { createDb, enrollments, eq, mailboxes, messages, workspaces, type Db } from "@meerko/db";
import type { IcypeasClient } from "./enrichment/icypeas.ts";
import { searchLeads } from "./search.ts";
import { createSequence, enrollRows, sequenceStats } from "./sequences.ts";
import { createTable, deleteRows, getTable, insertRows, listTables, queryRows, renameTable } from "./tables.ts";

describe.skipIf(!process.env.DATABASE_URL)("lead and sequence numbers (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const newWorkspace = async () => (await db.insert(workspaces).values({ name: "numbers-test" }).returning())[0]!.id;
  afterAll(async () => {
    await db.delete(workspaces).where(eq(workspaces.name, "numbers-test"));
  });

  it("counts the rows a table has now, not the ones it ever had", async () => {
    const ws = await newWorkspace();
    const t = await createTable(db, ws, { name: "leads" });
    await createTable(db, ws, { name: "empty" });
    await insertRows(db, ws, t.id, [{ n: "a" }, { n: "b" }, { n: "c" }]);
    const [a] = await queryRows(db, ws, t.id);
    await deleteRows(db, ws, t.id, [a!.id]);
    expect((await getTable(db, ws, t.id)).rowCount).toBe(2);
    expect((await listTables(db, ws)).map((x) => [x.name, x.rowCount]).sort()).toEqual([["empty", 0], ["leads", 2]]);
    expect((await renameTable(db, ws, t.id, "renamed")).rowCount).toBe(2);
  });

  it("makes no table for a search that finds nobody, and leaves a chosen one as it was", async () => {
    const ws = await newWorkspace();
    const nobody = { findPeople: async () => ({ total: 0, leads: [] }) } as unknown as IcypeasClient;
    const input = { kind: "people" as const, query: { keyword: { include: ["zzz"] } }, limit: 10 };
    expect(await searchLeads(db, ws, nobody, { ...input, tableName: "Nobody" }, { enabled: false })).toMatchObject({ tableId: null, tableName: null, total: 0, inserted: 0 });
    expect(await listTables(db, ws)).toEqual([]);

    const t = await createTable(db, ws, { name: "mine" });
    expect(await searchLeads(db, ws, nobody, { ...input, tableId: t.id }, { enabled: false })).toMatchObject({ tableId: t.id, tableName: "mine", inserted: 0 });
  });

  it("counts only the replies to that sequence", async () => {
    const ws = await newWorkspace();
    const [mb] = await db.insert(mailboxes).values({ workspaceId: ws, provider: "gmail_imap", email: "ana@acme.example", encryptedPassword: "x" }).returning();
    const t = await createTable(db, ws, { name: "leads" });
    await insertRows(db, ws, t.id, [{ email: "pia@a.example" }, { email: "bo@a.example" }]);
    const make = async (name: string) => {
      const seq = await createSequence(db, ws, { tableId: t.id, mailboxIds: [mb!.id], name, steps: [{ subject: "Hi", body: "Hi" }] });
      await enrollRows(db, ws, seq.id);
      const people = await db.select().from(enrollments).where(eq(enrollments.sequenceId, seq.id));
      return { id: seq.id, pia: people.find((p) => p.email === "pia@a.example")!.id };
    };
    const [answered, alsoSent, draft] = [await make("answered"), await make("also sent"), await make("draft")];
    const mail = { workspaceId: ws, mailboxId: mb!.id, body: "Hi" };
    for (const { pia } of [answered, alsoSent]) {
      await db.insert(messages).values({ ...mail, enrollmentId: pia, direction: "out", step: 0, fromEmail: "ana@acme.example", toEmail: "pia@a.example" });
      await db.update(enrollments).set({ nextStep: 1 }).where(eq(enrollments.id, pia));
    }
    await db.insert(messages).values({ ...mail, enrollmentId: answered.pia, direction: "in", fromEmail: "pia@a.example", toEmail: "ana@acme.example" });
    // An answer stops every sequence to that person, as recordInbound does.
    await db.update(enrollments).set({ state: "replied" }).where(eq(enrollments.email, "pia@a.example"));

    expect(await sequenceStats(db, ws, answered.id)).toMatchObject({ replied: 1, replyRate: 50, steps: [{ sent: 1, repliedAfter: 1 }] });
    expect(await sequenceStats(db, ws, alsoSent.id)).toMatchObject({ replied: 0, replyRate: 0, steps: [{ sent: 1, repliedAfter: 0 }] });
    expect(await sequenceStats(db, ws, draft.id)).toMatchObject({ emailsSent: 0, replied: 0, replyRate: 0, states: { replied: 1 } });
  });
});
