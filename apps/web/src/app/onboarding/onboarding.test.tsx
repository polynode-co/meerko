// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A workspace held in memory: leads, one draft sequence and a mailbox, behind the calls the onboarding makes. */
const api = vi.hoisted(() => {
  type Data = Record<string, unknown>;
  const s = { rows: [] as { id: string; data: Data; icp: null }[], status: "draft", enrolled: 0, started: 0, misses: false, balance: 200 };
  const reachable = (d: Data) => !!d.email && d.email_verification !== "undeliverable";
  const seq = () => ({ id: "s1", name: "First", status: s.status, tableId: "t1", mailboxIds: ["m1"], steps: [{ subject: "Hi", body: "Hello", delayDays: 0 }], enrolled: s.enrolled });
  const client = {
    getOnboarding: async () => ({
      steps: [], next_step: null, done_count: 0, credits_low: false,
      milestones: { icp_set: true, ai_client_connected: true, leads_found: s.rows.length > 0, emails_found: false, mailbox_connected: true, sequence_started: s.status !== "draft" },
    }),
    listConnectedApps: async () => [],
    listMailboxes: async () => [{ id: "m1", email: "me@north.example", status: "active" }],
    listTables: async () => [{ id: "t1", name: "Leads", rowCount: s.rows.length, createdAt: "2026-01-01" }],
    queryRows: async (_: string, o: { limit?: number }) => s.rows.slice(0, o.limit),
    listSequences: async () => [seq()],
    getSequence: async () => seq(),
    previewSequence: async () => ({ rowId: "r0", to: (s.rows[0]?.data.email as string) ?? null, missingVars: [], steps: [{ subject: "Hi", body: "Hello" }] }),
    enrichCost: async (_: string, o: { limit: number }) => {
      const remaining = s.rows.filter((r) => !r.data.email && !r.data.email_certainty).length;
      const leads = Math.min(o.limit, remaining);
      return { enabled: true, leads, missingInput: 0, remaining, prices: { email: 5, email_verification: 1 }, maxCredits: leads * 6, balance: s.balance, leadsCovered: Math.min(leads, Math.floor((s.balance + 1) / 6)) };
    },
    updateSequence: async () => seq(),
    enrollRows: async () => {
      const enrolled = s.rows.filter((r) => reachable(r.data)).length;
      s.enrolled += enrolled;
      return { enrolled, skipped: { no_email: s.rows.filter((r) => !r.data.email).length, undeliverable: 0, suppressed: 0, missing_vars: 0, already_enrolled: 0 }, byMailbox: {} };
    },
    startSequence: async () => ((s.status = "active"), s.started++, seq()),
    approveEmails: async () => ({ approved: s.enrolled }),
    enrichRows: async (_: string, o: { limit: number }) => {
      const left = () => s.rows.filter((r) => !r.data.email && !r.data.email_certainty);
      const now = left().slice(0, o.limit);
      for (const r of now) Object.assign(r.data, s.misses ? { email_certainty: "not_found" } : { email: `${r.id}@acme.example`, email_certainty: "ultra_sure" });
      return { processed: now.length, found: { email: s.misses ? 0 : now.length }, notFound: s.misses ? now.length : 0, errors: 0, inProgress: 0, remaining: left().length };
    },
  };
  return { s, client };
});

vi.mock("posthog-js", () => ({ default: { __loaded: false } }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {}, refresh() {} }), redirect: () => {} }));
vi.mock("@/lib/meerko", () => ({ meerko: async () => api.client, session: async () => api.client }));

const { approveAndStart, snapshot } = await import("./actions");
const { OnboardingFlow } = await import("./flow");

