import { randomUUID } from "node:crypto";
import { and, desc, enrichmentClaims, enrichmentRuns, eq, inArray, sql, tableRows, type ColumnDef, type Db, type SQL } from "@meerko/db";
import { chargeCredits, CREDIT_PRICES, getBalance, type CreditPolicy } from "./credits.ts";
import type { EnrichField, EnrichmentProvider } from "./enrichment/types.ts";
import { runWaterfall, type WaterfallAttempt } from "./enrichment/waterfall.ts";
import { changingLeads } from "./sending/next-email.ts";
import { addColumn, getTable } from "./tables.ts";

/** Columns each field writes. Certainty is kept next to the email so users can filter on it. */
const OUTPUT_COLUMNS: Record<EnrichField, Omit<ColumnDef, "key">[]> = {
  email: [
    { name: "email", type: "email" },
    { name: "email_certainty", type: "text" },
  ],
  email_verification: [{ name: "email_verification", type: "text" }],
  phone: [
    { name: "phone", type: "text" },
    { name: "phone_type", type: "text" },
    { name: "phone_verification", type: "text" },
  ],
};

/**
 * What `phone_verification` says for a phone found. Icypeas finds numbers but has no endpoint that checks one, so
 * nothing may claim `verified` until a provider does.
 */
const PHONE_UNVERIFIED = "unverified";

/** Search certainties that already mean "verified", so re-verifying would only burn credits. */
const VERIFIED = new Set(["ultra_sure", "very_sure"]);

// A row needs a field when its output is still empty. Misses record `email_certainty` (or `phone_type`) `not_found`,
// so rows that already missed aren't retried (and re-billed for provider time) on every call.
const NEEDS: Record<EnrichField, SQL> = {
  email: sql`coalesce(${tableRows.data}->>'email', '') = '' and ${tableRows.data}->>'email_certainty' is null`,
  email_verification: sql`coalesce(${tableRows.data}->>'email', '') <> '' and ${tableRows.data}->>'email_verification' is null`,
  phone: sql`coalesce(${tableRows.data}->>'phone', '') = '' and ${tableRows.data}->>'phone_type' is null`,
};

export interface EnrichRowsInput {
  fields: EnrichField[];
  /** Exact-match filter on row data, like queryRows. */
  filter?: Record<string, unknown>;
  /** Only these rows (e.g. the ones that fit the ICP best). */
  rowIds?: string[];
  limit: number;
  /** Re-run fields on rows that already have a value. */
  overwrite?: boolean;
}

export interface EnrichRowsResult {
  processed: number;
  found: Record<EnrichField, number>;
  notFound: number;
  errors: number;
  firstError?: string;
  creditsSpent: number;
  /** Lookups not made because the row lacks what they need (no domain, no LinkedIn profile or email). Free. */
  missingInput: number;
  /** Results an `overwrite` left alone, at no charge, because they were found minutes ago (RETRY_MINUTES). One per field. */
  recentlyFound: number;
  /** Rows skipped because another call was enriching them at that moment. Nothing is charged for them here. */
  inProgress: number;
  /** Rows in the selection that still need a field, i.e. call again to continue. */
  remaining: number;
  stoppedReason?: "insufficient_credits";
  balance?: number;
}

/** One field looked up for one row, for analytics: no row data, only how it went. */
export interface EnrichLookup {
  field: EnrichField;
  /** `skipped`: no provider had the input it needs (e.g. no domain). `error`: nothing found, and a provider failed. */
  outcome: WaterfallAttempt["outcome"];
  attempts: WaterfallAttempt[];
  creditsSpent: number;
}

/** The rows a call is about: the ones picked, and with `needsOnly` just those still missing a field. */
function selectionOf(tableId: string, input: Pick<EnrichRowsInput, "fields" | "filter" | "rowIds">, needsOnly: boolean) {
  const conds: SQL[] = [eq(tableRows.tableId, tableId)];
  if (input.filter && Object.keys(input.filter).length > 0) conds.push(sql`${tableRows.data} @> ${JSON.stringify(input.filter)}::jsonb`);
  if (input.rowIds) conds.push(input.rowIds.length ? inArray(tableRows.id, input.rowIds) : sql`false`);
  if (needsOnly) conds.push(sql`(${sql.join(input.fields.map((f) => sql`(${NEEDS[f]})`), sql` or `)})`);
  return and(...conds);
}

