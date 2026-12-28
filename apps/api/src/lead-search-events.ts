import { HTTPException } from "hono/http-exception";
import { IcypeasError, InsufficientCreditsError, NotFoundError } from "@meerko/core";

/** Why a lead count or search ended in an error, as the `reason` of a `leads_search_failed` event. */
export type LeadSearchFailureReason =
  /** The body or the filters were rejected (ours or the provider's validation): the caller can fix and retry. */
  | "invalid_query"
  /** The workspace has no credits for even one result. */
  | "insufficient_credits"
  /** `table_id` names no table in this workspace. */
  | "table_not_found"
  /** No Icypeas key on the server or the workspace. */
  | "no_provider_key"
  /** The server's Icypeas account ran out of funds: ours to fix, not the user's. */
  | "provider_out_of_credits"
  /** Icypeas failed or timed out. */
  | "provider_error"
  | "internal_error";

const invalidUuid = (err: unknown) => (err as { code?: string }).code === "22P02" || (err as { cause?: { code?: string } }).cause?.code === "22P02";

/**
 * The reason and HTTP status a failed count or search is recorded with. Mirrors how `app.onError` answers each error,
 * and carries no message: an error's text can quote the query.
 */
export function leadSearchFailure(err: unknown): { reason: LeadSearchFailureReason; status: number } {
  if (err instanceof InsufficientCreditsError) return { reason: "insufficient_credits", status: 402 };
  if (err instanceof NotFoundError || invalidUuid(err)) return { reason: "table_not_found", status: 404 };
  if (err instanceof IcypeasError) {
    if (err.code === "insufficient_funds") return { reason: "provider_out_of_credits", status: 402 };
    return err.validation ? { reason: "invalid_query", status: 400 } : { reason: "provider_error", status: 502 };
  }
  if (err instanceof HTTPException) {
    if (err.status === 400) return { reason: "invalid_query", status: 400 };
    if (err.status === 503) return { reason: "no_provider_key", status: 503 };
    return { reason: "internal_error", status: err.status };
  }
  return { reason: "internal_error", status: 500 };
}

/** The provider behind every lead count and search today. */
export const LEAD_SEARCH_PROVIDER = "icypeas";

const FILTER_KINDS: Record<string, string> = {
  currentjobtitle: "title",
  pastjobtitle: "title",
  location: "location",
  "currentcompany.location": "location",
  industry: "industry",
  "currentcompany.industry": "industry",
  headcount: "company_size",
  "currentcompany.headcount": "company_size",
  headcountgrowth: "company_growth",
  "currentcompany.headcountgrowth": "company_growth",
  revenue: "company_revenue",
  "currentcompany.revenue": "company_revenue",
  type: "company_type",
  name: "company",
  domain: "company",
  currentcompanyname: "company",
  currentcompanywebsite: "company",
  currentcompanyurn: "company",
  keyword: "keyword",
  "currentcompany.keyword": "keyword",
  firstname: "person_name",
  lastname: "person_name",
  skills: "background",
  languages: "background",
  school: "background",
  totalyearsofexperience: "background",
};

/** What a search filters on, as sorted categories: never the filter values, and `other` for a name we don't know. */
export function filterKinds(query: Record<string, unknown>): string[] {
  return [...new Set(Object.keys(query).map((k) => (Object.hasOwn(FILTER_KINDS, k.toLowerCase()) ? FILTER_KINDS[k.toLowerCase()]! : "other")))].sort();
}

/** The filter names a search used, for `filters`. Names come from the caller, so one we don't know is only `other`. */
export function filterNames(query: Record<string, unknown>): string[] {
  return [...new Set(Object.keys(query).map((k) => (Object.hasOwn(FILTER_KINDS, k.toLowerCase()) ? k : "other")))];
}