let root: Root;
const text = () => document.body.textContent!;
const button = (label: string) => [...document.querySelectorAll("button")].find((b) => b.textContent!.includes(label));
const click = (label: string) => act(async () => button(label)!.click());
const open = async (step: "find_leads" | "approve_emails" | "done" | "connect_mailbox", mailboxError: { provider: "gmail" | "outlook"; message: string } | null = null) => {
  const initial = await snapshot();
  if (mailboxError) initial.onboarding.milestones.mailbox_connected = false;
  await act(async () =>
    root.render(<OnboardingFlow userKey="u" initial={initial} initialStep={step} next="/app" mailboxError={mailboxError} mailboxConnected={null} connect={{ oauth: true, outlook: true }} urls={{ mcp: "https://api.meerko.ai/mcp" }} />),
  );
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("scrollTo", () => {});
  localStorage.clear();
  Object.assign(api.s, { status: "draft", enrolled: 0, started: 0, misses: false, balance: 200 });
  api.s.rows = Array.from({ length: 6 }, (_, i) => ({ id: `r${i}`, data: { first_name: `Ana ${i}` }, icp: null }));
  document.body.innerHTML = "<div id=root></div>";
  root = createRoot(document.querySelector("#root")!);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

describe("the last onboarding step, when no lead has an email", () => {
  it("doesn't start a sequence nobody can receive", async () => {
    const res = await approveAndStart("s1");
    expect(res).toMatchObject({ ok: false, error: expect.stringMatching(/no(ne)? .*email address/i) });
    expect(api.s).toMatchObject({ status: "draft", started: 0 });
  });

  it("says so, and offers to find them with the cost before pressing", async () => {
    await open("approve_emails");
    expect(text()).toContain("These leads have no email address yet");
    expect(text()).toMatch(/5 credits for each email found/);
    expect(text()).toContain("36 credits at most");
    expect(text()).toContain("You have 200");
    expect(text()).not.toContain("enough for");
    expect(button("Approve and start")).toBeUndefined();

    await click("Find their emails");
    expect(text()).not.toContain("no email address yet");
    await click("Approve and start");
    expect(api.s).toMatchObject({ status: "active", enrolled: 6 });
  });

  it("says how many leads the credits cover when they don't cover them all", async () => {
    api.s.balance = 12;
    await open("approve_emails");
    expect(text()).toContain("You have 12. That is enough for 2 of these 6 leads");
  });

  it("stays a draft when it's skipped, and the last page doesn't say it started", async () => {
    await open("approve_emails");
    await click("Save as draft");
    expect(api.s.status).toBe("draft");
    expect(text()).not.toContain("approved and started");
    expect(button("Find their emails")).toBeDefined();
  });

  it("doesn't call it started when a sequence is on with nobody in it", async () => {
    api.s.status = "active";
    await open("done");
    expect(text()).not.toContain("Your first emails go out");
    expect(button("Find their emails")).toBeDefined();
  });

  it("says when it looked and found none, and doesn't offer to look again", async () => {
    api.s.misses = true;
    await open("approve_emails");
    await click("Find their emails");
    expect(text()).toContain("no working email address for these leads");
    expect(button("Find their emails")).toBeUndefined();
    expect(button("Approve and start")!.disabled).toBe(true);
  });
});

it("talks about Outlook when Microsoft's sign-in is what failed", async () => {
  await open("connect_mailbox", { provider: "outlook", message: "Meerko didn't get permission to use this Outlook mailbox." });
  expect(text()).toContain("Outlook not connected");
  expect(text()).not.toContain("Google said no");
  expect(button("Try Outlook again")).toBeDefined();
});

describe("the bottom of a question", () => {
  it("shows as many bars as steps, and says press Enter", async () => {
    await open("find_leads");
    const [, total] = text().match(/Step \d+ of (\d+)/)!;
    expect(document.querySelectorAll("div[aria-hidden] > span.h-1")).toHaveLength(Number(total));
    expect(text()).toContain("press Enter");
  });

  it("doesn't say press Enter while Continue is off", async () => {
    api.s.rows = [];
    await open("find_leads");
    expect(button("Continue")!.disabled).toBe(true);
    expect(text()).not.toContain("press Enter");
  });
});
