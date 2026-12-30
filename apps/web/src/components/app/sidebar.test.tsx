// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OFFICIAL_LISTINGS, OWN_SERVER_STEPS } from "@/lib/official-listings";
import { SIDEBAR_COOKIE } from "@/lib/sidebar-state";

const posthog = vi.hoisted(() => ({ __loaded: true, reset: vi.fn(), capture: vi.fn(), get_explicit_consent_status: vi.fn(() => "granted"), opt_in_capturing: vi.fn(), opt_out_capturing: vi.fn() }));
const actions = vi.hoisted(() => ({ logout: vi.fn(async () => {}), switchWorkspace: vi.fn(async (_: FormData) => {}), createWorkspace: vi.fn(async () => null) }));
const jar = vi.hoisted(() => ({ read: () => ({}) as Record<string, string> }));
const server = vi.hoisted(() => ({ mcp: "" }));
const apps = vi.hoisted(() => ({ list: [] as { id: string; name: string; userEmail: string; createdAt: string; lastUsedAt: string | null }[] }));
const api = vi.hoisted(() => ({
  me: async () => ({ user: { id: "u1", email: "you@north.example" }, workspace: { id: "1", name: "North" } }),
  listMailboxes: async () => [{ status: "active" }],
  listConnectedApps: async () => apps.list,
  repliesPage: async () => ({ replies: [], next: null, conversations: 0 }),
  getCredits: async () => ({ enabled: true, balance: 640 }),
  listWorkspaces: async () => [
    { id: "1", name: "North", role: "owner", current: true },
    { id: "2", name: "Harbor", role: "owner", current: false },
  ],
}));

vi.mock("posthog-js", () => ({ default: posthog }));
vi.mock("next/navigation", () => ({ usePathname: () => "/app" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (name: string) => (name in jar.read() ? { value: jar.read()[name] } : undefined) }) }));
vi.mock("@/app/app/actions", () => actions);
vi.mock("@/lib/meerko", () => ({ mcpUrl: () => server.mcp, load: (fn: (c: typeof api) => unknown) => fn(api) }));
vi.mock("@/components/analytics/posthog-identify", () => ({ PostHogIdentify: () => null }));

const browserCookies = () => Object.fromEntries(document.cookie.split("; ").filter(Boolean).map((c) => c.split("=")));
let root: Root;
let wide: boolean;

const $ = (selector: string) => document.querySelector<HTMLElement>(selector);
const named = (start: string) => $(`aside button[aria-label^="${start}"]`)!;
const focused = () => document.activeElement?.textContent;
const press = (key: string, more: KeyboardEventInit = {}) => act(async () => void document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...more })));
const click = (el: HTMLElement) => act(async () => el.click());
const show = (ui: ReactNode) => act(async () => root.render(ui));

/** The app's layout as a fresh page load gets it: new modules, and the cookies this browser has now. */
async function load() {
  vi.resetModules();
  const { default: Layout } = await import("@/app/app/layout");
  return Layout({ children: null });
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  // jsdom has no pointer capture.
  HTMLElement.prototype.setPointerCapture = () => {};
  vi.stubGlobal("innerWidth", 1440);
  wide = true;
  server.mcp = "https://api.meerko.ai/mcp";
  vi.stubGlobal("matchMedia", () => ({ matches: wide, addEventListener() {}, removeEventListener() {} }));
  // jsdom hides popovers and can't show them.
  HTMLElement.prototype.showPopover = function () { this.style.display = "block"; };
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  window.history.pushState(null, "", "/app");
  jar.read = browserCookies;
  apps.list = [];
  document.body.innerHTML = "<div id=root></div>";
  root = createRoot($("#root")!);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.cookie = `${SIDEBAR_COOKIE}=; path=/app; max-age=0`;
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const edge = (inside: ParentNode = document) => inside.querySelector<HTMLElement>("aside [role=separator]")!;
const pointer = (type: string, x: number, more: PointerEventInit = {}) =>
  act(async () => void edge().dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, button: 0, clientX: x, ...more })));
/** What the sidebar's edge tells a screen reader: its width in words. */
const value = (inside?: ParentNode) => edge(inside).getAttribute("aria-valuetext");
/** The same after a reload, from the server's HTML alone. */
const reloaded = async () => {
  const page = document.createElement("div");
  page.innerHTML = renderToString(await load());
  return value(page);
};

