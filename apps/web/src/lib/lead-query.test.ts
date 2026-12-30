import { expect, it } from "vitest";
import { buildLeadQuery, defaultTableName, leadForm } from "./lead-query";

it("searches for each entry of the Find leads form as it is, comma or not", () => {
  const net = "Technology, Information and Internet";
  const form = new FormData();
  for (const [k, v] of [["titles", "CTO"], ["titles", "Founder, CEO"], ["excludeTitles", "Intern"], ["location", "es"], ["location", "Spain"], ["industry", net], ["minHeadcount", "10"], ["maxHeadcount", ""]] as const)
    form.append(k, v);
  const search = leadForm(form);
  expect(buildLeadQuery("people", search)).toEqual({
    query: {
      currentJobTitle: { include: ["CTO", "Founder, CEO"], exclude: ["Intern"] },
      location: { include: ["ES", "Spain"] },
      "currentCompany.industry": { include: [net] },
      "currentCompany.headcount": { ">=": 10 },
    },
  });
  expect(defaultTableName("people", search)).toBe("CTO, Founder, CEO · ES, Spain");
  expect(buildLeadQuery("people", leadForm(new FormData()))).toEqual({ error: "Add at least one filter" });
});