/** What a call to enrichRows would cost, before making it. */
export interface EnrichCost {
  /** Whether credits are charged here at all (off on a self-hosted install). */
  enabled: boolean;
  /** Leads the call would look something up for, `limit` at most. */
  leads: number;
  /** Rows among those picked that it would pass over, free, because they lack what the lookup needs. */
  missingInput: number;
  /** Rows still waiting for a result, this call's included. */
  remaining: number;
  /** Credits for each result found, by field. 0 on the workspace's own key, or without credits. */
  prices: Partial<Record<EnrichField, number>>;
  /** The most the call can charge: everything found, and every email needing a check. Misses are free. */
  maxCredits: number;
  balance?: number;
  /** How many of `leads` the balance covers, if everything is found. */
  leadsCovered?: number;
}

/**
 * Prices a call to enrichRows with the same input: the rows it would take, at the prices it charges. Looks nothing up
 * and changes nothing. Keep it in step with `enrichRow`.
 */
export async function enrichCost(
  db: Db,
  workspaceId: string,
  tableId: string,
  providers: EnrichmentProvider[],
  input: EnrichRowsInput,
  policy: CreditPolicy,
): Promise<EnrichCost> {
  await getTable(db, workspaceId, tableId);
  const where = selectionOf(tableId, input, !input.overwrite);
  const [rows, [waiting], balance] = await Promise.all([
    db.select({ data: tableRows.data }).from(tableRows).where(where).orderBy(tableRows.seq).limit(input.limit),
    db.select({ n: sql<string>`count(*)` }).from(tableRows).where(where),
    policy.enabled ? getBalance(db, workspaceId) : undefined,
  ]);

  const paid = (p: EnrichmentProvider) => policy.enabled && !p.ownKey;
  const forField = (field: EnrichField) => providers.filter((p) => p.supports.includes(field));
  const prices = Object.fromEntries(input.fields.map((f) => [f, forField(f).some(paid) ? CREDIT_PRICES[f] : 0]));

  /** What one row can cost, field by field; null for a lookup that can't be made. */
  const lookups = (data: Record<string, unknown>) => {
    const able = (field: EnrichField, row = data) => forField(field).filter((p) => p.accepts?.(field, row) ?? true);
    const wanted = (field: EnrichField) => input.fields.includes(field) && (input.overwrite || needs(field, data));
    const price = (field: EnrichField, usable: EnrichmentProvider[]) => (usable.length === 0 ? null : { field, credits: usable.some(paid) ? CREDIT_PRICES[field] : 0 });
    const found: (ReturnType<typeof price>)[] = [];
    const emails = wanted("email") ? able("email") : [];
    if (wanted("email")) found.push(price("email", emails));
    if (emails.length && input.fields.includes("email_verification") && (input.overwrite || !data.email_verification)) {
      // The email found may still need its check.
      found.push(price("email_verification", forField("email_verification")));
    } else if (data.email && wanted("email_verification") && (input.overwrite || !VERIFIED.has(String(data.email_certainty)))) {
      found.push(price("email_verification", able("email_verification")));
    }
    if (wanted("phone")) found.push(price("phone", emails.length ? forField("phone") : able("phone")));
    return found;
  };

  const cost: EnrichCost = { enabled: policy.enabled, leads: 0, missingInput: 0, remaining: Number(waiting?.n ?? 0), prices, maxCredits: 0 };
  let covered = 0;
  for (const { data } of rows) {
    const all = lookups(data);
    const made = all.filter((l) => l !== null);
    if (made.length === 0) {
      if (all.length) cost.missingInput += 1;
      continue;
    }
    cost.leads += 1;
    // Out of credits, a run goes on only for a field one of the workspace's own keys can find.
    const first = made.find((l) => l.credits > 0 && !forField(l.field).some((p) => p.ownKey));
    if (cost.maxCredits + (first?.credits ?? 0) <= (balance ?? 0) || !first) covered += 1;
    cost.maxCredits += made.reduce((n, l) => n + l.credits, 0);
  }
  return balance === undefined ? cost : { ...cost, balance, leadsCovered: covered };
}

/**
 * Enriches rows one at a time through the provider waterfall, writing results back to the row.
 * Credits are charged only for successful results, in the same transaction as the row update.
 * Calls on the same table can overlap (a client that times out retries while the first call is still running): each row
 * is claimed while a call works on it, and the others skip it.
 */