describe("resizing", () => {
  beforeEach(async () => show(await load()));

  it("drags wider and narrower, up to the limits, and keeps the width after a reload", async () => {
    expect(value()).toBe("240 pixels");
    await pointer("pointerdown", 238);
    await pointer("pointermove", 318);
    expect(value()).toBe("320 pixels");
    await pointer("pointermove", 900);
    expect(value()).toBe("420 pixels");
    await pointer("pointermove", 120);
    expect(value()).toBe("180 pixels");
    await pointer("pointermove", 328);
    expect(document.documentElement.style.cursor).toBe("col-resize");
    expect(document.cookie).not.toContain(SIDEBAR_COOKIE);
    await pointer("pointerup", 328);
    expect(document.documentElement.style.cursor).toBe("");
    await pointer("pointermove", 400);
    expect(value()).toBe("330 pixels");
    expect(document.cookie).toContain(`${SIDEBAR_COOKIE}=330`);
    expect(await reloaded()).toBe("330 pixels");
  });

  it("collapses while dragging past half the smallest width, and opens when dragged out", async () => {
    await pointer("pointerdown", 240);
    await pointer("pointermove", 300);
    await pointer("pointerup", 300);
    await pointer("pointerdown", 300);
    await pointer("pointermove", 90);
    expect(value()).toBe("180 pixels");
    await pointer("pointermove", 89);
    expect(value()).toBe("Collapsed");
    await pointer("pointermove", 200);
    expect(value()).toBe("200 pixels");
    await pointer("pointermove", 20);
    await pointer("pointerup", 20);
    expect(await reloaded()).toBe("Collapsed");

    // The width from before the drag, not the narrow one it passed.
    await press("b", { metaKey: true });
    expect(value()).toBe("300 pixels");
    await press("b", { metaKey: true });
    await pointer("pointerdown", 65);
    await pointer("pointermove", 150);
    expect(value()).toBe("180 pixels");
    await pointer("pointermove", 260);
    await pointer("pointerup", 260);
    expect(await reloaded()).toBe("260 pixels");
  });

  it("ignores other buttons and a click without a move", async () => {
    await pointer("pointerdown", 240, { button: 2 });
    await pointer("pointermove", 300);
    await pointer("pointerdown", 238);
    await pointer("pointermove", 238);
    await pointer("pointerup", 238);
    expect(value()).toBe("240 pixels");
    expect(document.cookie).not.toContain(SIDEBAR_COOKIE);
  });

  it("goes back to the first width on a double-click, open or collapsed", async () => {
    const twice = () => act(async () => void edge().dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
    edge().focus();
    await press("End");
    await twice();
    expect(value()).toBe("240 pixels");
    await press("Enter");
    expect(value()).toBe("Collapsed");
    await twice();
    expect(value()).toBe("240 pixels");
    expect(document.cookie).not.toContain(SIDEBAR_COOKIE);
  });

  it("works from the keyboard", async () => {
    expect(["label", "valuemin", "valuemax", "valuenow"].map((a) => edge().getAttribute(`aria-${a}`))).toEqual(["Resize sidebar", "180", "420", "240"]);
    edge().focus();
    const widths = [];
    for (const key of ["ArrowRight", "ArrowRight", "ArrowLeft", "Home", "ArrowLeft", "End", "ArrowRight", "Enter", "ArrowLeft", "Enter"]) {
      await press(key);
      widths.push(value()!.replace(" pixels", ""));
    }
    expect(widths).toEqual(["256", "272", "256", "180", "180", "420", "420", "Collapsed", "Collapsed", "420"]);
    expect(await reloaded()).toBe("420 pixels");
  });

  it("takes at most 30% of a narrow window", async () => {
    vi.stubGlobal("innerWidth", 1024);
    await act(async () => void window.dispatchEvent(new Event("resize")));
    edge().focus();
    await press("End");
    expect(value()).toBe("307 pixels");
    expect(edge().getAttribute("aria-valuemax")).toBe("307");
  });

  it("explains itself after a short wait, but not while dragging", async () => {
    vi.useFakeTimers();
    const tip = () => edge().textContent;
    await pointer("pointerover", 238);
    expect(tip()).toBe("");
    await act(async () => vi.advanceTimersByTime(1000));
    expect(tip()).toContain("Drag to resize");
    await pointer("pointerdown", 238);
    await act(async () => vi.advanceTimersByTime(1000));
    expect(tip()).toBe("");
    vi.useRealTimers();
  });
});

describe("the saved size", () => {
  it.each([
    ["collapsed", "Collapsed"],
    ["collapsed.320", "Collapsed"],
    ["320", "320 pixels"],
    ["180", "180 pixels"],
    ["420", "420 pixels"],
    ["179", "240 pixels"],
    ["421", "240 pixels"],
    ["-300", "240 pixels"],
    ["3e2", "240 pixels"],
    ["300px", "240 pixels"],
    ["wide", "240 pixels"],
    ["", "240 pixels"],
  ])("%j loads as %s", async (saved, expected) => {
    jar.read = () => ({ [SIDEBAR_COOKIE]: saved });
    expect(await reloaded()).toBe(expected);
  });

  it("opens at the kept width after a reload while collapsed", async () => {
    document.cookie = `${SIDEBAR_COOKIE}=collapsed.320; path=/app`;
    await show(await load());
    await press("b", { ctrlKey: true });
    expect(value()).toBe("320 pixels");
  });
});

describe("collapsed", () => {
  it("keeps every link's name for screen readers", async () => {
    document.cookie = `${SIDEBAR_COOKIE}=collapsed; path=/app`;
    await show(await load());
    expect([...document.querySelectorAll("aside nav a")].map((a) => a.textContent)).toEqual(["Overview", "Inbox", "Leads", "Sequences", "Autopilot", "Settings"]);
    expect(named("Connect your AI")).toBeTruthy();
  });

  it("answers Cmd and Ctrl + B, but not while typing or on a phone", async () => {
    await show(await load());
    await press("b", { metaKey: true });
    expect(value()).toBe("Collapsed");
    await press("b", { ctrlKey: true });
    expect(value()).toBe("240 pixels");
    await press("b");
    for (const field of ["<input>", "<textarea></textarea>", "<div contenteditable tabindex=0></div>"]) {
      const box = document.body.appendChild(document.createElement("div"));
      box.innerHTML = field;
      (box.firstElementChild as HTMLElement).focus();
      expect(document.activeElement).toBe(box.firstElementChild);
      await press("b", { metaKey: true });
      box.remove();
    }
    wide = false;
    await press("b", { metaKey: true });
    expect(value()).toBe("240 pixels");
  });
});

describe("menus", () => {
  const menus = [
    { button: "Workspace: North", items: ["NNorth", "HHarbor", "New workspace"] },
    { button: "Account: you@north.example", items: ["Plan & credits", "Docs", "Sign out"] },
  ];
  it.each(menus)("$button works from the keyboard", async ({ button, items }) => {
    await show(await load());
    const trigger = named(button);
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    trigger.focus();
    await press("ArrowDown");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect([...document.querySelectorAll("[role=menu] [role^=menuitem]")].map((i) => i.textContent)).toEqual(items);
    expect(focused()).toBe(items[0]);
    await press("ArrowDown");
    expect(focused()).toBe(items[1]);
    await press("End");
    expect(focused()).toBe(items[2]);
    await press("ArrowDown");
    expect(focused()).toBe(items[0]);
    await press("ArrowUp");
    expect(focused()).toBe(items[2]);
    await press("Home");
    expect(focused()).toBe(items[0]);

    await press("Escape");
    expect($("[role=menu]")).toBeNull();
    expect(document.activeElement).toBe(trigger);

    // Enter and Space reach a button as a click.
    await click(trigger);
    expect(focused()).toBe(items[0]);
    await press("Tab");
    expect($("[role=menu]")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("ticks the current workspace and switches to another", async () => {
    await show(await load());
    await click(named("Workspace:"));
    const picks = [...document.querySelectorAll<HTMLElement>("[role=menuitemradio]")];
    expect(picks.map((p) => p.getAttribute("aria-checked"))).toEqual(["true", "false"]);
    await click(picks[1]);
    expect(actions.switchWorkspace.mock.calls[0][0].get("workspace_id")).toBe("2");
  });

  it("opens the new workspace form", async () => {
    await show(await load());
    await click(named("Workspace:"));
    await press("End");
    await click(document.activeElement as HTMLElement);
    expect($("dialog[open] input[name=name]")).toBeTruthy();
  });

  describe("Connect your AI", () => {
    const rows = () => [...document.querySelectorAll<HTMLAnchorElement>("[role=menu] a")];
    const groups = () => Object.fromEntries([...document.querySelectorAll("[role=menu] [role=group]")].map((g) => [g.getAttribute("aria-label"), [...g.querySelectorAll("a")].map((a) => a.getAttribute("href"))]));
    const setup = ["/claude-code#setup", "/codex#setup", "/cursor#setup", "/gemini#setup", "/mistral#setup"];

    it("links the listings, the setup steps and all AIs, in a new tab", async () => {
      await show(await load());
      named("Connect your AI").focus();
      await press("ArrowDown");
      expect(groups()).toEqual({ "Opens Meerko in": Object.values(OFFICIAL_LISTINGS), "Setup steps": setup });
      expect(rows().at(-1)!.getAttribute("href")).toBe("/integrations");
      expect(rows().every((a) => a.target === "_blank" && a.rel === "noopener")).toBe(true);
      expect(document.activeElement).toBe(rows()[0]);
      await press("End");
      expect(document.activeElement).toBe(rows().at(-1));
      await press("Escape");
      expect(document.activeElement).toBe(named("Connect your AI"));
    });

    it("counts a click on a listing, and only on a listing", async () => {
      await show(await load());
      for (const [i, client] of ["claude", "chatgpt", "perplexity"].entries()) {
        await click(named("Connect your AI"));
        await click(rows()[i]);
        expect(posthog.capture).toHaveBeenLastCalledWith("official_listing_clicked", { client, location: "sidebar" });
      }
      await click(named("Connect your AI"));
      await click(rows()[3]);
      expect(posthog.capture).toHaveBeenCalledTimes(3);
    });

    describe("once an AI is connected", () => {
      const app = (name: string, lastUsedAt: string | null = null) => ({ id: name, name, userEmail: "you@north.example", createdAt: "2026-01-01T00:00:00Z", lastUsedAt });

      it("names it, links Settings and offers the others", async () => {
        apps.list = [app("Claude")];
        await show(await load());
        expect($("aside")!.textContent).not.toContain("Connect your AI");
        expect(named("Claude connected").textContent).toBe("Claude connected");
        await click(named("Claude connected"));
        expect(rows()[0].getAttribute("href")).toBe("/app/settings#agent");
        expect(groups()).toEqual({ "Add another": [OFFICIAL_LISTINGS.chatgpt, OFFICIAL_LISTINGS.perplexity, ...setup] });
        expect(rows().at(-1)!.getAttribute("href")).toBe("/integrations");
      });

      it("puts the one used last first, and counts each AI once", async () => {
        apps.list = [app("Claude", "2026-01-02T00:00:00Z"), app("claude-code", "2026-01-05T00:00:00Z"), app("Claude", "2026-01-03T00:00:00Z")];
        await show(await load());
        expect($("aside")!.textContent).toContain("Claude Code +1");
      });

      it("still asks for an AI when only the Meerko CLI signed in", async () => {
        apps.list = [app("Meerko CLI (laptop)")];
        await show(await load());
        expect(named("Connect your AI")).toBeTruthy();
      });
    });

    it("never sends a self-hosted install to the Cloud listings", async () => {
      server.mcp = "http://localhost:8787/mcp";
      await show(await load());
      await click(named("Connect your AI"));
      expect(groups()).toEqual({ "Setup steps": [...Object.values(OWN_SERVER_STEPS), ...setup] });
      await click(rows()[0]);
      expect(posthog.capture).not.toHaveBeenCalled();
    });
  });

  it("shows an API key only what applies", async () => {
    const { AccountMenu } = await import("./account-menu");
    await show(<aside><AccountMenu email={null} plan={false} /></aside>);
    await click(named("Account: API key"));
    expect([...document.querySelectorAll("[role=menuitem]")].map((i) => i.textContent)).toEqual(["Docs", "Sign out"]);
  });
});

it("shows no credits, on a wide screen or in the phone's menu", async () => {
  await show(await load());
  await click($("button[aria-label='Open menu']")!);
  for (const place of ["aside", "dialog"]) {
    expect($(place)!.textContent).toContain("Overview");
    expect($(place)!.textContent).not.toMatch(/credit|640/i);
  }
  // The phone's top bar keeps the balance.
  expect($("#root")!.textContent).toContain("640 credits");
});

it("resets PostHog before signing out, and keeps the cookie answer", async () => {
  await show(await load());
  await click(named("Account:"));
  await press("End");
  // A sequence someone wrote and didn't save is theirs, not the next person's on this browser (#333).
  localStorage.setItem("meerko.sequence.1.new", "{}");
  await click(document.activeElement as HTMLElement);
  expect(localStorage.getItem("meerko.sequence.1.new")).toBeNull();
  expect(posthog.reset).toHaveBeenCalledOnce();
  expect(posthog.opt_in_capturing).toHaveBeenCalledWith({ captureEventName: false });
  expect(actions.logout).toHaveBeenCalledOnce();
  expect(posthog.reset.mock.invocationCallOrder[0]).toBeLessThan(actions.logout.mock.invocationCallOrder[0]);
});
