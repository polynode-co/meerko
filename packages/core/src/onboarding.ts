import { sql, type Db } from "@meerko/db";
import { CREDITS_LOW_AT, getBalance } from "./credits.ts";

/**
 * A new workspace's way to its first sequence, in five steps: connect an AI client, find leads, find their emails,
 * connect a mailbox, start a sequence. The dashboard's getting-started checklist, the MCP server's first-run
 * guidance, the CLI's `meerko onboarding` and the lifecycle emails (apps/api/src/lifecycle) all read these, so they
 * name the same steps in the same order and agree on which one is next.
 *
 * People don't take them in order: someone who signs up from ChatGPT finds leads before they ever see a mailbox page,
 * and someone in the dashboard may never connect an AI. So each step is ticked from its own milestone, and the step
 * to ask for is the first one not done by {@link STEP_DONE_WHEN}: a later milestone counts for the steps before it,
 * except the mailbox, which nothing else stands in for.
 */

/**
 * Something a workspace did that onboarding cares about, read from real state (never from a click). `icp_set` isn't
 * one of the five steps: the full-page onboarding after sign-up (apps/web/src/app/onboarding) asks who they sell to,
 * and ticks that page from it.
 */
export type OnboardingMilestone = "icp_set" | "ai_client_connected" | "leads_found" | "emails_found" | "mailbox_connected" | "sequence_started";

export const ONBOARDING_MILESTONES = ["icp_set", "ai_client_connected", "leads_found", "emails_found", "mailbox_connected", "sequence_started"] as const satisfies readonly OnboardingMilestone[];

export const ONBOARDING_STEPS = ["connect_ai", "find_leads", "find_emails", "connect_mailbox", "start_sequence"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** Each step's own milestone: what ticks it. */
export const STEP_MILESTONE: Record<OnboardingStep, OnboardingMilestone> = {
  connect_ai: "ai_client_connected",
  find_leads: "leads_found",
  find_emails: "emails_found",
  connect_mailbox: "mailbox_connected",
  start_sequence: "sequence_started",
};

/**
 * When a step stops being asked for: once any of these is done. The same rule as the onboarding emails
 * (apps/api/src/lifecycle/sequence.ts `STEPS`). Someone who found leads in the dashboard has no AI to connect first.
 */
export const STEP_DONE_WHEN: Record<OnboardingStep, readonly OnboardingMilestone[]> = {
  connect_ai: ["ai_client_connected", "leads_found", "emails_found", "sequence_started"],
  find_leads: ["leads_found", "emails_found", "sequence_started"],
  find_emails: ["emails_found", "sequence_started"],
  connect_mailbox: ["mailbox_connected"],
  start_sequence: ["sequence_started"],
};

export type MilestoneState = Record<OnboardingMilestone, boolean>;

/** The step to ask for: the first one not done by {@link STEP_DONE_WHEN}, or null when there's nothing left. */
export function nextOnboardingStep(state: Partial<MilestoneState>): OnboardingStep | null {
  return ONBOARDING_STEPS.find((s) => !STEP_DONE_WHEN[s].some((m) => state[m] === true)) ?? null;
}

export interface Onboarding {
  /** Every step in order, `done` when its own milestone is. */
  steps: { id: OnboardingStep; done: boolean }[];
  /** The step to ask for now; null once a sequence has started and a mailbox is connected. */
  next_step: OnboardingStep | null;
  /** How many steps are ticked. */
  done_count: number;
  /** Every milestone, including `icp_set`, which no step stands on. */
  milestones: MilestoneState;
  /** Whether the balance is at or under the "credits low" line; false when credits are off. */
  credits_low: boolean;
}

/**
 * Where a workspace is, read from its data in one query:
 * - ICP set: the workspace says who it sells to (core/icp.ts).
 * - AI connected: an app signed in with OAuth (Claude, ChatGPT, the CLI…), or an API key that has been used.
 * - Leads found: any lead ever saved in a table (its stored row_count only grows).
 * - Emails found: any lead with an email.
 * - Mailbox connected: any mailbox, working or not (a broken one is the Overview's "Reconnect", not onboarding).
 * - Sequence started: any sequence that has been started (active or paused since).
 */
export async function getOnboarding(db: Db, workspaceId: string, opts: { credits?: boolean } = {}): Promise<Onboarding> {
  const [row] = await db.execute<Record<OnboardingMilestone, boolean>>(sql`
    select
      exists (select 1 from workspaces where id = ${workspaceId} and icp is not null) as icp_set,
      (exists (select 1 from oauth_grants where workspace_id = ${workspaceId})
        or exists (select 1 from api_keys where workspace_id = ${workspaceId} and last_used_at is not null)) as ai_client_connected,
      exists (select 1 from data_tables where workspace_id = ${workspaceId} and row_count > 0) as leads_found,
      exists (
        select 1 from table_rows r join data_tables t on t.id = r.table_id
        where t.workspace_id = ${workspaceId} and coalesce(r.data->>'email', '') <> ''
      ) as emails_found,
      exists (select 1 from mailboxes where workspace_id = ${workspaceId}) as mailbox_connected,
      exists (select 1 from sequences where workspace_id = ${workspaceId} and status <> 'draft') as sequence_started
  `);
  const state = Object.fromEntries(ONBOARDING_MILESTONES.map((m) => [m, row?.[m] === true])) as MilestoneState;
  const steps = ONBOARDING_STEPS.map((id) => ({ id, done: state[STEP_MILESTONE[id]] }));
  const credits_low = opts.credits ? (await getBalance(db, workspaceId)) <= CREDITS_LOW_AT : false;
  return { steps, next_step: nextOnboardingStep(state), done_count: steps.filter((s) => s.done).length, credits_low, milestones: state };
}
