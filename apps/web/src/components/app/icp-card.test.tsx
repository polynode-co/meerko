// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { Icp } from "@meerko/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { countryName } from "@/lib/country-name";
import { drawnFor } from "./drawn-for";
import { IcpCard } from "./icp-card";

// Settings → Ideal customer through the real action, with a fake API that keeps what it's sent.

const api = vi.hoisted(() => ({ sent: [] as unknown[], refuse: "" }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "ms_test" }), set() {}, delete() {} }) }));
vi.mock("next/navigation", () => ({ unstable_isUnrecognizedActionError: () => false, useRouter: () => ({ refresh() {} }), usePathname: () => "/app/settings" }));

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const TITLES = Array.from({ length: 21 }, (_, i) => `Head of Tide ${i + 1}`);
const ICP: Icp = {
  summary: "Harbours that rent boats, by the day\nand by the hour",
  industries: ["Technology, Information and Internet", "Boats, Buoys and Ropes", "Retail"],
  countries: ["ES", "GB", "HK"],
  headcount: { min: 2, max: 50 },
  titles: [...TITLES, "Owner", "owner"],
  keywords: ["tide", "low tide, high tide"],
  exclude: ["agency"],
};

let root: Root;
const field = (name: string) => document.querySelector<HTMLInputElement>(`input[name=${name}]:not([type=hidden])`)!;
const box = (name: string) => field(name).parentElement!;
const tags = (name: string) => [...box(name).querySelectorAll("li > span")].map((t) => t.textContent);
const removeButtons = (name: string) => [...box(name).querySelectorAll<HTMLElement>("li button")];
const button = (label: string, inside: ParentNode = document) => [...inside.querySelectorAll("button")].find((b) => b.textContent === label)!;
const click = (el: HTMLElement) => act(async () => el.click());
const type = (name: string, value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field(name), value);
    field(name).dispatchEvent(new Event("input", { bubbles: true }));
  });
const press = (name: string, key: string, more = {}) => act(async () => field(name).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...more })));
const paste = (name: string, text: string) =>
  act(async () => field(name).dispatchEvent(Object.assign(new Event("paste", { bubbles: true, cancelable: true }), { clipboardData: { getData: () => text } })));
const save = () => click(document.querySelector<HTMLElement>("form button[type=submit]")!);
/** What a screen reader calls a button named by other elements. */
const nameOf = (el: HTMLElement) =>
  el
    .getAttribute("aria-labelledby")!
    .split(" ")
    .map((id) => document.getElementById(id)!.textContent)
    .join(" ");
const show = async (icp: Icp | null) => {
  const page = await drawnFor(async () => <IcpCard icp={icp} countries={(icp?.countries ?? []).map(countryName)} />)();
  await act(async () => root.render(page));
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  Object.assign(api, { sent: [], refuse: "" });
  vi.stubGlobal("fetch", async (input: unknown, init?: RequestInit) => {
    if (new URL(String(input)).pathname !== "/v1/icp") return json({ user: null, workspace: { id: "north", name: "North" } });
    api.sent.push(JSON.parse(String(init!.body)));
    return api.refuse ? json({ error: api.refuse }, 400) : json({ icp: {} });
  });
  document.body.innerHTML = "<div id=root></div>";
  root = createRoot(document.getElementById("root")!);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

describe("saving the ideal customer", () => {
  it("leaves it exactly as it was when nothing changed", async () => {
    await show(ICP);
    await save();
    // Countries go by name, and the API stores them by code again (core's search-country.test.ts checks every one).
    expect(api.sent).toEqual([{ ...ICP, countries: ["Spain", "United Kingdom", "Hong Kong SAR China"] }]);
  });

  it("saves what was typed and not added, and shows it as a tag", async () => {
    await show(ICP);
    await type("countries", "France");
    expect(document.body.textContent).toContain("Unsaved changes");
    await save();
    expect(api.sent).toMatchObject([{ countries: ["Spain", "United Kingdom", "Hong Kong SAR China", "France"] }]);
    expect(tags("countries")).toContain("France");
    expect(field("countries").value).toBe("");
    expect(document.body.textContent).toContain("Saved. Every lead is rescored.");
    expect(document.body.textContent).not.toContain("Unsaved changes");
  });

  it("names the country it doesn't know, marks it, and keeps everything typed", async () => {
    api.refuse = 'Countries: "Sapin" isn\'t one we know. Use a name or a two-letter code.';
    await show(ICP);
    await type("countries", "Sapin, Italy");
    await type("keywords", "ebb");
    await save();
    expect(document.querySelector("[role=alert]")!.textContent).toContain('"Sapin"');
    const red = [...box("countries").querySelectorAll("li")].filter((li) => li.className.includes("text-kit-danger"));
    expect(red.map((li) => li.querySelector("span")!.textContent)).toEqual(["Sapin"]);
    expect(tags("countries")).toEqual(["Spain", "United Kingdom", "Hong Kong SAR China", "Sapin", "Italy"]);
    expect(tags("keywords")).toEqual(["tide", "low tide, high tide", "ebb"]);
    expect(field("countries").getAttribute("aria-invalid")).toBe("true");
  });
});

describe("a list as tags", () => {
  it("adds with Enter, a comma or a paste, and not twice", async () => {
    await show(null);
    await type("titles", "Owner");
    await press("titles", "Enter");
    await type("titles", "Skipper,");
    await paste("titles", "Founder, owner\nHead of Tides\r\nFounder");
    expect(tags("titles")).toEqual(["Owner", "Skipper", "Founder", "Head of Tides"]);
    expect(api.sent).toEqual([]);
  });

  it("keeps an industry with a comma whole", async () => {
    await show(null);
    await type("industries", "Technology, Information and Internet");
    expect(tags("industries")).toEqual([]);
    await press("industries", "Enter");
    await paste("industries", "Retail, Leisure, Travel & Tourism");
    expect(tags("industries")).toEqual(["Technology, Information and Internet", "Retail", "Leisure, Travel & Tourism"]);
  });

  it("takes out the last one with Backspace in the empty field only", async () => {
    await show(ICP);
    await type("countries", "Fr");
    await press("countries", "Backspace");
    await type("countries", "");
    await press("countries", "Backspace", { repeat: true });
    expect(tags("countries")).toHaveLength(3);
    await press("countries", "Backspace");
    expect(tags("countries")).toEqual(["Spain", "United Kingdom"]);
  });

  it("has a named button to take each one out, and moves the focus to the next", async () => {
    await show(ICP);
    expect(removeButtons("countries").map(nameOf)).toEqual(["Remove Spain", "Remove United Kingdom", "Remove Hong Kong SAR China"]);
    await click(removeButtons("countries")[1]!);
    expect(tags("countries")).toEqual(["Spain", "Hong Kong SAR China"]);
    expect(nameOf(document.activeElement as HTMLElement)).toBe("Remove Hong Kong SAR China");
    expect(box("countries").parentElement!.querySelector("[role=status]")!.textContent).toBe("Removed United Kingdom");
    await click(removeButtons("countries")[1]!);
    await click(removeButtons("countries")[0]!);
    expect(document.activeElement).toBe(field("countries"));
  });

  it("folds a very long list, and opens it when something is added", async () => {
    await show(ICP);
    expect(tags("titles")).toHaveLength(12);
    await click(button("+ 11 more", box("titles")));
    expect(tags("titles")).toHaveLength(23);
    await click(button("Show less", box("titles")));
    await type("titles", "Skipper,");
    expect(tags("titles").at(-1)).toBe("Skipper");
  });
});
