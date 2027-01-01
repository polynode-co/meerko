/**
 * The onboarding sequence's rules: where a new user is, and so what the next email asks of them.
 *
 * A user moves through five steps to their first sequence: connect an AI client, find leads, find their emails,
 * connect a mailbox, start a sequence. They don't take them in order (someone who signs up from ChatGPT finds leads
 * before they ever see a mailbox page), so each email asks for the FIRST step not yet done, and never one already done.
 *
 * What's done comes from person properties the API sets once, the first time each milestone event fires
 * (`MILESTONES` below, written by `apps/api/src/analytics.ts`). PostHog evaluates the same rules per send through
 * {@link liquidByStep}, so the TypeScript `nextStep` the tests check and the Liquid that sends can't disagree: the
 * Liquid is generated from the same step table. That table and the next-step rule are @meerko/core's (`onboarding.ts`),
 * written once for the app and the emails.
 */
import { nextOnboardingStep, ONBOARDING_STEPS, STEP_DONE_WHEN, type OnboardingMilestone, type OnboardingStep } from "@meerko/core";
import type { EventName } from "../analytics.ts";

/** A thing a user did that onboarding cares about: core's milestones, plus the first approval (not a step). */
export type Milestone = OnboardingMilestone | "emails_approved";

/**
 * Each milestone's event, and the person property set once (`$set_once`, an ISO timestamp) when it first fires.
 * `capture` in `analytics.ts` reads this table, so a new milestone is one line here.
 */
export const MILESTONES: Record<Milestone, { event: EventName; property: string }> = {
  icp_set: { event: "icp_set", property: "icp_set_at" },
  ai_client_connected: { event: "ai_client_connected", property: "ai_client_connected_at" },
  leads_found: { event: "leads_searched", property: "leads_found_at" },
  emails_found: { event: "rows_enriched", property: "emails_found_at" },
  mailbox_connected: { event: "mailbox_connected", property: "mailbox_connected_at" },
  sequence_started: { event: "sequence_started", property: "sequence_started_at" },
  emails_approved: { event: "emails_approved", property: "emails_approved_at" },
};

/**
 * Set once by a person's first MCP tool call. Not a milestone: `$mcp_tool_call` is @posthog/mcp's event, not one of ours,
 * so /mcp stamps it (`app.ts`). The first-prompts email goes only to people without it.
 */
export const MCP_TOOL_CALLED_PROPERTY = "mcp_tool_called_at";

/**
 * Set once when a person first connects an AI. `ai_client_connected_at` can't stand in for it: the Meerko CLI signing in
 * sets that one too, and the first-prompts email doesn't go to someone who only has the CLI.
 */
export const AI_APP_CONNECTED_PROPERTY = "ai_app_connected_at";

/** The CLI registers as "Meerko CLI (<host>)". The first-prompts workflow's trigger excludes the same name. */
const isMeerkoCli = (clientName: unknown) => typeof clientName === "string" && /meerko cli/i.test(clientName);

/**
 * `mcp_tool_called_at` is only set since the release of 2026-12-30, so someone who first connected before it can have
 * used tools without having it. First prompts goes only to people first connected after this (#360): the first round
 * hour once that release was live. Both workflows in PostHog compare `ai_client_connected_at` with this same date.
 */
export const TOOL_CALLS_RECORDED_SINCE = "2026-12-30T10:00:00Z";

/** First connected since tool calls are recorded: the date check both workflows make. */
export const CONNECTED_SINCE_RECORDED = { [MILESTONES.ai_client_connected.property]: TOOL_CALLS_RECORDED_SINCE };

/**
 * Who the first-prompts email goes to or is due to: they connected an AI, first did so since tool calls are recorded,
 * and have called no tool. Onboarding's day-1 email skips them (#248), so they don't get both on the same day.
 */
export const FIRST_PROMPTS_DUE = {
  set: [AI_APP_CONNECTED_PROPERTY],
  notSet: [MCP_TOOL_CALLED_PROPERTY],
  after: CONNECTED_SINCE_RECORDED,
} as const;

