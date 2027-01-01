// The onboarding sequence's rules: which step each user state gets, that a step already done is never asked for, and
// that the Liquid PostHog evaluates at send picks the same step as the TypeScript rule.
import { nextOnboardingStep, ONBOARDING_STEPS, STEP_DONE_WHEN } from "@meerko/core";
import { firstPrompts } from "@meerko/sdk/first-prompts";
import { Liquid } from "liquidjs";
import { describe, expect, it, vi } from "vitest";
import { LIFECYCLE_EMAILS } from "./index.ts";
import { MCP_TOOL_CALLED_PROPERTY, MILESTONES, nextStep, reachableSteps, samplePerson, setOnceProperties, STATE_AT, STEPS, TOOL_CALLS_RECORDED_SINCE, type Milestone, type NextStep, type UserState } from "./sequence.ts";
import { heroUrl } from "./shell.ts";
import { STEP_COPY } from "./steps.ts";
import type { LifecycleEmail } from "./types.ts";

const ALL = Object.keys(MILESTONES) as Milestone[];
/** Every combination of milestones: 2^6 user states. */
const EVERY_STATE: UserState[] = Array.from({ length: 1 << ALL.length }, (_, bits) =>
  Object.fromEntries(ALL.map((m, i) => [m, (bits & (1 << i)) !== 0])),
);
const label = (s: UserState) => ALL.filter((m) => s[m]).join("+") || "nothing";

describe("nextStep", () => {
  it.each(Object.entries(STATE_AT))("lands on %s", (step, state) => {
    expect(nextStep(state)).toBe(step);
  });

  it("asks someone who signed up from ChatGPT and found leads for emails, not to connect their AI or a mailbox first", () => {
    expect(nextStep({ ai_client_connected: true, leads_found: true })).toBe("find_emails");
    expect(nextStep({ leads_found: true, emails_found: true })).toBe("connect_mailbox");
  });

  it("doesn't ask for a mailbox someone already connected, nor for an AI from someone who found leads in the dashboard", () => {
    expect(nextStep({ mailbox_connected: true })).toBe("connect_ai");
    expect(nextStep({ mailbox_connected: true, ai_client_connected: true })).toBe("find_leads");
    expect(nextStep({ leads_found: true })).toBe("find_emails");
  });

  it("has nothing to ask once a sequence started", () => {
    expect(nextStep({ sequence_started: true })).toBe("connect_mailbox");
    expect(nextStep({ sequence_started: true, mailbox_connected: true })).toBe("done");
  });

  it.each(EVERY_STATE.map((s) => [label(s), s] as const))("never asks for a done step, and asks for the first one not done (%s)", (_l, state) => {
    const step = nextStep(state);
    const i = step === "done" ? STEPS.length : STEPS.findIndex((s) => s.step === step);
    STEPS.forEach((s, j) => {
      const isDone = s.done.some((m) => state[m]);
      if (j < i) expect(isDone).toBe(true);
      if (j === i) expect(isDone).toBe(false);
    });
  });

  it.each(EVERY_STATE.map((s) => [label(s), s] as const))("picks the step core's onboarding picks, the app's checklist and GET /v1/onboarding (%s)", (_l, state) => {
    expect(nextStep(state)).toBe(nextOnboardingStep(state) ?? "done");
  });

  it("asks for core's steps, in core's order", () => {
    expect(STEPS.map((s) => s.step)).toEqual([...ONBOARDING_STEPS]);
    for (const s of STEPS) expect(s.done).toEqual(STEP_DONE_WHEN[s.step]);
  });

  it("counts what the graph guarantees as done", () => {
    expect(nextStep({ ai_client_connected: true, leads_found: true, emails_found: true }, ["mailbox_connected"])).toBe("start_sequence");
    expect(reachableSteps(["mailbox_connected"])).not.toContain("connect_mailbox");
  });
});

// --- The Liquid PostHog runs, against the same rule ---

const liquid = new Liquid();
const render = (template: string, state: UserState) =>
  liquid.parseAndRenderSync(template, { person: samplePerson(state), event: { properties: { sequence_id: "seq_1", mailbox: "ada@example.com", balance: 38 } }, unsubscribe_url: "https://example.com/u" });

/** The step a rendered email asks for, read off its banner. */
const heroStep = (html: string): NextStep | undefined =>
  (Object.keys(STEP_COPY) as NextStep[]).find((s) => html.includes(heroUrl(STEP_COPY[s].hero.name)));

