import { describe, expect, it } from "vitest";
import { ONBOARDING_STEPS, type MeerkoClient, type Onboarding } from "@meerko/sdk";
import { getOnboarding as coreGetOnboarding, ONBOARDING_STEPS as CORE_STEPS } from "@meerko/core";
import { CREDITS_LOW_NOTE, firstRunFields, NEXT_STEP_GUIDE, withFirstRun } from "@meerko/mcp/onboarding";
import { Onboarding as OnboardingSchema } from "./v1/schemas.ts";

const at = (next: Onboarding["next_step"], credits_low = false): Onboarding => ({
  steps: ONBOARDING_STEPS.map((id) => ({ id, done: false })),
  next_step: next,
  done_count: 0,
  credits_low,
  milestones: { icp_set: false, ai_client_connected: false, leads_found: false, emails_found: false, mailbox_connected: false, sequence_started: false },
});
const client = (o: Onboarding | Error) => ({ getOnboarding: async () => (o instanceof Error ? Promise.reject(o) : o) }) as unknown as MeerkoClient;

describe("onboarding steps", () => {
  it("are the same list in core, the SDK and the /v1 schema", () => {
    expect([...ONBOARDING_STEPS]).toEqual([...CORE_STEPS]);
    expect(OnboardingSchema.shape.next_step.unwrap().options).toEqual([...CORE_STEPS]);
    expect(typeof coreGetOnboarding).toBe("function");
  });
});

describe("first-run guidance", () => {
  it("names the next step with its guide, and nothing once onboarding is done", () => {
    expect(firstRunFields(at("connect_mailbox"))).toEqual({ next_step: { step: "connect_mailbox", guide: NEXT_STEP_GUIDE.connect_mailbox } });
    expect(firstRunFields(at(null))).toEqual({});
  });

  it("adds the credits note when credits run low, even after onboarding", () => {
    expect(firstRunFields(at(null, true))).toEqual({ credits_note: CREDITS_LOW_NOTE });
  });

  it("puts the link to buy credits in the note on Meerko Cloud", () => {
    const url = "https://app.example/app/workspace#billing";
    const note = firstRunFields({ ...at(null, true), buy_url: url }).credits_note!;
    expect(note).toContain(url);
    expect(note).not.toContain("dashboard");
    expect(note).toMatch(/^The workspace's credits are running low\./);
  });

  it("has guidance for every step, naming tools and no web addresses", () => {
    for (const s of ONBOARDING_STEPS) {
      expect(NEXT_STEP_GUIDE[s].length).toBeGreaterThan(0);
      expect(NEXT_STEP_GUIDE[s]).not.toMatch(/https?:|meerko\.ai|\/app\//);
    }
  });

  it("adds the fields to object results only, and keeps the result when the read fails", async () => {
    expect(await withFirstRun(client(at("find_emails")), { tables: [] })).toMatchObject({ tables: [], next_step: { step: "find_emails" } });
    expect(await withFirstRun(client(at("find_emails")), [1, 2])).toEqual([1, 2]);
    expect(await withFirstRun(client(new Error("403")), { tables: [] })).toEqual({ tables: [] });
  });
});
