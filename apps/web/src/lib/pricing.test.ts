import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { alternatives } from "./content";
import { plan, planPrice, replacedTools, yearSaving } from "./pricing";

const web = join(__dirname, "../..");

describe("the plan card", () => {
  it("shows the monthly price, and the month's share of a year when switched to annual", () => {
    expect(planPrice("month")).toEqual({ amount: "$49", per: "/month" });
    expect(planPrice("year")).toEqual({ amount: "$41", per: "/month, $490 billed yearly" });
    expect(yearSaving).toBe(17);
  });

  it("starts free from the button and keeps a way straight to Pro", () => {
    expect(plan.href).toBe("/login");
    expect(plan.proHref).toBe("/login?next=%2Fapp%2Fworkspace%23billing");
  });
});

describe("the tools one plan replaces", () => {
  it.each(replacedTools.flatMap(({ tools }) => tools))("%s links to a page that exists, with a logo", (slug) => {
    expect(existsSync(join(web, "src/app/alternatives", slug, "page.tsx"))).toBe(true);
    const entry = alternatives.find((a) => a.slug === slug);
    expect(existsSync(join(web, "public", entry!.logo))).toBe(true);
  });
});
