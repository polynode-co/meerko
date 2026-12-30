// @vitest-environment jsdom
// The Leads pages: what's selected (#300), importing a CSV (#306), running out of credits (#307), what a deleted table
// takes with it (#311) and a search that finds nobody (#315).
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ redirect: vi.fn((to: string) => { throw new Error(`redirect ${to}`); }) }));
const STAGES = { new: 60, contacted: 0, replied: 0, meeting: 0, won: 0, lost: 0 };
const api = vi.hoisted(() => ({
  getTable: vi.fn(),
  listTables: vi.fn(),
  listSequences: vi.fn(),
  queryRows: vi.fn(),
  pipeline: vi.fn(),
  getCrm: vi.fn(async () => null),
  createTable: vi.fn(async ({ name }: { name: string }) => ({ id: "new", name })),
  insertRows: vi.fn(async (_: string, _rows: Record<string, string>[]) => ({})),
  searchLeads: vi.fn(),
}));
vi.mock("next/navigation", () => ({ ...nav, usePathname: () => "/app/leads", useRouter: () => ({}) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/meerko", () => ({ meerko: async () => api, load: (fn: (c: typeof api) => unknown) => fn(api), loadOrGone: (fn: (c: typeof api) => unknown) => fn(api), safeNext: () => null, apiUrl: () => "" }));
// Reads the signed-in workspace from the API.
vi.mock("@/components/app/drawn-for", () => ({ drawnFor: <T,>(page: T) => page }));

const { findLeads, importCsv } = await import("@/app/app/actions");
const { default: LeadsPage } = await import("@/app/app/leads/page");
const { default: TablePage } = await import("@/app/app/leads/[tableId]/page");
const { FindLeads } = await import("./find-leads");
const { ImportCsv } = await import("./import-csv");

let root: Root;
const text = () => document.body.textContent!;
const button = (name: string) => [...document.querySelectorAll("button")].find((b) => b.textContent === name || b.getAttribute("aria-label") === name)!;
const click = (el: Element) => act(async () => (el as HTMLElement).click());
const show = (ui: ReactNode) => act(async () => root.render(ui));
const table = (searchParams: Record<string, string> = {}) => TablePage({ params: Promise.resolve({ tableId: "t1" }), searchParams: Promise.resolve(searchParams) });

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  const t = { id: "t1", name: "Founders", rowCount: 60, columns: [{ key: "email", name: "email", type: "email" }], createdAt: "2026-12-01T00:00:00Z" };
  api.getTable.mockResolvedValue(t);
  api.listTables.mockResolvedValue([t]);
  api.listSequences.mockResolvedValue([
    { id: "s1", tableId: "t1", name: "Warm intro", status: "draft" },
    { id: "s2", tableId: "t1", name: "Second try", status: "paused" },
    { id: "s3", tableId: "t2", name: "Elsewhere", status: "draft" },
  ]);
  api.queryRows.mockImplementation(async (_: string, { offset, stage }: { offset: number; stage?: string }) =>
    Array.from({ length: offset ? 10 : 50 }, (_, i) => ({ id: `${stage ?? ""}${offset + i}`, stage: "new", data: { email: `p${offset + i}@x.example` } })),
  );
  api.pipeline.mockResolvedValue({ total: 60, stages: STAGES });
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById("root")!);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.clearAllMocks();
});

describe("selected leads", () => {
  it.each([["page", { page: "2" }], ["stage", { stage: "new" }], ["sorting", { sort: "fit" }]])("are cleared by changing %s", async (_, to) => {
    await show(await table());
    await click(document.querySelector('[aria-label="Select all"]')!);
    expect(button("Delete")).toBeTruthy();
    await show(await table(to as Record<string, string>));
    expect(button("Delete")).toBeUndefined();
    expect(document.querySelector<HTMLInputElement>('[aria-label="Select all"]')!.checked).toBe(false);
  });

  it("are counted in the Delete question", async () => {
    await show(await table());
    await click(document.querySelector('[aria-label="Select all"]')!);
    await click(button("Delete"));
    expect(text()).toContain("Delete 50 leads for good?");
  });
});

describe("deleting a table", () => {
  it("names its sequences, in the list and on its page", async () => {
    await show(await LeadsPage());
    await click(button("Delete Founders"));
    expect(text()).toContain("Delete it, its 60 leads and its 2 sequences (“Warm intro” and “Second try”)?");
    await show(await table());
    await click(button("Delete table"));
    expect(text()).toContain("Delete the table, its 60 leads and its 2 sequences (“Warm intro” and “Second try”)?");
    expect(text()).not.toContain("Elsewhere");
  });

  it("asks as before when it has none", async () => {
    api.listSequences.mockResolvedValue([]);
    await show(await LeadsPage());
    await click(button("Delete Founders"));
    expect(text()).toContain("Delete it and its 60 leads?");
  });
});