export async function enrichRows(
  db: Db,
  workspaceId: string,
  tableId: string,
  providers: EnrichmentProvider[],
  input: EnrichRowsInput,
  policy: CreditPolicy,
  onLookup?: (lookup: EnrichLookup) => void,
): Promise<EnrichRowsResult> {
  await getTable(db, workspaceId, tableId);
  for (const field of input.fields) for (const col of OUTPUT_COLUMNS[field]) await addColumn(db, workspaceId, tableId, col);

  const selection = (needsOnly: boolean) => selectionOf(tableId, input, needsOnly);

  const rows = await db
    .select({ id: tableRows.id })
    .from(tableRows)
    .where(selection(!input.overwrite))
    .orderBy(tableRows.seq)
    .limit(input.limit);

  const result: EnrichRowsResult = {
    processed: 0,
    found: { email: 0, email_verification: 0, phone: 0 },
    notFound: 0,
    errors: 0,
    creditsSpent: 0,
    missingInput: 0,
    recentlyFound: 0,
    inProgress: 0,
    remaining: 0,
  };

  /**
   * Writes a field's outcome and charges for it, unless something else filled the field while the provider was working
   * (the user's edit, or a call whose claim lapsed): then the row keeps what it has and nothing is charged.
   */
  const settle = (rowId: string, field: EnrichField, data: Record<string, unknown>, o: Outcome) =>
    db.transaction((tx) =>
      changingLeads(tx, tableId, [rowId], async () => {
        const [current] = await tx.select({ data: tableRows.data }).from(tableRows).where(eq(tableRows.id, rowId)).for("update");
        if (!current) return false;
        if (!input.overwrite && !needs(field, current.data)) {
          // The provider was still paid, so the run is logged for margin tracking.
          await logRun(tx, rowId, field, { ...o, outcome: "discarded", cost: 0 });
          Object.assign(data, current.data);
          return false;
        }
        await tx
          .update(tableRows)
          .set({ data: sql`${tableRows.data} || ${JSON.stringify(o.patch)}::jsonb` })
          .where(eq(tableRows.id, rowId));
        await logRun(tx, rowId, field, o);
        await chargeCredits(tx, workspaceId, o.cost, `enrich:${field}`, rowId);
        Object.assign(data, o.patch);
        return true;
      }),
    );

  /** One claimed row, field by field. Returns false when the credits ran out. */
  const enrichRow = async (rowId: string, data: Record<string, unknown>): Promise<boolean> => {
    for (const field of input.fields) {
      if (!input.overwrite && !needs(field, data)) continue;
      if (field === "email_verification" && !data.email) continue;

      // An email found with high certainty is already verified: copy the verdict, free.
      if (field === "email_verification" && !input.overwrite && VERIFIED.has(String(data.email_certainty))) {
        await settle(rowId, field, data, { patch: { email_verification: data.email_certainty }, outcome: "reused", provider: null, providerCost: 0, cost: 0 });
        continue;
      }

      if (input.overwrite && (await justFound(db, rowId, field, data))) {
        result.recentlyFound += 1;
        continue;
      }

      const price = CREDIT_PRICES[field];
      // Out of credits, only providers on the workspace's own keys still run.
      let usable = providers;
      if (policy.enabled && (await getBalance(db, workspaceId)) < price) {
        usable = providers.filter((p) => p.ownKey && p.supports.includes(field));
        if (usable.length === 0) return false;
      }

      const run = await runWaterfall(usable, field, data);
      let charged = 0;
      let outcome: EnrichLookup["outcome"] = "skipped";
      if (run.value !== null && run.value !== undefined) {
        outcome = "found";
        const patch =
          field === "email"
            ? {
                email: run.value,
                email_certainty: run.confidence ?? null,
                // The row now has something to search a phone with, so the next phone call picks it up.
                ...(data.phone_type === "missing_input" ? { phone_type: null } : {}),
              }
            : field === "phone"
              ? { phone: run.value, phone_type: run.confidence ?? "unknown", phone_verification: PHONE_UNVERIFIED }
              : { email_verification: run.value };
        const ownKey = providers.find((p) => p.name === run.provider)?.ownKey ?? false;
        const cost = policy.enabled && !ownKey ? price : 0;
        const checkedEmail = field === "email_verification" ? data.email : undefined;
        if (await settle(rowId, field, data, { patch, checkedEmail, outcome: "found", provider: run.provider, providerCost: run.providerCost, cost })) {
          result.found[field] += 1;
          result.creditsSpent += cost;
          charged = cost;
        }
      } else if (run.attempts.some((a) => a.outcome === "not_found")) {
        outcome = "not_found";
        const patch = { [MISS_KEY[field]]: "not_found" };
        if (await settle(rowId, field, data, { patch, outcome: "not_found", provider: null, providerCost: run.providerCost, cost: 0 })) result.notFound += 1;
      } else if (run.attempts.some((a) => a.outcome === "error")) {
        outcome = "error";
        // Leave the row untouched so the next call retries it.
        result.errors += 1;
        result.firstError ??= run.attempts.find((a) => a.error)?.error;
      } else if (field !== "email_verification") {
        // Every provider lacked input (e.g. no domain). Mark it so the row leaves `remaining`;
        // `overwrite` retries it after the user fills the gap.
        const patch = { [MISS_KEY[field]]: "missing_input" };
        if (await settle(rowId, field, data, { patch, outcome: "skipped", provider: null, providerCost: 0, cost: 0 })) result.missingInput += 1;
      }
      onLookup?.({ field, outcome, attempts: run.attempts, creditsSpent: charged });
    }
    return true;
  };

  const claimId = randomUUID();
  for (const { id } of rows) {
    if (!(await claimRow(db, id, claimId))) {
      result.inProgress += 1;
      continue;
    }
    try {
      // Read again under the claim: another call may have finished this row since the selection.
      const [row] = await db.select({ data: tableRows.data }).from(tableRows).where(eq(tableRows.id, id));
      if (!row || (!input.overwrite && !input.fields.some((f) => needs(f, row.data)))) continue;
      if (!(await enrichRow(id, { ...row.data }))) {
        result.stoppedReason = "insufficient_credits";
        break;
      }
      result.processed += 1;
    } finally {
      await db.delete(enrichmentClaims).where(and(eq(enrichmentClaims.rowId, id), eq(enrichmentClaims.claimId, claimId)));
    }
  }

  const [left] = await db.select({ n: sql<string>`count(*)` }).from(tableRows).where(selection(true));
  result.remaining = Number(left?.n ?? 0);
  if (policy.enabled) result.balance = await getBalance(db, workspaceId);
  return result;
}

