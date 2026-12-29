import { describe, expect, it } from "vitest";
import { firstPrompts } from "@meerko/sdk/first-prompts";
import { agentOf, findLeadsPrompt, icpFromPersonas, onboardingPrompts, websiteHost } from "./onboarding-flow";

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

describe("first prompts", () => {
  it("use the website, else who they sell to, else ask for the website", () => {
    expect(firstPrompts({ website: "acme.com", icp: { titles: ["CEO"] } })[0]).toBe("Use Meerko to find 20 leads like my best customers. My website is acme.com.");
    expect(firstPrompts({ icp: { titles: ["CEO", "Founder", "COO"] } })[0]).toBe("Use Meerko to find 20 leads that fit who I sell to, such as CEO or Founder.");
    expect(firstPrompts({ icp: {} })[0]).toBe("Use Meerko to find 20 leads that fit who I sell to.");
    expect(firstPrompts()[0]).toBe("Use Meerko to find my first customers. My website is …");
  });

  it("are three different ones that name Meerko, whatever is known", () => {
    for (const known of [{}, { icp: {} }, { website: "acme.com" }]) {
      const prompts = firstPrompts(known);
      expect(new Set(prompts).size).toBe(3);
      for (const p of prompts) expect(p).toContain("Meerko");
    }
  });

  it("start with the onboarding's own find-leads prompt there", () => {
    const prompts = onboardingPrompts(["founders"], "acme.com");
    expect(prompts[0]).toBe(findLeadsPrompt(["founders"], "acme.com"));
    expect(prompts).toHaveLength(3);
  });
});

describe("agentOf", () => {
  it("reads the AI off the app's name", () => {
    expect(agentOf("Claude")).toBe("claude");
    expect(agentOf("Claude Code (meerko)")).toBe("claude_code");
    expect(agentOf("ChatGPT")).toBe("chatgpt");
    expect(agentOf("Acme Agent")).toBeNull();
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
