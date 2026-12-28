import type { EnrichField, EnrichLookup } from "@meerko/core";

/** What one provider did for one field in an enrichment call, as the properties of `enrichment_provider_used`. */
export interface ProviderUse {
  provider: string;
  field: EnrichField;
  /** Lookups the provider ran. Rows without the input it needs are in `skipped` instead, and have no latency. */
  lookups: number;
  found: number;
  not_found: number;
  failed: number;
  skipped: number;
  /** Each lookup's duration, so percentiles over many calls are exact. At most one per row (50 a call). */
  lookup_ms: number[];
}

/**
 * Sums an enrichment call's lookups into event properties: per field for `rows_enriched`, and per provider and field.
 * Counts and durations only, never a row's data or a provider's error text.
 */
export function enrichmentSummary(lookups: EnrichLookup[]) {
  const of = (field: EnrichField) => {
    const mine = lookups.filter((l) => l.field === field);
    const n = (outcome: EnrichLookup["outcome"]) => mine.filter((l) => l.outcome === outcome).length;
    return { found: n("found"), notFound: n("not_found"), failed: n("error"), skipped: n("skipped"), credits: mine.reduce((sum, l) => sum + l.creditsSpent, 0) };
  };
  const email = of("email");
  const phone = of("phone");

  const uses = new Map<string, ProviderUse>();
  for (const { field, attempts } of lookups) {
    for (const a of attempts) {
      const key = `${a.provider}:${field}`;
      const use = uses.get(key) ?? { provider: a.provider, field, lookups: 0, found: 0, not_found: 0, failed: 0, skipped: 0, lookup_ms: [] };
      uses.set(key, use);
      if (a.outcome === "skipped") {
        use.skipped += 1;
        continue;
      }
      use.lookups += 1;
      use.lookup_ms.push(a.durationMs);
      use[a.outcome === "error" ? "failed" : a.outcome] += 1;
    }
  }

  return {
    totals: {
      emails_found: email.found,
      emails_not_found: email.notFound,
      emails_failed: email.failed,
      emails_skipped: email.skipped,
      email_credits_spent: email.credits,
      phones_found: phone.found,
      phones_not_found: phone.notFound,
      phones_failed: phone.failed,
      phones_skipped: phone.skipped,
      phone_credits_spent: phone.credits,
    },
    providers: [...uses.values()],
  };
}
