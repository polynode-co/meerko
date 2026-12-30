"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { parse as parseCsv } from "csv-parse/sync";
import {
  MAIL_PROVIDERS,
  MeerkoApiError,
  MeerkoClient,
  REPLY_INTENTS,
  STAGES,
  type ApproveEmails,
  type EnrichCost,
  type EditEmail,
  type Lead,
  type LeadKind,
  type LocationCheck,
  type MailProviderId,
  type MailServers,
  type ReplyIntent,
  type SequenceStep,
  type Stage,
} from "@meerko/sdk";
import { decodeText, detectDelimiter, mapColumns, splitNames } from "@meerko/sdk/csv";
import { apiUrl, meerko, safeNext, session, SESSION_COOKIE, setSessionCookie } from "@/lib/meerko";
import { PER_PRESS } from "@/lib/enrich-cost";
import { buildLeadQuery, defaultTableName } from "@/lib/lead-query";
import { site } from "@/lib/site";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

// Every action re-reads the key from the cookie (actions are plain POST endpoints) and
// turns API errors into a message the UI can show, instead of an error page.
// Components call them through components/app/act.ts. `meerko()` only works in the workspace the page was drawn for;
// `session()` is for the actions that move between workspaces.
async function run(fn: (c: MeerkoClient) => Promise<string | void>, paths: string[], client: () => Promise<MeerkoClient> = meerko): Promise<ActionResult> {
  try {
    const message = await fn(await client());
    for (const p of paths) revalidatePath(p, p === "/app" ? "layout" : "page");
    return { ok: true, message: message || undefined };
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
}

export async function login(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const key = String(form.get("key") ?? "").trim();
  if (!key.startsWith("mk_")) return { ok: false, error: "Meerko API keys start with mk_" };
  try {
    await new MeerkoClient({ apiUrl: apiUrl(), apiKey: key }).listTables();
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.status === 401 ? "That key isn't valid" : err.message };
    return { ok: false, error: `Can't reach the Meerko API at ${apiUrl()}` };
  }
  await setSessionCookie(key);
  redirect(safeNext(String(form.get("next") ?? "")) ?? "/app");
}

export async function logout() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  // Ends the session server-side too; an API key (self-hosting) just stays valid for the CLI.
  if (token?.startsWith("ms_")) await new MeerkoClient({ apiUrl: apiUrl(), apiKey: token }).logout().catch(() => {});
  store.delete(SESSION_COOKIE);
  redirect("/login");
}

// --- Workspaces (brands). Switching moves this browser's session only; ids on the old page belong to the old
// workspace, so both land on the overview.

export async function switchWorkspace(form: FormData) {
  const id = String(form.get("workspace_id") ?? "");
  const res = await run((c) => c.switchWorkspace(id).then(() => {}), [], session);
  if (!res.ok) redirect(`/app?workspace_error=${encodeURIComponent(res.error)}`);
  revalidatePath("/app", "layout");
  redirect("/app");
}

/** Back to the workspace a page was drawn for, after another tab moved the session. The page stays, with what's typed in it. */
export async function returnToWorkspace(id: string): Promise<ActionResult> {
  return run((c) => c.switchWorkspace(id).then(() => {}), [], session);
}

export async function createWorkspace(_: unknown, form: FormData): Promise<ActionResult> {
  const name = String(form.get("name") ?? "").trim();
  if (!name) return { ok: false, error: "Give it a name, like the brand" };
  const res = await run(async (c) => {
    const ws = await c.createWorkspace(name);
    await c.switchWorkspace(ws.id);
  }, [], session);
  if (!res.ok) return res;
  revalidatePath("/app", "layout");
  redirect("/app");
}

export async function renameWorkspace(_: unknown, form: FormData): Promise<ActionResult> {
  const id = String(form.get("workspace_id") ?? "");
  const name = String(form.get("name") ?? "").trim();
  if (!name) return { ok: false, error: "The name can't be empty" };
  return run((c) => c.renameWorkspace(id, name).then((w) => `Renamed to ${w.name}`), ["/app"]);
}

