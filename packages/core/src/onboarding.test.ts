import { describe, expect, it } from "vitest";
import { nextOnboardingStep, ONBOARDING_STEPS, STEP_DONE_WHEN, STEP_MILESTONE, type OnboardingMilestone } from "./onboarding.ts";

const MILESTONES: OnboardingMilestone[] = ["ai_client_connected", "leads_found", "emails_found", "mailbox_connected", "sequence_started"];

describe("nextOnboardingStep", () => {
  it("asks for the steps in order", () => {
    expect(nextOnboardingStep({})).toBe("connect_ai");
    expect(nextOnboardingStep({ ai_client_connected: true })).toBe("find_leads");
    expect(nextOnboardingStep({ ai_client_connected: true, leads_found: true })).toBe("find_emails");
    expect(nextOnboardingStep({ ai_client_connected: true, leads_found: true, emails_found: true })).toBe("connect_mailbox");
    expect(nextOnboardingStep({ ai_client_connected: true, leads_found: true, emails_found: true, mailbox_connected: true })).toBe("start_sequence");
    expect(nextOnboardingStep(Object.fromEntries(MILESTONES.map((m) => [m, true])))).toBeNull();
  });

  it("doesn't ask a dashboard user who found leads to connect an AI first", () => {
    expect(nextOnboardingStep({ leads_found: true })).toBe("find_emails");
  });

  it("asks for the mailbox even after leads and emails, whatever else is done", () => {
    expect(nextOnboardingStep({ emails_found: true })).toBe("connect_mailbox");
    expect(nextOnboardingStep({ sequence_started: true })).toBe("connect_mailbox");
  });

  it("never asks for a step whose own milestone is done", () => {
    for (let mask = 0; mask < 1 << MILESTONES.length; mask++) {
      const state = Object.fromEntries(MILESTONES.map((m, i) => [m, (mask & (1 << i)) !== 0]));
      const next = nextOnboardingStep(state);
      if (next) expect(state[STEP_MILESTONE[next]]).toBe(false);
    }
  });

  it("each step's own milestone finishes it", () => {
    for (const s of ONBOARDING_STEPS) expect(STEP_DONE_WHEN[s]).toContain(STEP_MILESTONE[s]);
  });
});