const stepAware = LIFECYCLE_EMAILS.filter((e) => e.known && e.key !== "welcome");

describe.each(stepAware.map((e) => [e.key, e] as const))("%s", (_key, email) => {
  it.each(EVERY_STATE.map((s) => [label(s), s] as const))("asks for the step nextStep picks (%s)", (_l, state) => {
    const step = nextStep(state, email.known);
    const html = render(email.html, state);
    expect(heroStep(html)).toBe(step);
    expect(html).toContain(STEP_COPY[step].hero.alt);
    // Exactly one rendering survives the branch.
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(render(email.text, state)).not.toMatch(/{%|%}/);
    expect(render(email.subject, state).length).toBeGreaterThan(0);
  });
});

describe("welcome", () => {
  const email = LIFECYCLE_EMAILS.find((e) => e.key === "welcome")!;
  it.each(EVERY_STATE.map((s) => [label(s), s] as const))("names the step nextStep picks (%s)", (_l, state) => {
    const html = render(email.html, state);
    expect(html).toContain(STEP_COPY[nextStep(state)].welcome);
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("asks a ChatGPT sign-up to find leads, not to connect a mailbox", () => {
    const html = render(email.html, { ai_client_connected: true });
    expect(html).toContain(STEP_COPY.find_leads.welcome);
    expect(html).not.toContain("Connect a mailbox");
  });
});

/** A second after and a second before tool calls are recorded. */
const SINCE = new Date(Date.parse(TOOL_CALLS_RECORDED_SINCE) + 1000).toISOString();
const BEFORE = new Date(Date.parse(TOOL_CALLS_RECORDED_SINCE) - 1000).toISOString();

/** What a workflow does with a person `hours` after its event: the wait, then the person properties it checks. */
function sendsEmail({ trigger }: LifecycleEmail, event: string, hours: number, properties: Record<string, string>): boolean {
  const { unlessSet = [], onlyAfter = {}, unlessAll } = trigger;
  const allAfter = (dates: Readonly<Record<string, string>>) =>
    Object.entries(dates).every(([k, date]) => Date.parse(properties[k] ?? "") > Date.parse(date));
  if (event !== trigger.event || hours < Number.parseInt(trigger.after!) * 24) return false;
  if (unlessSet.some((k) => properties[k])) return false;
  if (!allAfter(onlyAfter)) return false;
  return !(unlessAll && unlessAll.set.every((k) => properties[k]) && unlessAll.notSet.every((k) => !properties[k]) && allAfter(unlessAll.after));
}

describe("onboarding day 1 and first prompts, for someone who signs up (#248)", () => {
  /** The day-one emails someone gets who did all this within a day of signing up, `clients` being what they connected. */
  const dayOne = ({ clients = [], calledTool = false, firstConnected = SINCE }: { clients?: string[]; calledTool?: boolean; firstConnected?: string }) => {
    const names = clients.flatMap((client_name) => setOnceProperties("ai_client_connected", { client_name }));
    const properties = Object.fromEntries([...names, ...(calledTool ? [MCP_TOOL_CALLED_PROPERTY] : [])].map((k) => [k, SINCE]));
    // Set once, so a later connection doesn't move it.
    if (properties.ai_client_connected_at) properties.ai_client_connected_at = firstConnected;
    // The first-prompts trigger's own filter: the CLI connecting doesn't start it.
    const events = ["sign_up", ...(clients.some((c) => !c.startsWith("Meerko CLI")) ? ["ai_client_connected"] : [])];
    return ["first-prompts", "onboarding-day-1-next-step"].filter((key) => {
      const email = LIFECYCLE_EMAILS.find((e) => e.key === key)!;
      return events.some((event) => sendsEmail(email, event, 24, properties));
    });
  };

  it.each([
    ["connected an AI, called no tool", { clients: ["Claude"] }, "first-prompts"],
    ["connected an AI and the CLI, called no tool", { clients: ["Meerko CLI (laptop)", "ChatGPT"] }, "first-prompts"],
    ["connected an AI and called a tool", { clients: ["Claude"], calledTool: true }, "onboarding-day-1-next-step"],
    ["called a tool with an API key", { calledTool: true }, "onboarding-day-1-next-step"],
    ["connected nothing", {}, "onboarding-day-1-next-step"],
    ["first connected before tool calls were recorded, then again", { clients: ["Claude"], firstConnected: BEFORE }, "onboarding-day-1-next-step"],
    ["only signed in to the Meerko CLI", { clients: ["Meerko CLI (laptop)"] }, "onboarding-day-1-next-step"],
  ])("sends one email, the right one: %s", (_l, person, key) => {
    expect(dayOne(person)).toEqual([key]);
  });
});

describe("first prompts (connected, nothing asked yet)", () => {
  const email = LIFECYCLE_EMAILS.find((e) => e.key === "first-prompts")!;
  const sends = (event: string, hours: number, properties: Record<string, string>) => sendsEmail(email, event, hours, properties);

  it("goes a day after an AI connects, to someone who called no tool", () => {
    expect(email.trigger.after).toBe("1 day");
    expect(sends("ai_client_connected", 24, { ai_client_connected_at: SINCE })).toBe(true);
    expect(sends("ai_client_connected", 23, { ai_client_connected_at: SINCE })).toBe(false);
    expect(sends("sign_up", 24, { ai_client_connected_at: SINCE })).toBe(false);
  });

  it("skips anyone who called a tool", () => {
    expect(sends("ai_client_connected", 24, { ai_client_connected_at: SINCE, [MCP_TOOL_CALLED_PROPERTY]: SINCE })).toBe(false);
  });

  it("skips anyone first connected before tool calls were recorded, or with no date", () => {
    expect(sends("ai_client_connected", 24, { ai_client_connected_at: BEFORE })).toBe(false);
    expect(sends("ai_client_connected", 24, {})).toBe(false);
  });

  it.each([
    ["no ICP", {}, null],
    ["an ICP", { icp_set: true }, {}],
  ] as const)("asks with the same prompts as the page after connecting (%s)", (_l, state, icp) => {
    const text = render(email.text, state);
    for (const prompt of firstPrompts({ icp })) expect(text).toContain(`> ${prompt}`);
    expect(text.match(/^> /gm)).toHaveLength(3);
    expect(render(email.html, state).match(/<h1/g)).toHaveLength(1);
  });
});

it("greets by first name, or 'there'", () => {
  const email = LIFECYCLE_EMAILS.find((e) => e.key === "welcome")!;
  expect(render(email.html, {})).toContain("Hi Ada,");
  expect(liquid.parseAndRenderSync(email.html, { person: { properties: {} } })).toContain("Hi there,");
});

// --- The person properties the rules read ---

const captured: unknown[] = [];
vi.mock("posthog-node", () => ({
  PostHog: class {
    capture(e: unknown) {
      captured.push(e);
    }
    async flush() {}
  },
}));

describe("analytics", () => {
  it("marks the person once on a milestone event, and only then", async () => {
    const { createAnalytics } = await import("../analytics.ts");
    const analytics = createAnalytics({ POSTHOG_API_KEY: "k" });
    await analytics.capture({ distinctId: "u1", event: "leads_searched" });
    await analytics.capture({ distinctId: "u1", event: "sign_in_completed" });
    const [found, signIn] = captured as { properties: Record<string, unknown> }[];
    expect(found!.properties.$set_once).toEqual({ leads_found_at: expect.stringMatching(/^\d{4}-/) });
    expect(signIn!.properties).not.toHaveProperty("$set_once");
  });

  it("tells an AI connecting from the Meerko CLI signing in", async () => {
    const { createAnalytics } = await import("../analytics.ts");
    const analytics = createAnalytics({ POSTHOG_API_KEY: "k" });
    captured.length = 0;
    await analytics.capture({ distinctId: "u1", event: "ai_client_connected", properties: { client_name: "Claude" } });
    await analytics.capture({ distinctId: "u1", event: "ai_client_connected", properties: { client_name: "Meerko CLI (laptop)" } });
    const at = expect.stringMatching(/^\d{4}-/);
    expect((captured as { properties: Record<string, unknown> }[]).map((e) => e.properties.$set_once)).toEqual([
      { ai_client_connected_at: at, ai_app_connected_at: at },
      { ai_client_connected_at: at },
    ]);
  });

  it("has one milestone property per event", () => {
    const events = Object.values(MILESTONES).map((m) => m.event);
    expect(new Set(events).size).toBe(events.length);
  });
});