describe("finding more leads than the credits pay for", () => {
  const type = (value: string) =>
    act(async () => {
      const input = document.querySelector<HTMLInputElement>('[name="limit"]')!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });

  it("says so before the search, with a way to buy more", async () => {
    await show(<FindLeads tables={[]} credits={175} />);
    expect(text()).toContain("25 credits · 150 left");
    expect(text()).not.toContain("Buy more credits");
    await type("900");
    expect(text()).toContain("Your 175 credits are enough for 175 leads.");
    expect(text()).toContain("175 credits · 0 left");
    expect([...document.querySelectorAll("a")].find((a) => a.textContent!.includes("Buy more credits"))!.getAttribute("href")).toBe("/app/workspace#billing");
    await show(<FindLeads tables={[]} credits={0} />);
    expect(text()).toContain("You have no credits left.");
  });

  const search = (limit: string) => {
    const form = new FormData();
    for (const [k, v] of Object.entries({ kind: "people", titles: "CTO", intent: "add", limit })) form.set(k, v);
    return findLeads(null, form);
  };

  it("carries the reason to the table, which shows it", async () => {
    api.searchLeads.mockResolvedValue({ tableId: "t1", total: 4821, inserted: 175, cappedByCredits: true });
    await expect(search("900")).rejects.toThrow("redirect /app/leads/t1?asked=900&added=175&short=credits");
    await show(await table({ asked: "900", added: "175", short: "credits" }));
    expect(text()).toContain("Added 175 of the 900 leads you asked for, because your credits ran out.");
    expect(text()).toContain("Buy more credits");

    api.searchLeads.mockResolvedValue({ tableId: "t1", total: 3, inserted: 3 });
    await expect(search("25")).rejects.toThrow("redirect /app/leads/t1?asked=25&added=3");
    await show(await table({ asked: "25", added: "3" }));
    expect(text()).toContain("Added 3 of the 25 leads you asked for. The search found no more.");
    expect(text()).not.toContain("Buy more credits");
  });

  it("says nothing on the table when they all came, or the numbers make no sense", async () => {
    api.searchLeads.mockResolvedValue({ tableId: "t1", total: 99, inserted: 25 });
    await expect(search("25")).rejects.toThrow(/^redirect \/app\/leads\/t1$/);
    await show(await table({ asked: "x", added: "3" }));
    expect(text()).not.toContain("you asked for");
  });

  it("stays on the form when nobody matches", async () => {
    api.searchLeads.mockResolvedValue({ tableId: null, total: 0, inserted: 0 });
    expect(await search("25")).toMatchObject({ ok: false, error: expect.stringMatching(/^Nothing matched/) });
    expect(nav.redirect).not.toHaveBeenCalled();
  });
});

describe("importing a CSV", () => {
  const file = (body: BlobPart, column?: string) => {
    const form = new FormData();
    form.set("file", new File([body], "leads.csv"));
    if (column !== undefined) form.set("emailColumn", column);
    return form;
  };
  const saved = () => api.insertRows.mock.calls.flatMap(([, rows]) => rows);

  it("reads a semicolon file that isn't UTF-8, with Spanish names", async () => {
    await expect(importCsv(null, file(Buffer.from("Nombre;Apellidos;Correo;Empresa\nJosé;Peña;jose@x.example;Compañía\n", "latin1")))).rejects.toThrow("redirect /app/leads/new");
    expect(saved()).toEqual([{ first_name: "José", last_name: "Peña", email: "jose@x.example", company: "Compañía" }]);
  });

  it("saves nothing without an email column, until the person picks one or says there's none", async () => {
    const csv = "Who,Reach\nAda,ada@x.example\n";
    expect(await importCsv(null, file(csv))).toMatchObject({ ok: false, columns: ["Who", "Reach"], guess: 1 });
    expect(await importCsv(null, file(csv, "7"))).toMatchObject({ ok: false, columns: ["Who", "Reach"] });
    expect(api.createTable).not.toHaveBeenCalled();
    await expect(importCsv(null, file(csv, "1"))).rejects.toThrow("redirect");
    await expect(importCsv(null, file(csv, "none"))).rejects.toThrow("redirect");
    expect(saved()).toEqual([{ Who: "Ada", email: "ada@x.example" }, { Who: "Ada", Reach: "ada@x.example" }]);
  });

  it("refuses a file that isn't text", async () => {
    expect(await importCsv(null, file(new Uint8Array([1, 0, 2, 0, 44, 0])))).toMatchObject({ ok: false, error: expect.stringContaining("doesn't read as a CSV") });
  });

  it("asks for the column in the dialog", async () => {
    await show(<ImportCsv />);
    await click(button("Import CSV"));
    const real = globalThis.FormData;
    vi.stubGlobal("FormData", class extends real { constructor() { super(); this.set("file", new File(["Who,Reach\nAda,ada@x.example\n"], "a.csv")); } });
    await act(async () => void document.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    vi.stubGlobal("FormData", real);
    const select = document.querySelector<HTMLSelectElement>('select[name="emailColumn"]')!;
    expect([...select.options].map((o) => o.textContent)).toEqual(["Who", "Reach", "None, this file has no emails"]);
    expect(select.value).toBe("1");
    expect(text()).toContain("Nothing is saved yet");
  });
});
