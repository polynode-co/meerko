import { describe, expect, it } from "vitest";
import type { EnrichLookup } from "@meerko/core";
import { enrichmentSummary } from "./enrichment-events.ts";
import { filterKinds, filterNames } from "./lead-search-events.ts";

const attempt = (provider: string, outcome: EnrichLookup["outcome"], durationMs: number, error?: string) => ({ provider, outcome, durationMs, providerCost: 0, ...(error ? { error } : {}) });

describe("enrichmentSummary", () => {
  const { totals, providers } = enrichmentSummary([
    { field: "email", outcome: "found", creditsSpent: 5, attempts: [attempt("icypeas", "found", 900)] },
    { field: "email", outcome: "found", creditsSpent: 5, attempts: [attempt("icypeas", "not_found", 1200), attempt("generect", "found", 4000)] },
    { field: "email", outcome: "not_found", creditsSpent: 0, attempts: [attempt("icypeas", "error", 90_000, "ana@acme.example timed out"), attempt("generect", "not_found", 5000)] },
    { field: "email", outcome: "skipped", creditsSpent: 0, attempts: [attempt("icypeas", "skipped", 0)] },
    { field: "phone", outcome: "error", creditsSpent: 0, attempts: [attempt("icypeas", "error", 300)] },
  ]);

  it("counts each row once per field", () => {
    expect(totals).toEqual({
      emails_found: 2, emails_not_found: 1, emails_failed: 0, emails_skipped: 1, email_credits_spent: 10,
      phones_found: 0, phones_not_found: 0, phones_failed: 1, phones_skipped: 0, phone_credits_spent: 0,
    });
  });

  it("counts every provider asked, with its own latency, and leaves skipped rows out of both", () => {
    expect(providers).toEqual([
      { provider: "icypeas", field: "email", lookups: 3, found: 1, not_found: 1, failed: 1, skipped: 1, lookup_ms: [900, 1200, 90_000] },
      { provider: "generect", field: "email", lookups: 2, found: 1, not_found: 1, failed: 0, skipped: 0, lookup_ms: [4000, 5000] },
      { provider: "icypeas", field: "phone", lookups: 1, found: 0, not_found: 0, failed: 1, skipped: 0, lookup_ms: [300] },
    ]);
  });

  it("drops a provider's error text, which can quote the row", () => {
    expect(JSON.stringify({ totals, providers })).not.toContain("acme");
  });
});

describe("filterKinds", () => {
  it("turns filter names into categories, once each, and hides names it doesn't know", () => {
    expect(filterKinds({ currentJobTitle: {}, pastJobTitle: {}, "currentCompany.headcount": {}, "currentCompany.industry": {}, location: {}, "ana@acme.example": {} })).toEqual([
      "company_size", "industry", "location", "other", "title",
    ]);
    expect(filterKinds({ industry: {}, headcount: {}, keyword: {} })).toEqual(["company_size", "industry", "keyword"]);
  });
});

describe("filterNames", () => {
  it("keeps the names it knows and hides the rest, which are the caller's own text", () => {
    expect(filterNames({ currentJobTitle: {}, "currentCompany.headcount": {}, "ana@acme.example": {}, constructor: {} })).toEqual(["currentJobTitle", "currentCompany.headcount", "other"]);
    expect(filterKinds({ constructor: {} })).toEqual(["other"]);
  });
});
