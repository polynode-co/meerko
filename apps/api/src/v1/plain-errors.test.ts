import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { plainError } from "./plain-errors.ts";
import { createRoutineInput, createSequenceInput, enrollInput, icpInput, sendingModeInput, testEmailInput, updateSequenceInput } from "./schemas.ts";

const said = (schema: z.ZodType, input: unknown) => {
  const res = schema.safeParse(input);
  if (res.success) throw new Error("expected a refusal");
  return plainError(res.error);
};

describe("plainError", () => {
  it("says what to do, in a sentence, for what people type", () => {
    const routine = { name: "Morning", brief: "Find leads", when: "schedule", cadence: { days: [], time: "09:00", timezone: "UTC" } };
    expect(said(createRoutineInput, routine)).toBe("Pick at least one day.");
    expect(said(icpInput, { summary: "x".repeat(501) })).toBe("The ideal customer line is too long: use up to 500 characters.");
    expect(said(testEmailInput, { to: "name@example" })).toBe("Enter a full email address, like name@company.com.");
    expect(said(createRoutineInput, { ...routine, name: " ", cadence: undefined })).toBe("The name can't be empty.");
    expect(said(icpInput, { countries: ["Spain", "Spian", "Atlantis"] })).toBe(
      'Countries: Meerko doesn\'t know "Spian" (did you mean Spain?) or "Atlantis". Use a country\'s name or its code, like Spain or ES.',
    );
  });

  it("keeps the field's name for whoever calls the API, and a schema's own message", () => {
    expect(said(updateSequenceInput, { window_start_hour: 40 })).toBe("window_start_hour can be at most 23.");
    expect(said(enrollInput, { limit: 0 })).toBe("limit must be at least 1.");
    expect(said(createSequenceInput, { name: "A", steps: [{ body: "Hi" }], mailbox_ids: ["m"] })).toBe("table_id is missing.");
    expect(said(sendingModeInput, {})).toBe("Set sequence_emails, reply_drafts or both.");
  });

  it("never shows the validator's own words", () => {
    for (const [schema, input] of [[createRoutineInput, {}], [createSequenceInput, { steps: 4 }], [icpInput, { headcount: { min: 1.5 } }], [icpInput, null]] as [z.ZodType, unknown][])
      expect(said(schema, input)).not.toMatch(/✖|→|expected|Invalid input|Too (small|big)/);
  });
});
