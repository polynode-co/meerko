// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Onboarding, OnboardingStep } from "@meerko/sdk";
import DashboardLayout from "@/app/app/layout";
import NewSequencePage from "@/app/app/sequences/new/page";
import { GettingStarted } from "./getting-started";
import { NextStep } from "./next-step";

type Mailbox = { status: "active" | "error"; heldAt: string | null };

const posthog = vi.hoisted(() => ({ __loaded: true, capture: vi.fn() }));
const now = vi.hoisted(() => ({ leads: 0, mailboxes: [] as unknown[] }));
const connectMailbox = vi.hoisted(() => vi.fn());
const api = vi.hoisted(() => ({
  me: async () => ({ user: { id: "u1", email: "you@north.example" }, workspace: { id: "1", name: "North" } }),
  listMailboxes: async () => now.mailboxes,
  listConnectedApps: async () => [],
  listTables: async () => [],
  repliesPage: async () => ({ replies: [], next: null, conversations: 0 }),
  getCredits: async () => ({ enabled: true, balance: 640 }),
  listWorkspaces: async () => [{ id: "1", name: "North", role: "owner", current: true }],
  pipeline: async () => ({ total: now.leads }),
  mailboxConnectOptions: async () => ({ oauth: false, outlook: true, url: null }),
}));

vi.mock("posthog-js", () => ({ default: posthog }));
vi.mock("next/navigation", () => ({ usePathname: () => "/app/leads", useRouter: () => ({ refresh() {} }), unstable_isUnrecognizedActionError: () => false }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/meerko", () => ({ mcpUrl: () => "https://api.meerko.ai/mcp", load: (fn: (c: typeof api) => unknown) => fn(api) }));
vi.mock("@/app/app/perform", () => ({ perform: async (_: string, _name: string, args: unknown[]) => ({ result: await connectMailbox(...args) }) }));
vi.mock("@/components/analytics/posthog-identify", () => ({ PostHogIdentify: () => null }));
vi.mock("@/components/app/sidebar", () => ({ Sidebar: () => null }));
vi.mock("@/components/app/drawn-for", () => ({ drawnFor: <T,>(page: T) => page }));

let root: Root;
const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector);
const strip = () => $("[data-mailbox-strip]");
const show = (ui: ReactNode) => act(async () => root.render(ui));
const draw = async (page: ReactNode = null) => show(await DashboardLayout({ children: page }));
const mailbox = (more: Partial<Mailbox> = {}): Mailbox => ({ status: "active", heldAt: null, ...more });

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  now.leads = 12;
  now.mailboxes = [];
  document.body.innerHTML = "<div id=root></div>";
  root = createRoot($("#root")!);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("when the strip shows", () => {
  it("shows with leads and no mailbox", async () => {
    await draw();
    expect(strip()?.textContent).toContain("Connect your mailbox");
  });

  it("doesn't without leads", async () => {
    now.leads = 0;
    await draw();
    expect(strip()).toBeNull();
  });

  it.each([
    ["connected", mailbox()],
    ["paused by Meerko", mailbox({ heldAt: "2026-12-30T10:00:00Z" })],
    ["one that lost access", mailbox({ status: "error" })],
  ])("doesn't with a mailbox: %s", async (_, m) => {
    now.mailboxes = [m];
    await draw();
    expect(strip()).toBeNull();
  });
});

it("opens the dialog in one click, and once connected says so and goes away", async () => {
  await draw();
  expect($("dialog")).toBeNull();
  await act(async () => strip()!.querySelector("button")!.click());
  expect(posthog.capture.mock.calls).toEqual([["mailbox_strip_clicked"]]);
  expect($("dialog")!.textContent).toContain("Connect a mailbox");
  expect([...document.querySelectorAll("[role=tab]")].map((t) => t.textContent)).toEqual(expect.arrayContaining(["Gmail / Google Workspace", "Outlook / Microsoft 365", "Other"]));

  connectMailbox.mockResolvedValue({ ok: true, message: "Connected you@north.example." });
  await act(async () => $<HTMLFormElement>("dialog form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  now.mailboxes = [mailbox()];
  await draw();
  expect(strip()).toBeNull();
  expect($("dialog")).toBeNull();
  expect($("[role=status]")!.textContent).toContain("Connected you@north.example.");
});

describe("pages that already ask for the mailbox", () => {
  const asks = () => !!$("main [data-asks-mailbox]");
  const steps = ["connect_ai", "find_leads", "find_emails", "connect_mailbox", "start_sequence"] as const;
  const at = (next: OnboardingStep) => ({ steps: steps.map((id) => ({ id, done: false })), next_step: next, done_count: 0 }) as unknown as Onboarding;

  it("hides on those, through the class that looks for their mark", async () => {
    await draw();
    expect($("main")!.className).toContain("group/main");
    expect(strip()!.className).toContain("group-has-data-asks-mailbox/main:hidden");
  });

  it("are marked only while they do", async () => {
    await draw(<GettingStarted onboarding={at("connect_mailbox")} mcpUrl="" />);
    expect(asks()).toBe(true);
    await draw(<GettingStarted onboarding={at("find_emails")} mcpUrl="" />);
    expect(asks()).toBe(false);
    await draw(<NextStep onboarding={at("connect_mailbox")} />);
    expect(asks()).toBe(true);
    await draw(<NextStep onboarding={at("find_emails")} />);
    expect(asks()).toBe(false);
    await draw(await NewSequencePage({ searchParams: Promise.resolve({}) }));
    expect(asks()).toBe(true);
  });
});