/** The person properties an event sets once: its milestone's, and {@link AI_APP_CONNECTED_PROPERTY}. Empty for most. */
export function setOnceProperties(event: string, properties: Record<string, unknown> = {}): string[] {
  const milestone = Object.values(MILESTONES).find((m) => m.event === event)?.property;
  const aiApp = event === MILESTONES.ai_client_connected.event && !isMeerkoCli(properties.client_name);
  return [...(milestone ? [milestone] : []), ...(aiApp ? [AI_APP_CONNECTED_PROPERTY] : [])];
}

/** What a user has done, as PostHog knows it. */
export type UserState = Partial<Record<Milestone, boolean>>;

/**
 * The onboarding steps, in the order the emails ask for them, with what finishes each (`done`: once any of these is).
 * Both come from @meerko/core (`ONBOARDING_STEPS`, `STEP_DONE_WHEN`), the rule the dashboard checklist, the MCP
 * first-run guidance and `GET /v1/onboarding` use, so an email never asks for a step the app shows as done.
 */
export const STEPS: readonly { step: OnboardingStep; done: readonly OnboardingMilestone[] }[] = ONBOARDING_STEPS.map((step) => ({
  step,
  done: STEP_DONE_WHEN[step],
}));

export type Step = OnboardingStep;
/** `done`: every step is, so onboarding has nothing to ask. */
export type NextStep = Step | "done";

/**
 * The step an email asks for: core's next step (`nextOnboardingStep`). `known` are milestones the workflow's own
 * graph already guarantees at that point (day 3's "mailbox connected" branch), counted as done even if the property
 * is missing.
 */
export function nextStep(state: UserState, known: readonly Milestone[] = []): NextStep {
  const done = { ...state, ...Object.fromEntries(known.map((m) => [m, true])) };
  return nextOnboardingStep(done) ?? "done";
}

/** The steps an email can land on, given what its graph position guarantees. */
export function reachableSteps(known: readonly Milestone[] = []): NextStep[] {
  const steps: NextStep[] = STEPS.filter((s) => !s.done.some((m) => known.includes(m))).map((s) => s.step);
  return [...steps, "done"];
}

/** A step's "not done" test in Liquid: every milestone that finishes it is blank on the person. */
function liquidNotDone(done: readonly Milestone[]): string {
  return done.map((m) => `person.properties.${MILESTONES[m].property} == blank`).join(" and ");
}

/**
 * One rendering per reachable step, chosen per send: `{% if <connect_ai not done> %}…{% elsif … %}…{% else %}<done>{% endif %}`.
 * `elsif` gives first-not-done, the same rule as {@link nextStep}.
 */
export function liquidByStep(render: (step: NextStep) => string, known: readonly Milestone[] = []): string {
  const steps = STEPS.filter((s) => !s.done.some((m) => known.includes(m)));
  if (steps.length === 0) return render("done");
  const branches = steps.map((s, i) => `{% ${i === 0 ? "if" : "elsif"} ${liquidNotDone(s.done)} %}${render(s.step)}`);
  return `${branches.join("")}{% else %}${render("done")}{% endif %}`;
}

/** A sample person for each state, for the tests and the preview: every milestone in `state` set, the rest absent. */
export function samplePerson(state: UserState, name = "Ada Lovelace"): { properties: Record<string, string> } {
  const properties: Record<string, string> = { name, email: "ada@example.com" };
  for (const [m, on] of Object.entries(state)) if (on) properties[MILESTONES[m as Milestone].property] = "2026-12-01T10:00:00.000Z";
  return { properties };
}

/** A user state that lands on each step: everything before it done, nothing after. */
export const STATE_AT: Record<NextStep, UserState> = {
  connect_ai: {},
  find_leads: { ai_client_connected: true },
  find_emails: { ai_client_connected: true, leads_found: true },
  connect_mailbox: { ai_client_connected: true, leads_found: true, emails_found: true },
  start_sequence: { ai_client_connected: true, leads_found: true, emails_found: true, mailbox_connected: true },
  done: { ai_client_connected: true, leads_found: true, emails_found: true, mailbox_connected: true, sequence_started: true },
};
