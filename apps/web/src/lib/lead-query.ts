// The dashboard's "Find leads" form, turned into the Icypeas filters that /v1/search takes (the same query an agent
// passes to find_leads). Only the common filters are fields here; agents can use the rest.
import type { LeadKind, LeadQuery } from "@meerko/sdk";
import { sentEntries } from "./entries";

const num = (v: unknown) => {
  const s = String(v ?? "").trim();
  if (!s) return undefined;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : undefined;
};

/** Field names per kind: people filter on their current company with a `currentCompany.` prefix. */
const FIELDS: Record<LeadKind, { titles?: string; industry: string; location: string; headcount: string; keyword: string; name?: string }> = {
  people: { titles: "currentJobTitle", industry: "currentCompany.industry", location: "location", headcount: "currentCompany.headcount", keyword: "keyword" },
  companies: { industry: "industry", location: "location", headcount: "headcount", keyword: "keyword", name: "name" },
};

const LISTS = ["titles", "excludeTitles", "location", "industry", "keywords", "names"] as const;

export type LeadForm = Partial<Record<(typeof LISTS)[number], string[]>> & { minHeadcount?: unknown; maxHeadcount?: unknown };

/** The filters as the form sent them. Each list comes as one value per entry, so a comma can be part of a name. */
export const leadForm = (form: FormData): LeadForm => ({
  ...Object.fromEntries(LISTS.map((k) => [k, sentEntries(form, k)])),
  minHeadcount: form.get("minHeadcount"),
  maxHeadcount: form.get("maxHeadcount"),
});

/** The filters for a search, or an error to show when there isn't one to run. */
export function buildLeadQuery(kind: LeadKind, form: LeadForm): { query: LeadQuery } | { error: string } {
  const f = FIELDS[kind];
  const query: LeadQuery = {};
  const include = (field: string | undefined, values: string[] = [], exclude: string[] = []) => {
    if (!field || (values.length === 0 && exclude.length === 0)) return;
    query[field] = { ...(values.length ? { include: values } : {}), ...(exclude.length ? { exclude } : {}) };
  };
  if (kind === "people") include(f.titles, form.titles, form.excludeTitles);
  if (kind === "companies") include(f.name, form.names);
  // Country codes are what Icypeas matches on; "es" and "ES" mean the same.
  include(f.location, form.location?.map((l) => (/^[a-z]{2}$/i.test(l) ? l.toUpperCase() : l)));
  include(f.industry, form.industry);
  include(f.keyword, form.keywords);

  const min = num(form.minHeadcount);
  const max = num(form.maxHeadcount);
  if (min !== undefined && max !== undefined && min > max) return { error: "The minimum headcount is above the maximum" };
  if (min !== undefined || max !== undefined) query[f.headcount] = { ...(min !== undefined ? { ">=": min } : {}), ...(max !== undefined ? { "<=": max } : {}) };

  if (Object.keys(query).length === 0) return { error: "Add at least one filter" };
  return { query };
}

/**
 * A name for the new table when the person left it empty, from what they searched for: "CTO, VP Engineering · ES".
 * Falls back to the kind and today's date, so "Find and add" never stops on a missing name.
 */
export function defaultTableName(kind: LeadKind, form: LeadForm, today = new Date()) {
  const short = (items: string[] = [], n = 2) => items.slice(0, n).join(", ") + (items.length > n ? "…" : "");
  const what = kind === "people" ? short(form.titles) || short(form.keywords) || short(form.industry, 1) : short(form.names) || short(form.industry, 1) || short(form.keywords);
  // "es" reads as ES, but "Spain" stays Spain.
  const where = short(form.location?.map((l) => (/^[a-z]{2}$/i.test(l) ? l.toUpperCase() : l)), 3);
  const name = [what, where].filter(Boolean).join(" · ");
  if (name) return name.slice(0, 80);
  return `${kind === "people" ? "People" : "Companies"} · ${today.toISOString().slice(0, 10)}`;
}
