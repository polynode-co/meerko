import { describe, expect, it } from "vitest";
import { findLeadsPrompt, icpFromPersonas, websiteHost } from "./onboarding-flow";

describe("icpFromPersonas", () => {
  it("turns the picks into buyer titles and keywords", () => {
    const icp = icpFromPersonas(["founders", "agencies"], null)!;
    expect(icp.titles).toEqual(["Founder", "Co-founder", "CEO"]);
    expect(icp.keywords).toEqual(["agency"]);
    expect(icp.summary).toBe("Sells to founders and CEOs and agency owners");
  });

  it("adds to an ICP the workspace already has, without taking anything away", () => {
    const icp = icpFromPersonas(["founders"], { summary: "Shops", titles: ["ceo", "Owner"], countries: ["ES"] })!;
    expect(icp).toEqual({ summary: "Shops", titles: ["ceo", "Owner", "Founder", "Co-founder"], keywords: undefined, countries: ["ES"] });
  });

  it("sets nothing for 'Someone else' alone, or no picks", () => {
    expect(icpFromPersonas(["other"], null)).toBeNull();
    expect(icpFromPersonas([], null)).toBeNull();
  });
});

describe("findLeadsPrompt", () => {
  it("is written from the answers", () => {
    expect(findLeadsPrompt(["founders", "product"], "https://www.acme-analytics.com/")).toBe(
      "Use Meerko to find 20 founders and CEOs and product and engineering leaders who'd buy from us, with their work emails. My website is acme-analytics.com.",
    );
    expect(findLeadsPrompt([], "")).toBe("Use Meerko to find 20 decision-makers who'd buy from me, with their work emails.");
  });

  it("ignores a website that isn't one", () => {
    expect(websiteHost("not a site")).toBe("");
    expect(websiteHost("Acme.com")).toBe("acme.com");
  });
});
