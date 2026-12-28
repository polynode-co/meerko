import { describe, expect, it } from "vitest";
import { attemptLimiter, websiteLimitMessage } from "./attempt-limiter.ts";

const MIN = 60_000;

describe("attemptLimiter", () => {
  it("allows max calls per key in any window", () => {
    const limiter = attemptLimiter(2, 60 * MIN);
    expect([limiter.allow("a", 0), limiter.allow("a", 1), limiter.allow("a", 2), limiter.allow("b", 2)]).toEqual([true, true, false, true]);
    expect(limiter.allow("a", 60 * MIN)).toBe(true);
    expect(limiter.allow("a", 60 * MIN)).toBe(false);
  });

  it("says when calls come back, and how many together", () => {
    const limiter = attemptLimiter(5, 60 * MIN);
    limiter.allow("a", 0);
    expect(limiter.next("a", 0)).toEqual({ minutes: 0, calls: 4 });
    limiter.allow("a", 1000);
    for (let i = 0; i < 3; i++) limiter.allow("a", 30 * MIN);
    // The first two were made a second apart: at 60 minutes and a second both are back.
    expect(limiter.next("a", 30 * MIN + 500)).toEqual({ minutes: 30, calls: 1 });
    expect(limiter.next("a", 30 * MIN + 1000)).toEqual({ minutes: 30, calls: 2 });
    const { minutes, calls } = limiter.next("a", 40 * MIN);
    const later = (40 + minutes) * MIN;
    for (let i = 0; i < calls; i++) expect(limiter.allow("a", later)).toBe(true);
  });

  it("tells the agent how many websites it can read and when", () => {
    expect(websiteLimitMessage(120, { minutes: 59, calls: 80 })).toMatch(/120 website reads for the hour, so 0 are left now\. It can read 80 more websites in 59 minutes/);
    expect(websiteLimitMessage(120, { minutes: 1, calls: 1 })).toMatch(/1 more website in 1 minute;/);
  });
});