/** The new key is returned once, for the Settings page to show; only its prefix is stored. */
export async function createApiKey(_: unknown, form: FormData): Promise<ActionResult & { key?: string }> {
  const name = String(form.get("name") ?? "").trim();
  if (!name) return { ok: false, error: "Give the key a name, like the machine or agent that will use it" };
  const scope = form.get("scope") === "replies" ? "replies" : "full";
  try {
    const { key } = await (await meerko()).createApiKey(name, scope);
    revalidatePath("/app/workspace");
    return { ok: true, key };
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
}

const AUTOPILOT = ["/app/autopilot"];

/** The routine form's fields; `cadence` only for a scheduled routine. */
function routineFields(form: FormData) {
  const when = form.get("when") === "replies" ? ("replies" as const) : ("schedule" as const);
  return {
    name: String(form.get("name") ?? "").trim(),
    brief: String(form.get("brief") ?? "").trim(),
    when,
    cadence:
      when === "schedule"
        ? { days: form.getAll("days").map(Number), time: String(form.get("time") ?? ""), timezone: String(form.get("timezone") ?? "") }
        : undefined,
  };
}

export async function createRoutine(_: unknown, form: FormData): Promise<ActionResult> {
  return run((c) => c.createRoutine(routineFields(form)).then(() => "Created. Choose how it runs below."), AUTOPILOT);
}

export async function updateRoutine(_: unknown, form: FormData): Promise<ActionResult> {
  const id = String(form.get("id") ?? "");
  return run((c) => c.updateRoutine(id, routineFields(form)).then(() => "Saved"), AUTOPILOT);
}

export async function setRoutineStatus(id: string, status: "active" | "paused") {
  return run((c) => c.updateRoutine(id, { status }).then(() => (status === "active" ? "Resumed, from now" : "Paused")), AUTOPILOT);
}

export async function deleteRoutine(id: string) {
  return run((c) => c.deleteRoutine(id).then(() => "Deleted"), AUTOPILOT);
}

export async function runRoutine(id: string): Promise<ActionResult> {
  try {
    const res = await (await meerko()).runRoutine(id);
    revalidatePath("/app/autopilot");
    if (res.started) return { ok: true, message: "Started" };
    if (res.error) return { ok: false, error: res.error };
    return { ok: false, error: "This routine runs on your AI's own schedule, so Meerko can't start it. Run its prompt in your AI." };
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
}

/** Sets what starts a routine. A webhook's signing secret comes back once, for the page to show. */
export async function setRoutineTrigger(_: unknown, form: FormData): Promise<ActionResult & { secret?: string }> {
  const id = String(form.get("id") ?? "");
  const kind = String(form.get("kind") ?? "");
  if (kind !== "own_scheduler" && kind !== "claude_routine" && kind !== "chatgpt_events" && kind !== "webhook") return { ok: false, error: "Choose what starts it" };
  const url = String(form.get("url") ?? "").trim();
  const token = String(form.get("token") ?? "").trim();
  if ((kind === "claude_routine" || kind === "webhook") && !url) return { ok: false, error: kind === "webhook" ? "Enter the URL Meerko should call" : "Paste the routine's API trigger URL" };
  try {
    const { secret } = await (await meerko()).setRoutineTrigger(id, { kind, url: url || undefined, token: token || undefined });
    revalidatePath("/app/autopilot");
    return { ok: true, message: kind === "own_scheduler" ? "Saved" : kind === "chatgpt_events" ? "Saved. Paste the prompt into ChatGPT, then run it now to check it." : "Saved. Run it now to check it.", secret };
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
}

export async function approveEmails(input: ApproveEmails) {
  let changed = false;
  let approved = 0;
  const res = await run(async (c) => {
    const r = await c.approveEmails(input);
    changed = !!r.text_changed;
    // Without a refresh then: a paused sequence shows no waiting emails, so the answer would go away with them.
    if (!changed || r.approved) revalidatePath("/app", "layout");
    approved = r.approved;
    return `Approved ${approved.toLocaleString("en")} ${approved === 1 ? "email" : "emails"}`;
  }, []);
  if (!res.ok || !changed) return res;
  if (approved) return { ok: false as const, error: `${res.message}. The others changed after you opened this page, so they still wait. Reload the page and read them again.` };
  return { ok: false as const, error: "The text of these emails changed after you opened this page, so they were not approved. Reload the page and read them again." };
}

/** Saves one person's email as it was edited. It then waits for approval, unless the same press approves the saved text. */
export async function editEmail(enrollmentId: string, input: EditEmail, approve: boolean): Promise<ActionResult> {
  let saved = false;
  const res = await run(async (c) => {
    const email = await c.editEmail(enrollmentId, input);
    saved = true;
    if (!approve) return "Saved. It waits for your approval.";
    const { approved } = await c.approveEmails({ emails: [{ enrollment_id: enrollmentId, step: email.step, text_version: email.text_version }] });
    return approved ? "Saved and approved" : "Saved, but not approved: the email changed again. Read it once more.";
  }, []);
  // A refused edit leaves the page as it is, with what was typed.
  if (saved) revalidatePath("/app", "layout");
  return res.ok || !saved ? res : { ok: false, error: `Saved, but not approved: ${res.error}` };
}

/** "Don't send": one person gets no more emails from this sequence. */
export async function refuseEmail(enrollmentId: string, step: number): Promise<ActionResult> {
  return run((c) => c.refuseEmail(enrollmentId, step).then(() => undefined), ["/app"]);
}

/** Undoes it. The email waits for approval again; nothing is sent by this. */
export async function restoreEmail(enrollmentId: string): Promise<ActionResult> {
  return run((c) => c.restoreEmail(enrollmentId).then((r) => `${r.to} is back. Their email waits for your approval.`), ["/app"]);
}

export async function setSendingMode(mode: { sequence_emails?: "approve" | "auto"; reply_drafts?: "approve" | "auto" }) {
  return run((c) => c.setSendingMode(mode).then(() => "Saved"), ["/app"]);
}

export async function setDigest(enabled: boolean) {
  return run((c) => c.setDigest(enabled).then(() => (enabled ? "Turned on" : "Turned off")), ["/app/settings"]);
}

export async function saveSlackWebhook(_: unknown, form: FormData): Promise<ActionResult> {
  const url = String(form.get("url") ?? "").trim();
  if (!url) return { ok: false, error: "Paste the incoming webhook URL from Slack" };
  try {
    await (await meerko()).setSlackWebhook(url);
    revalidatePath("/app/settings");
    return { ok: true, message: "Connected. Meerko posted a hello to the channel." };
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
}

/** Starts the Meerko Slack app's install: the browser goes to Slack, then back to Connections. */
export async function installSlack(): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  try {
    return { ok: true, url: await (await meerko()).slackInstallUrl() };
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
}

export async function testSlack(): Promise<ActionResult> {
  try {
    const res = await (await meerko()).testSlack();
    revalidatePath("/app/settings");
    return res.ok ? { ok: true, message: "Test posted to Slack" } : { ok: false, error: res.error ?? "The test failed" };
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
}

export async function removeSlack() {
  return run((c) => c.deleteSlack().then(() => "Disconnected"), ["/app/settings"]);
}

/** Connects HubSpot or Attio. The API checks the token with the CRM before saving it, encrypted. */
export async function connectCrm(_: unknown, form: FormData): Promise<ActionResult> {
  const provider = form.get("provider");
  const token = String(form.get("token") ?? "").trim();
  if (provider !== "hubspot" && provider !== "attio") return { ok: false, error: "Pick HubSpot or Attio" };
  if (token.length < 8) return { ok: false, error: provider === "hubspot" ? "Paste the full private app token" : "Paste the full API key" };
  return run(
    (c) => c.connectCrm(provider, token).then((conn) => `Connected ${conn.accountName ?? provider}. Leads go there once Meerko has emailed them.`),
    ["/app/settings"],
  );
}

export async function setCrmAutoSync(autoSync: boolean) {
  return run((c) => c.setCrmAutoSync(autoSync).then((conn) => (conn.autoSync ? "Auto-sync on" : "Auto-sync off: only manual syncs")), ["/app/settings"]);
}

export async function removeCrm() {
  return run((c) => c.deleteCrm().then(() => "Disconnected. Contacts already in the CRM stay there."), ["/app/settings"]);
}

/** One pass of up to 100 rows; the button calls it again while rows remain. */
export async function syncCrmBatch(tableId: string, rowIds?: string[]) {
  try {
    const res = await (await meerko()).syncCrm(tableId, rowIds);
    return { ok: true as const, ...res };
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false as const, error: err.message };
    throw err;
  }
}

const PROVIDER_KEYS = ["icypeas", "firecrawl", "generect"] as const;
const PROVIDER_NAMES: Record<ProviderKeyId, string> = { icypeas: "Icypeas", firecrawl: "Firecrawl", generect: "Generect" };
type ProviderKeyId = (typeof PROVIDER_KEYS)[number];
const isProvider = (p: unknown): p is ProviderKeyId => PROVIDER_KEYS.includes(p as ProviderKeyId);

/** Stores your own Icypeas, Firecrawl or Generect key. The API checks it with the provider before saving. */
export async function saveProviderKey(_: unknown, form: FormData): Promise<ActionResult> {
  const provider = form.get("provider");
  const key = String(form.get("key") ?? "").trim();
  if (!isProvider(provider)) return { ok: false, error: "Pick Icypeas, Firecrawl or Generect" };
  if (key.length < 8) return { ok: false, error: "Paste the full API key" };
  const name = PROVIDER_NAMES[provider];
  return run((c) => c.setProviderKey(provider, key).then((r) => `${name} key …${r.last4} saved. Lookups through it cost no credits.`), ["/app/workspace"]);
}

export async function removeProviderKey(provider: string) {
  if (!isProvider(provider)) return { ok: false, error: "Unknown provider" } as ActionResult;
  return run((c) => c.deleteProviderKey(provider).then(() => "Key removed"), ["/app/workspace"]);
}

export async function revokeApiKey(id: string) {
  return run((c) => c.revokeApiKey(id).then(() => "Key revoked"), ["/app/workspace"]);
}

/** Saves a sequence's mailbox pool and how new leads are spread over it. */
export async function updatePool(id: string, mailboxIds: string[], assignment: "capacity" | "even") {
  return run((c) => c.updateSequence(id, { mailbox_ids: mailboxIds, assignment }).then(() => "Pool saved"), [`/app/sequences/${id}`]);
}

export async function disconnectApp(id: string) {
  return run((c) => c.revokeConnectedApp(id).then(() => "App disconnected"), ["/app/settings"]);
}

export async function approveDraft(draftId: string, body: string) {
  return run(async (c) => {
    const res = await c.approveDraft(draftId, body.trim() ? body : undefined);
    return `Sent to ${res.to}`;
  }, ["/app/inbox", "/app"]);
}

/** A reply written in the inbox: saved as a draft and approved at once, so it sends exactly like an agent's draft. */
export async function sendReply(replyId: string, body: string) {
  if (!body.trim()) return { ok: false, error: "Write a reply first" } as const;
  return run(async (c) => {
    // A draft the agent saved in the meantime: send the person's words in its place.
    const waiting = (await c.listDrafts()).find((d) => d.replyId === replyId);
    if (waiting) return `Sent to ${(await c.approveDraft(waiting.id, body)).to}`;
    const draft = await c.draftReply(replyId, body);
    // A workspace that sends reply drafts on its own has already sent it.
    if (draft.sent) return `Sent to ${draft.sent.to}`;
    try {
      return `Sent to ${(await c.approveDraft(draft.id)).to}`;
    } catch (err) {
      // It stays in the person's reply box. Left as a draft, it would show up as the agent's.
      await c.discardDraft(draft.id).catch(() => {});
      throw err;
    }
  }, ["/app/inbox", "/app"]);
}

export async function discardDraft(draftId: string) {
  return run((c) => c.discardDraft(draftId).then(() => "Draft discarded"), ["/app/inbox"]);
}

/** `done`: it needs no answer, so it stops waiting on the person. */
export async function classifyReply(replyId: string, intent: string, done = false) {
  if (!REPLY_INTENTS.includes(intent as ReplyIntent)) return { ok: false, error: "Unknown intent" } as const;
  return run((c) => c.classifyReply(replyId, intent as ReplyIntent, done || undefined).then(() => (done ? "Marked as done" : undefined)), ["/app/inbox", "/app"]);
}

export async function moveStage(tableId: string, rowIds: string[], stage: string) {
  if (!STAGES.includes(stage as Stage)) return { ok: false, error: "Unknown stage" } as const;
  return run(
    (c) => c.moveStage(tableId, rowIds, stage as Stage).then((r) => `Moved ${r.moved} to ${stage}`),
    [`/app/leads/${tableId}`, "/app"],
  );
}

export async function deleteRows(tableId: string, rowIds: string[]) {
  return run(
    (c) => c.deleteRows(tableId, rowIds).then((r) => `Deleted ${r.deleted} lead${r.deleted === 1 ? "" : "s"}`),
    [`/app/leads/${tableId}`, "/app"],
  );
}

/** Disconnects a mailbox: Meerko forgets its credentials and stops sending from it. */
export async function disconnectMailbox(mailboxId: string): Promise<ActionResult> {
  return run(async (c) => {
    const { deleted } = await c.deleteMailbox(mailboxId);
    return deleted ? "Mailbox disconnected." : "That mailbox was already gone.";
  }, ["/app/settings"]);
}

/** Lifts the hold Meerko put on a mailbox after too many bounces or spam rejections. */
export async function resumeMailbox(mailboxId: string): Promise<ActionResult> {
  return run((c) => c.updateMailbox(mailboxId, { resume: true }).then((m) => `${m.email} is sending again.`), ["/app/settings"]);
}

/** Creates an empty table and opens it, to add leads to by hand or with the agent. */
export async function createTable(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const name = String(form.get("name") ?? "").trim();
  if (!name) return { ok: false, error: "Give the table a name" };
  let id = "";
  const res = await run(async (c) => void (id = (await c.createTable({ name })).id), ["/app/leads"]);
  if (res.ok) redirect(`/app/leads/${id}`);
  return res;
}

export async function renameTable(tableId: string, name: string): Promise<ActionResult> {
  if (!name.trim()) return { ok: false, error: "Give the table a name" };
  return run((c) => c.renameTable(tableId, name.trim()).then((t) => `Renamed to ${t.name}`), ["/app/leads", `/app/leads/${tableId}`, "/app/sequences"]);
}

/** One lead with its sequences and emails, for the lead panel. */
export async function getLead(tableId: string, rowId: string): Promise<{ ok: true; lead: Lead } | { ok: false; error: string }> {
  try {
    return { ok: true, lead: await (await meerko()).getLead(tableId, rowId) };
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
}

/** Deletes a table, then leaves its (now missing) page for the list of tables. */
export async function deleteTable(tableId: string): Promise<ActionResult> {
  const res = await run((c) => c.deleteTable(tableId).then(() => undefined), ["/app/leads", "/app"]);
  if (res.ok) redirect("/app/leads");
  return res;
}

/** Deletes a paused or draft sequence, then leaves its (now missing) page for the list of sequences. */
export async function deleteSequence(sequenceId: string): Promise<ActionResult> {
  const res = await run((c) => c.deleteSequence(sequenceId).then(() => undefined), ["/app/sequences", "/app"]);
  if (res.ok) redirect("/app/sequences");
  return res;
}

export async function setSequenceRunning(sequenceId: string, running: boolean) {
  return run(
    (c) => (running ? c.startSequence(sequenceId) : c.pauseSequence(sequenceId)).then((s) => `${s.name} ${running ? "started" : "paused"}`),
    [`/app/sequences/${sequenceId}`, "/app/sequences", "/app"],
  );
}

/** What a press would cost, asked before anything is spent. */
export async function enrichCost(tableId: string, opts: { phones?: boolean; minScore?: number } = {}): Promise<{ ok: true; cost: EnrichCost } | { ok: false; error: string }> {
  try {
    const cost = await (await meerko()).enrichCost(tableId, {
      limit: PER_PRESS,
      ...(opts.phones ? { fields: ["phone"] } : {}),
      ...(opts.minScore !== undefined ? { min_icp_score: opts.minScore } : {}),
    });
    return { ok: true, cost };
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
}

export type EnrichBatchResult =
  | { ok: true; processed: number; found: number; notFound: number; inProgress: number; errors: number; remaining: number; outOfCredits: boolean; canBuy: boolean }
  | { ok: false; error: string };

/**
 * One small batch of email finding, for the button's progress loop: it calls this until nothing remains, refreshing
 * the table between batches so emails appear as they're found.
 */
export async function enrichEmailsBatch(tableId: string, minScore?: number, limit = 5): Promise<EnrichBatchResult> {
  try {
    const r = await (await meerko()).enrichRows(tableId, { limit, ...(minScore !== undefined ? { min_icp_score: minScore } : {}) });
    revalidatePath(`/app/leads/${tableId}`);
    return { ok: true, processed: r.processed, found: r.found.email, notFound: r.notFound, inProgress: r.inProgress ?? 0, errors: r.errors, remaining: r.remaining, outOfCredits: r.stoppedReason === "insufficient_credits", canBuy: !!r.buy_url };
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
}

export async function findPhones(tableId: string, limit = PER_PRESS): Promise<ActionResult & { outOfCredits?: boolean; canBuy?: boolean }> {
  let stopped = {};
  const res = await run(async (c) => {
    const r = await c.enrichRows(tableId, { fields: ["phone"], limit });
    const parts = [`${r.found.phone} phone ${r.found.phone === 1 ? "number" : "numbers"} found`, `${r.notFound} not found`];
    if (r.missingInput) parts.push(`${r.missingInput} skipped (no LinkedIn profile or email)`);
    if (r.errors) parts.push(`${r.errors} failed, free to retry (${r.firstError ?? "provider error"})`);
    if (r.inProgress) parts.push(`${r.inProgress} already being looked up`);
    if (r.stoppedReason === "insufficient_credits") {
      stopped = { outOfCredits: true, canBuy: !!r.buy_url };
      return `Out of credits: ${parts.join(", ")}`;
    }
    return `${parts.join(", ")} · ${r.remaining} ${r.remaining === 1 ? "row" : "rows"} left`;
  }, [`/app/leads/${tableId}`, "/app"]);
  return { ...res, ...stopped };
}

// --- Ideal customer profile (Settings). Lists are comma- or newline-separated in the form.

const icpList = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

export async function saveIcp(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const n = (k: string) => {
    const v = String(form.get(k) ?? "").trim();
    return v === "" ? undefined : Number(v);
  };
  const min = n("minHeadcount");
  const max = n("maxHeadcount");
  if ((min !== undefined && !(min >= 0)) || (max !== undefined && !(max >= 0))) return { ok: false, error: "Company size must be whole numbers" };
  if (min !== undefined && max !== undefined && min > max) return { ok: false, error: "The minimum company size is above the maximum" };
  const countries = icpList(form.get("countries")).map((c) => c.toUpperCase());
  if (countries.some((c) => !/^[A-Z]{2}$/.test(c))) return { ok: false, error: "Countries are two-letter codes: ES, US, GB" };
  return run(
    (c) =>
      c
        .setIcp({
          summary: String(form.get("summary") ?? "").trim() || undefined,
          industries: icpList(form.get("industries")),
          countries,
          headcount: min !== undefined || max !== undefined ? { min, max } : undefined,
          titles: icpList(form.get("titles")),
          keywords: icpList(form.get("keywords")),
          exclude: icpList(form.get("exclude")),
        })
        .then(() => "Saved. Every lead is rescored."),
    ["/app/workspace", "/app/leads", "/app"],
  );
}

export async function clearIcp() {
  return run((c) => c.clearIcp().then(() => "ICP removed."), ["/app/workspace", "/app/leads"]);
}

/** Connects an inbox with an app password: Gmail, a preset provider or any IMAP/SMTP server. A refusal comes back as the form's error. */
export async function connectMailbox(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const provider = (field("provider") || "gmail") as MailProviderId;
  if (!(provider in MAIL_PROVIDERS)) return { ok: false, error: "Pick an email provider" };
  if (provider === "outlook") return { ok: false, error: "Outlook connects with Sign in with Microsoft, not a password" };
  const account = { email: field("email"), password: field("password"), login: field("login") || undefined, displayName: field("name") || undefined };
  const servers: MailServers | undefined =
    provider === "other"
      ? { imap: { host: field("imap_host"), port: 993 }, smtp: { host: field("smtp_host"), port: Number(field("smtp_port")) || 465 } }
      : MAIL_PROVIDERS[provider].servers;
  return run(async (c) => {
    const mailbox = servers ? await c.connectImapMailbox({ ...account, servers }) : await c.connectGmailAppPassword(account);
    return `Connected ${mailbox.email}. Send yourself a test email to see how it lands.`;
  }, ["/app/settings"]);
}

/** Google's consent page (Gmail API), where the server has it on. */
/** Sends the browser to Microsoft's sign-in for an Outlook mailbox; the API's callback brings it back to Connections. */
export async function connectOutlook(): Promise<ActionResult | void> {
  let url: string;
  try {
    url = (await (await meerko()).connectOutlook(undefined, `${site.url}/app/settings`)).url;
  } catch (err) {
    if (!(err instanceof MeerkoApiError)) throw err;
    return { ok: false, error: err.message };
  }
  redirect(url);
}

export async function connectGmail() {
  const client = await meerko();
  // Google sends the browser to the API's callback, which redirects back here with the outcome.
  let url: string;
  try {
    url = (await client.connectGmail(undefined, `${site.url}/app/settings`)).url;
  } catch (err) {
    // E.g. a self-hosted server without a Google OAuth client yet: say so on the page instead of crashing it.
    if (!(err instanceof MeerkoApiError)) throw err;
    url = `/app/settings?gmail_error=${encodeURIComponent(err.message)}`;
  }
  redirect(url);
}

/** Sends the browser to a Stripe page, or back to Settings with the API's reason when it refused. */
async function toStripe(fn: (c: MeerkoClient) => Promise<string>) {
  let url: string;
  try {
    url = await fn(await meerko());
  } catch (err) {
    if (!(err instanceof MeerkoApiError)) throw err;
    url = `/app/workspace?billing_error=${encodeURIComponent(err.message)}#billing`;
  }
  redirect(url);
}

export async function upgradeToPro(form: FormData) {
  const interval = form.get("interval") === "year" ? "year" : "month";
  await toStripe((c) => c.startCheckout({ kind: "pro", interval }));
}

export async function buyCredits(form: FormData) {
  const packs = Number(form.get("packs") ?? 1);
  await toStripe((c) => c.startCheckout({ kind: "credits", packs: Number.isInteger(packs) && packs > 0 ? packs : 1 }));
}

export async function manageBilling() {
  await toStripe((c) => c.openBillingPortal());
}

// next.config.ts lets action bodies reach 10 MB for this; the API takes 10,000 rows per call.
const MAX_CSV_BYTES = 10 * 1024 * 1024;
const MAX_CSV_ROWS = 10_000;

/** `columns` when the file has no column we know as the email: the person picks it, and `guess` is the likely one. */
export type ImportCsvResult = ActionResult & { columns?: string[]; guess?: number };

/**
 * A CSV with a header row becomes a new leads table; the browser then opens it. Without an email column nothing is
 * saved until the form comes back with `emailColumn`: that column's position, or "none".
 */
export async function importCsv(_: ImportCsvResult | null, form: FormData): Promise<ImportCsvResult> {
  const file = form.get("file");
  // A form with no file picked sends one with no name.
  if (!(file instanceof File) || !file.name) return { ok: false, error: "Choose a CSV file" };
  if (file.size === 0) return { ok: false, error: "That file is empty. Export it again, with a header row and one lead per row." };
  if (file.size > MAX_CSV_BYTES) return { ok: false, error: "That file is over 10 MB. Split it, or import it with the CLI." };
  let rows: Record<string, string>[];
  let headers: string[] = [];
  let columns: string[] = [];
  const picked = String(form.get("emailColumn") ?? "");
  try {
    const text = decodeText(new Uint8Array(await file.arrayBuffer()));
    if (text.includes("\0")) return { ok: false, error: "That doesn't read as a CSV. Save the sheet as CSV and choose that file." };
    let fullName = false;
    const named = (found: string[]) => {
      headers = found;
      ({ columns, fullName } = mapColumns(found, [], /^\d+$/.test(picked) ? found[Number(picked)] : undefined));
      return columns;
    };
    rows = parseCsv(text, { columns: named, delimiter: detectDelimiter(text), skip_empty_lines: true, trim: true, relax_column_count: true });
    rows = splitNames(rows, fullName);
  } catch (err) {
    return { ok: false, error: `That doesn't read as a CSV: ${(err as Error).message}` };
  }
  if (rows.length === 0) return { ok: false, error: "The file has a header row but no rows under it" };
  if (rows.length > MAX_CSV_ROWS) return { ok: false, error: `That's ${rows.length.toLocaleString("en")} rows; import up to ${MAX_CSV_ROWS.toLocaleString("en")} at a time` };
  if (!columns.includes("email") && picked !== "none") {
    const guess = columns.findIndex((c) => rows.some((r) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r[c] ?? "")));
    return { ok: false, error: "We couldn't tell which column has the emails. Nothing is saved yet.", columns: headers, guess: Math.max(0, guess) };
  }
  const name = String(form.get("name") ?? "").trim() || file.name.replace(/\.csv$/i, "") || "Imported leads";

  let tableId: string;
  try {
    const client = await meerko();
    const table = await client.createTable({ name });
    for (let i = 0; i < rows.length; i += 1000) await client.insertRows(table.id, rows.slice(i, i + 1000));
    tableId = table.id;
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
  revalidatePath("/app/leads");
  redirect(`/app/leads/${tableId}`);
}

export interface NewSequence {
  name: string;
  tableId: string;
  mailboxIds: string[];
  steps: SequenceStep[];
  timezone: string;
  windowStartHour: number;
  windowEndHour: number;
}

function whatIsMissing(steps: SequenceStep[]) {
  if (!steps.length || steps.some((s) => !s.body.trim())) return "Every email needs a body";
  if (!steps[0]!.subject?.trim()) return "The first email needs a subject";
  return null;
}
// Follow-ups have no subject of their own: they're sent as replies in the first email's thread.
const asSteps = (steps: SequenceStep[]) => steps.map((s, i) => ({ subject: i === 0 ? s.subject!.trim() : null, body: s.body, delay_days: i === 0 ? 0 : s.delay_days }));

/** What saving the emails of a sequence answers. `changed`: someone changed them after the page was drawn, so nothing was saved. */
export type SavedEmails = { ok: true; waitingAgain: number } | { ok: false; error: string; changed?: true };

async function onEmails(steps: SequenceStep[], save: (c: MeerkoClient) => Promise<{ waitingAgain?: number }>): Promise<SavedEmails> {
  const missing = whatIsMissing(steps);
  if (missing) return { ok: false, error: missing };
  try {
    return { ok: true, waitingAgain: (await save(await meerko())).waitingAgain ?? 0 };
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message, ...(err.status === 409 ? { changed: true as const } : {}) };
    throw err;
  }
}

/** How many approved emails would wait for approval again if these were saved. It saves nothing. */
export async function checkSequenceEmails(id: string, steps: SequenceStep[], version: string | undefined) {
  return onEmails(steps, (c) => c.checkSequenceUpdate(id, { steps: asSteps(steps), steps_version: version }));
}

/** Saves the emails of a draft or paused sequence, unless they changed since `version` was read. */
export async function updateSequenceEmails(id: string, steps: SequenceStep[], version: string | undefined) {
  const res = await onEmails(steps, (c) => c.updateSequence(id, { steps: asSteps(steps), steps_version: version }));
  if (res.ok) revalidatePath("/app", "layout");
  return res;
}

/** Saves a draft sequence. Nothing sends until it's started. */
export async function createSequence(input: NewSequence): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!input.name.trim()) return { ok: false, error: "Give the sequence a name" };
  if (!input.mailboxIds.length) return { ok: false, error: "Pick at least one mailbox to send from" };
  const missing = whatIsMissing(input.steps);
  if (missing) return { ok: false, error: missing };
  let id: string;
  try {
    const seq = await (await meerko()).createSequence({
      table_id: input.tableId,
      name: input.name.trim(),
      mailbox_ids: input.mailboxIds,
      steps: asSteps(input.steps),
      timezone: input.timezone,
      window_start_hour: input.windowStartHour,
      window_end_hour: input.windowEndHour,
    });
    id = seq.id;
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
  revalidatePath("/app/sequences");
  return { ok: true, id };
}

const SKIP_LABELS: Record<string, string> = {
  no_email: "without an email",
  undeliverable: "with an undeliverable email",
  suppressed: "who unsubscribed or bounced before",
  missing_vars: "missing a placeholder value",
  already_enrolled: "already in it",
  duplicate: "with an address already in it",
};

/** One press adds up to this many people, 5,000 at a time. A bigger table takes another press. */
const ENROLL_BATCHES = 10;

/** Adds everyone in the sequence's table who can be emailed. Nothing sends until the sequence is started. */
export async function enrollTable(sequenceId: string) {
  return run(async (c) => {
    const n = (x: number) => x.toLocaleString("en");
    const count = (x: number) => `${n(x)} ${x === 1 ? "person" : "people"}`;
    let r = await c.enrollRows(sequenceId, { limit: 5000 });
    // Each answer counts the whole table, so the last one has the totals. Only these add up, or count who was in it before.
    const already = r.skipped.already_enrolled ?? 0;
    let added = r.enrolled;
    const notices = { ...r.notices };
    for (let i = 1; r.left > 0 && r.enrolled > 0 && i < ENROLL_BATCHES; i++) {
      r = await c.enrollRows(sequenceId, { limit: 5000 });
      added += r.enrolled;
      for (const [k, v] of Object.entries(r.notices)) notices[k] = (notices[k] ?? 0) + v;
    }
    const skipped = Object.entries({ ...r.skipped, already_enrolled: already })
      .filter(([, x]) => x > 0)
      .map(([why, x]) => `${n(x)} ${SKIP_LABELS[why] ?? why}`);
    const { in_other_sequence: other = 0, answered_before: answered = 0 } = notices;
    return [
      `Added ${count(added)}${skipped.length ? ` · skipped ${skipped.join(", ")}` : ""}.`,
      r.left ? `${count(r.left)} left out: press again to add them.` : "",
      other ? `${n(other)} of them ${other === 1 ? "is" : "are"} still in another sequence.` : "",
      answered ? `${n(answered)} of them answered another sequence before.` : "",
    ]
      .filter(Boolean)
      .join(" ");
  }, [`/app/sequences/${sequenceId}`, "/app/sequences"]);
}

export async function sendTestEmail(mailboxId: string, to: string) {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to.trim())) return { ok: false, error: "Enter an email address" } as const;
  return run((c) => c.sendTestEmail(mailboxId, to.trim()).then(() => `Test email sent to ${to.trim()}`), []);
}

// The columns the dashboard shows as Name / Company / Email; the add-lead form asks for these by name.
const LEAD_FIELDS = ["first_name", "last_name", "email", "company", "title"] as const;

/**
 * Adds one person to a table. Without a table (a new workspace), it first creates "My leads".
 * Extra columns arrive as `col:<key>`, so placeholders like {{pain_point}} get a value too.
 */
export async function addLead(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const row: Record<string, string> = {};
  for (const key of LEAD_FIELDS) {
    const v = String(form.get(key) ?? "").trim();
    if (v) row[key] = key === "email" ? v.toLowerCase() : v;
  }
  for (const [name, value] of form.entries()) {
    const v = typeof value === "string" ? value.trim() : "";
    if (name.startsWith("col:") && v) row[name.slice(4)] = v;
  }
  if (!row.email) return { ok: false, error: "Add their email: sequences only send to people with one" };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email)) return { ok: false, error: "That email doesn't look right" };

  let tableId = String(form.get("tableId") ?? "");
  const created = !tableId;
  try {
    const client = await meerko();
    if (!tableId) tableId = (await client.createTable({ name: "My leads" })).id;
    await client.insertRows(tableId, [row]);
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
  revalidatePath(`/app/leads/${tableId}`);
  revalidatePath("/app/leads");
  if (created) redirect(`/app/leads/${tableId}`);
  return { ok: true, message: `Added ${[row.first_name, row.last_name].filter(Boolean).join(" ") || row.email}` };
}

export type FindLeadsResult = ActionResult & { kind?: LeadKind; total?: number; locations?: LocationCheck[] };

/**
 * The "Find leads" form. `intent=count` asks how many match (free); `intent=add` saves up to `limit` of them into a
 * new or existing table (1 credit each, none with your own Icypeas key) and opens it. The same /v1/search routes as
 * the find_leads tool.
 */
export async function findLeads(_: FindLeadsResult | null, form: FormData): Promise<FindLeadsResult> {
  const kind = form.get("kind") === "companies" ? "companies" : "people";
  const built = buildLeadQuery(kind, Object.fromEntries(form.entries()));
  if ("error" in built) return { ok: false, error: built.error };

  if (form.get("intent") === "count") {
    try {
      const { total, locations } = await (await meerko()).checkLeads(kind, built.query);
      return { ok: true, kind, total, locations };
    } catch (err) {
      if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
      throw err;
    }
  }

  const limit = Number(form.get("limit"));
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000) return { ok: false, error: "Add between 1 and 1,000 at a time" };
  const tableId = String(form.get("tableId") ?? "") || undefined;
  // An empty name is easy to miss (the placeholder looks filled in), so name the table after the search instead.
  const tableName = tableId ? undefined : String(form.get("tableName") ?? "").trim() || defaultTableName(kind, Object.fromEntries(form.entries()));

  let result;
  try {
    result = await (await meerko()).searchLeads(kind, { query: built.query, limit, tableId, tableName });
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
  if (!result.tableId || result.inserted === 0) return { ok: false, error: "Nothing matched this search, so no leads were added. Try fewer filters." };
  revalidatePath("/app/leads");
  revalidatePath("/app", "layout");
  const why = new URLSearchParams({ asked: String(limit), added: String(result.inserted), ...(result.cappedByCredits ? { short: "credits" } : {}) });
  redirect(`/app/leads/${result.tableId}${result.inserted < limit ? `?${why}` : ""}`);
}
