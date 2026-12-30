// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OFFICIAL_LISTINGS } from "@/lib/official-listings";
import { SIDEBAR_COOKIE } from "@/lib/sidebar-state";

const posthog = vi.hoisted(() => ({ __loaded: true, reset: vi.fn(), capture: vi.fn(), get_explicit_consent_status: vi.fn(() => "granted"), opt_in_capturing: vi.fn(), opt_out_capturing: vi.fn() }));
const actions = vi.hoisted(() => ({ logout: vi.fn(async () => {}), switchWorkspace: vi.fn(async (_: FormData) => {}), createWorkspace: vi.fn(async () => null) }));
const jar = vi.hoisted(() => ({ read: () => ({}) as Record<string, string> }));
const server = vi.hoisted(() => ({ mcp: "" }));
const api = vi.hoisted(() => ({
  me: async () => ({ user: { id: "u1", email: "you@north.example" }, workspace: { id: "1", name: "North" } }),
  listMailboxes: async () => [{ status: "active" }],
  listReplies: async () => [],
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
  wide = true;
  server.mcp = "https://api.meerko.ai/mcp";
  vi.stubGlobal("matchMedia", () => ({ matches: wide, addEventListener() {}, removeEventListener() {} }));
  // jsdom hides popovers and can't show them.
  HTMLElement.prototype.showPopover = function () { this.style.display = "block"; };
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  window.history.pushState(null, "", "/app");
  jar.read = browserCookies;
  document.body.innerHTML = "<div id=root></div>";
  root = createRoot($("#root")!);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.cookie = `${SIDEBAR_COOKIE}=; path=/app; max-age=0`;
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("collapsing", () => {
  it("is kept after a reload, already in the server's HTML", async () => {
    await show(await load());
    expect($("aside")!.style.width).toBe("240px");
    await click(named("Collapse sidebar"));
    expect($("aside")!.style.width).toBe("65px");

    const reloaded = document.createElement("div");
    reloaded.innerHTML = renderToString(await load());
    expect(reloaded.querySelector("aside")!.style.width).toBe("65px");
    expect(reloaded.querySelector("[aria-label='Expand sidebar']")).toBeTruthy();

    await click(named("Expand sidebar"));
    expect(document.cookie).not.toContain(SIDEBAR_COOKIE);
    expect(renderToString(await load())).toContain("Collapse sidebar");
  });

  it("keeps every link's name for screen readers", async () => {
    document.cookie = `${SIDEBAR_COOKIE}=collapsed; path=/app`;
    await show(await load());
    expect([...document.querySelectorAll("aside nav a")].map((a) => a.textContent)).toEqual(["Overview", "Inbox", "Leads", "Sequences", "Autopilot", "Connections", "Settings"]);
    expect(named("Connect your agent")).toBeTruthy();
  });

  it("answers Cmd and Ctrl + B, but not while typing or on a phone", async () => {
    await show(await load());
    const width = () => $("aside")!.style.width;
    await press("b", { metaKey: true });
    expect(width()).toBe("65px");
    await press("b", { ctrlKey: true });
    expect(width()).toBe("240px");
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
    expect(width()).toBe("240px");
  });
});

describe("menus", () => {
  const menus = [
    { button: "Workspace: North", items: ["NNorth", "HHarbor", "New workspace"] },
    { button: "Account: you@north.example", items: ["Plan and credits", "Docs", "Sign out"] },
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

  describe("Connect your agent", () => {
    const rows = () => [...document.querySelectorAll<HTMLAnchorElement>("[role=menu] a")];
    const groups = () => Object.fromEntries([...document.querySelectorAll("[role=menu] [role=group]")].map((g) => [g.getAttribute("aria-label"), [...g.querySelectorAll("a")].map((a) => a.getAttribute("href"))]));
    const setup = ["/claude-code#setup", "/codex#setup", "/cursor#setup", "/gemini#setup", "/mistral#setup"];

    it("links the listings, the setup steps and all agents, in a new tab", async () => {
      await show(await load());
      named("Connect your agent").focus();
      await press("ArrowDown");
      expect(groups()).toEqual({ "Opens Meerko in": Object.values(OFFICIAL_LISTINGS), "Setup steps": setup });
      expect(rows().at(-1)!.getAttribute("href")).toBe("/integrations");
      expect(rows().every((a) => a.target === "_blank" && a.rel === "noopener")).toBe(true);
      expect(document.activeElement).toBe(rows()[0]);
      await press("End");
      expect(document.activeElement).toBe(rows().at(-1));
      await press("Escape");
      expect(document.activeElement).toBe(named("Connect your agent"));
    });

    it("counts a click on a listing, and only on a listing", async () => {
      await show(await load());
      for (const [i, client] of ["claude", "chatgpt", "perplexity"].entries()) {
        await click(named("Connect your agent"));
        await click(rows()[i]);
        expect(posthog.capture).toHaveBeenLastCalledWith("official_listing_clicked", { client, location: "sidebar" });
      }
      await click(named("Connect your agent"));
      await click(rows()[3]);
      expect(posthog.capture).toHaveBeenCalledTimes(3);
    });

    it("never sends a self-hosted install to the Cloud listings", async () => {
      server.mcp = "http://localhost:8787/mcp";
      await show(await load());
      await click(named("Connect your agent"));
      const own = "/docs/mcp-clients#values";
      expect(groups()).toEqual({ "Setup steps": [own, own, own, ...setup] });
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
  await click(document.activeElement as HTMLElement);
  expect(posthog.reset).toHaveBeenCalledOnce();
  expect(posthog.opt_in_capturing).toHaveBeenCalledWith({ captureEventName: false });
  expect(actions.logout).toHaveBeenCalledOnce();
  expect(posthog.reset.mock.invocationCallOrder[0]).toBeLessThan(actions.logout.mock.invocationCallOrder[0]);
});