/** The column that records a miss (`not_found`, `missing_input`) so the row isn't retried on every call. */
const MISS_KEY: Record<EnrichField, string> = { email: "email_certainty", email_verification: "email_verification", phone: "phone_type" };

function needs(field: EnrichField, data: Record<string, unknown>) {
  const empty = (v: unknown) => v === null || v === undefined || v === "";
  if (field === "email") return empty(data.email) && empty(data.email_certainty);
  if (field === "phone") return empty(data.phone) && empty(data.phone_type);
  return !empty(data.email) && empty(data.email_verification);
}

/**
 * An `overwrite` within this long of finding a result is taken for a retry (a client that timed out while its call kept
 * running), not a wish to buy the same result twice.
 */
const RETRY_MINUTES = 15;

/**
 * Whether the row's current value was found by a lookup minutes ago. One the user cleared or edited doesn't count, nor
 * does a verification of an email that has changed since.
 */
async function justFound(db: Db, rowId: string, field: EnrichField, data: Record<string, unknown>) {
  if (!data[field]) return false;
  const [last] = await db
    .select({ result: enrichmentRuns.result })
    .from(enrichmentRuns)
    .where(
      and(
        eq(enrichmentRuns.rowId, rowId),
        eq(enrichmentRuns.field, field),
        eq(enrichmentRuns.outcome, "found"),
        sql`${enrichmentRuns.createdAt} > now() - make_interval(mins => ${RETRY_MINUTES}::int)`,
      ),
    )
    .orderBy(desc(enrichmentRuns.createdAt))
    .limit(1);
  const found = last?.result as Record<string, unknown> | undefined;
  return found?.[field] === data[field] && (field !== "email_verification" || found?.email === data.email);
}

interface Outcome {
  patch: Record<string, unknown>;
  /** The email a verification checked, logged with its run. */
  checkedEmail?: unknown;
  outcome: "found" | "not_found" | "skipped" | "reused" | "discarded";
  provider: string | null;
  providerCost: number;
  /** Credits charged. */
  cost: number;
}

async function logRun(db: Pick<Db, "insert">, rowId: string, field: EnrichField, o: Outcome) {
  const result = o.checkedEmail === undefined ? o.patch : { ...o.patch, email: o.checkedEmail };
  await db
    .insert(enrichmentRuns)
    .values({ rowId, field, provider: o.provider, outcome: o.outcome, result, providerCost: o.providerCost, costCredits: o.cost });
}

/**
 * How long a claim holds if its call dies without releasing it. Longer than the slowest row: up to 5 minutes of provider
 * timeouts per field, three fields.
 */
const CLAIM_MINUTES = 15;

/** Takes the row for this call. False when another call holds it: a client that timed out and retried, or a second user. */
async function claimRow(db: Db, rowId: string, claimId: string): Promise<boolean> {
  const expiresAt = sql`now() + make_interval(mins => ${CLAIM_MINUTES}::int)`;
  const claimed = await db
    .insert(enrichmentClaims)
    .values({ rowId, claimId, expiresAt })
    .onConflictDoUpdate({ target: enrichmentClaims.rowId, set: { claimId, expiresAt }, setWhere: sql`${enrichmentClaims.expiresAt} < now()` })
    .returning({ rowId: enrichmentClaims.rowId });
  return claimed.length > 0;
}
