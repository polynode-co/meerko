// Searching a leads table (#328): in the whole table, ignoring capitals and accents, with the stage and the pages.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, eq, workspaces, type Db } from "@meerko/db";
import { moveStage, pipelineSummary } from "./pipeline.ts";
import { createTable, insertRows, queryRows } from "./tables.ts";

describe.skipIf(!process.env.DATABASE_URL)("searching rows (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  let ws: string;
  let t: string;
  beforeAll(async () => {
    ws = (await db.insert(workspaces).values({ name: "search-test" }).returning())[0]!.id;
    t = (await createTable(db, ws, { name: "leads" })).id;
    await insertRows(db, ws, t, [
      { first_name: "José", last_name: "García", company: "Compañía Uno", email: "jose@uno.example", title: "Head of Sales", notes: "met Zoë" },
      { first_name: "Łukasz", last_name: "Dvořák", company: "Straße 50%", email: "lukasz@dos.example", title: "CTO" },
      { first_name: "ANA", last_name: "SILVA", company: "Under_score", email: "Ana.Silva@Tres.example", title: "CTO" },
      { company: "Иванов", email: "" },
    ]);
  });
  afterAll(async () => {
    await db.delete(workspaces).where(eq(workspaces.id, ws));
  });
  const emails = async (search: string) => (await queryRows(db, ws, t, { search })).map((r) => r.data.email || r.data.company);

  it.each([
    ["garcia", "jose@uno.example"],
    ["JOSÉ  gar", "jose@uno.example"],
    ["Jose\u0301", "jose@uno.example"],
    ["compania", "jose@uno.example"],
    ["of sales", "jose@uno.example"],
    ["lukasz dvorak", "lukasz@dos.example"],
    ["50%", "lukasz@dos.example"],
    ["r_s", "Ana.Silva@Tres.example"],
    ["ana.silva@tres", "Ana.Silva@Tres.example"],
    ["иван", "Иванов"],
  ])("finds %s", async (search, found) => expect(await emails(search)).toEqual([found]));

  it("finds nothing in other columns, across two of them, or for text that isn't there", async () => {
    for (const s of ["zoe", "garcia compania", "%", "'; drop table", "\0nobody"]) expect(await emails(s)).toEqual(s === "%" ? ["lukasz@dos.example"] : []);
  });

  it("goes with the stage, the filter and the pages, and counts what it finds", async () => {
    const [, lukasz, ana] = await queryRows(db, ws, t);
    await moveStage(db, ws, t, [ana!.id], "won");
    expect(await queryRows(db, ws, t, { search: "cto" })).toHaveLength(2);
    expect((await queryRows(db, ws, t, { search: "cto", limit: 1, offset: 1 })).map((r) => r.id)).toEqual([ana!.id]);
    expect((await queryRows(db, ws, t, { search: "cto", stage: "new" })).map((r) => r.id)).toEqual([lukasz!.id]);
    expect(await queryRows(db, ws, t, { search: "cto", filter: { company: "Under_score" } })).toHaveLength(1);
    expect(await pipelineSummary(db, ws, t, "cto")).toMatchObject({ total: 2, stages: { new: 1, won: 1 }, replied: 0 });
    expect(await pipelineSummary(db, ws, t)).toMatchObject({ total: 4 });
  });
});
