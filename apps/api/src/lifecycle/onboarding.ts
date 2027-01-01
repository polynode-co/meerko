import { FIRST_PROMPTS_DUE, liquidByStep, type Milestone, type NextStep } from "./sequence.ts";
import { button, layout, p, type EmailLayout } from "./shell.ts";
import { MAILBOX_HELP_URL, STEP_COPY } from "./steps.ts";
import type { LifecycleEmail, WorkflowStep } from "./types.ts";

/**
 * "Onboarding: first sequence (day 1, 3, 7)", the workflow on `sign_up` built in PostHog on 2026-11-11 (#116). It ends
 * when a sequence starts. Each email asks for the user's next step (`sequence.ts`), chosen per send, so someone who
 * signed up from ChatGPT and already found leads is asked for emails or a mailbox, never to connect their AI.
 *
 * The step ids are the graph's: day 3 has two branches (mailbox connected or not), so `email_2a` knows the mailbox is
 * connected.
 *
 * The graph, as rebuilt in dev on 2026-12-11 (#139): sign_up → wait 1 day → `email_1`, skipped for whoever the
 * first-prompts email goes to (`FIRST_PROMPTS_DUE`, `branch_first_prompts_d1`, #248) → wait 2 days → branch on the
 * person's `mailbox_connected_at` → `email_2a` (set) and exit, or `email_2b` → wait up to 4 days for
 * `mailbox_connected` (exit if it comes) → `email_3`. A started sequence (the conversion) exits at any point.
 *
 * prd still has the older graph, which waits on events instead: up to 1 day for `mailbox_connected` (if it comes, no
 * day-1 email), then up to 2 days more for it, and someone who connected one gets `email_2a` only after 2 more days
 * without a `sequence_started`. Its `branch_first_prompts_d1`, between the first wait and `email_1`, is a staged draft
 * since 2027-01-01 (#360): publish it right after switching on the first-prompts workflow, not before, or it skips day 1
 * with nothing in its place. The rest of the dev graph isn't in prd yet.
 */
const PRD = "01a1ca4b-0976-0000-b18f-a6d6bd32dcab";
/** The dev copy (draft: dev has no email sender). */
const DEV = "01a20e2e-5170-0000-9aff-816cac26c976";
const at = (actionId: string): Partial<Record<"dev" | "prd", WorkflowStep>> => ({
  prd: { workflowId: PRD, actionId },
  dev: { workflowId: DEV, actionId },
});

const REASON = "You get this because you signed up for Meerko. It stops once your first sequence starts.";

type Day = "day1" | "day3" | "day7";

/** One onboarding email, as it reads on the given step. */
function stepLayout(step: NextStep, day: Day): EmailLayout {
  const copy = STEP_COPY[step];
  const headline = day === "day3" ? copy.again : copy.headline;
  // Day 7 is the last one: the mailbox is where most people get stuck, so it gets the blockers; any other step gets
  // an offer of help.
  if (day === "day7" && step === "connect_mailbox") {
    return {
      kind: "note",
      hero: copy.hero,
      preheader: "The usual blockers, and how to get past them.",
      headline: "Stuck connecting your mailbox?",
      blocks: [
        p("That's where most people get stuck. The usual reasons:"),
        p("Gmail has no App passwords page: 2-Step Verification is off, or a Google Workspace admin turned app passwords off."),
        p("Outlook asks for an admin: your IT admin approves Meerko once."),
        button("What to check, and the steps for your admin", MAILBOX_HELP_URL),
      ],
      help: "Still stuck? Reply to this email and I'll help you get connected. This is the last reminder.",
      reason: REASON,
      unsubscribe: true,
    };
  }
  return {
    kind: "note",
    hero: copy.hero,
    preheader: copy.preheader,
    headline,
    blocks: copy.blocks,
    help: day === "day7" ? "Stuck on this step? Reply to this email and I'll help. This is the last reminder." : "Questions? Reply to this email: I read every one.",
    reason: REASON,
    unsubscribe: true,
  };
}

function subjectOf(step: NextStep, day: Day): string {
  if (day === "day7") return step === "connect_mailbox" ? "Stuck connecting your mailbox?" : `Stuck? ${STEP_COPY[step].subject}`;
  return day === "day3" ? STEP_COPY[step].again : STEP_COPY[step].subject;
}

/** Subject, preheader, HTML and text, each branching on the user's step at send. */
export function onboardingEmail(day: Day, known: readonly Milestone[] = []) {
  const rendered = (step: NextStep) => ({ ...layout(stepLayout(step, day)), subject: subjectOf(step, day), preheader: stepLayout(step, day).preheader });
  return {
    subject: liquidByStep((s) => rendered(s).subject, known),
    preheader: liquidByStep((s) => rendered(s).preheader, known),
    html: liquidByStep((s) => rendered(s).html, known),
    text: liquidByStep((s) => rendered(s).text, known),
  };
}

export const onboardingDay1: LifecycleEmail = {
  key: "onboarding-day-1-next-step",
  name: "Day 1: your next step",
  targets: at("email_1"),
  trigger: {
    event: "sign_up",
    after: "1 day",
    skipIf: "a sequence started (the workflow's exit), or the first-prompts email goes to them instead: they first connected an AI since tool calls are recorded and have called no MCP tool. They still get day 3",
    unlessAll: FIRST_PROMPTS_DUE,
  },
  sender: "iker",
  category: "marketing",
  known: [],
  ...onboardingEmail("day1"),
};

export const onboardingDay3Mailbox: LifecycleEmail = {
  key: "onboarding-day-3-mailbox-connected",
  name: "Day 3: your next step (mailbox connected)",
  targets: at("email_2a"),
  trigger: { event: "sign_up", after: "3 days", skipIf: "a sequence started; this branch is for people whose mailbox_connected_at is set" },
  sender: "iker",
  category: "marketing",
  known: ["mailbox_connected"],
  ...onboardingEmail("day3", ["mailbox_connected"]),
};

export const onboardingDay3: LifecycleEmail = {
  key: "onboarding-day-3-next-step",
  name: "Day 3: your next step (no mailbox)",
  targets: at("email_2b"),
  trigger: { event: "sign_up", after: "3 days", skipIf: "a sequence started; this branch is for people whose mailbox_connected_at is not set" },
  sender: "iker",
  category: "marketing",
  known: [],
  ...onboardingEmail("day3"),
};

export const onboardingDay7: LifecycleEmail = {
  key: "onboarding-day-7-last-nudge",
  name: "Day 7: stuck? (last reminder)",
  targets: at("email_3"),
  trigger: { event: "sign_up", after: "7 days", skipIf: "a sequence started, or a mailbox was connected by day 3 (that branch ends at day 3) or by day 7" },
  sender: "iker",
  category: "marketing",
  known: [],
  ...onboardingEmail("day7"),
};
