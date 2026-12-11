import { describe, expect, it } from "vitest";
import { afterSignUp } from "./onboarding-routing";

describe("afterSignUp", () => {
  it("sends web sign-ups to the onboarding, keeping where they were heading", () => {
    expect(afterSignUp(null)).toBe("/onboarding");
    expect(afterSignUp("/app")).toBe("/onboarding");
    expect(afterSignUp("/app/welcome?site=acme.com")).toBe("/onboarding?next=%2Fapp%2Fwelcome%3Fsite%3Dacme.com");
  });

  it("never holds up an AI client waiting on its consent page", () => {
    expect(afterSignUp("/oauth/consent?request=abc")).toBe("/oauth/consent?request=abc");
  });
});
