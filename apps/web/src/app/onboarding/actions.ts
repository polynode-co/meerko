"use server";

import { redirect } from "next/navigation";
import { MeerkoApiError, type FoundVia, type MeerkoClient, type Onboarding, type SignupAgent } from "@meerko/sdk";
import { meerko, session } from "@/lib/meerko";
import { icpFromPersonas, PERSONAS, type Persona } from "@/lib/onboarding-flow";
import { site } from "@/lib/site";

// The onboarding's server side (app/onboarding). Everything it shows as done is read back from the API
// (GET /v1/onboarding and the workspace's own data), never kept from a click.

/** A lead as the find-leads page lists it. */
export interface LeadPreview {
  id: string;
  name: string;
  sub: string;
  fit: number | null;
}

/** The draft the approve page shows: its steps and the first one, written for the first lead. */
export interface SequencePreview {
  id: string;
  name: string;
  status: "draft" | "active" | "paused";
  enrolled: number;
  hasMailbox: boolean;
  to: { name: string; sub: string; email: string | null } | null;
  steps: { day: number; subject: string; body: string }[];
}

export interface Snapshot {
  onboarding: Onboarding;
  /** The app signed in most recently: its name and when. */
  app: { name: string; at: string } | null;
  leads: { table: string; count: number; rows: LeadPreview[] } | null;
  sequence: SequencePreview | null;
  mailbox: string | null;
}

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function leadOf(data: Record<string, unknown>) {
  const name = [text(data.first_name), text(data.last_name)].filter(Boolean).join(" ") || text(data.name) || text(data.full_name) || text(data.email) || "A lead";
  const title = text(data.title) || text(data.job_title) || text(data.headline);
  const company = text(data.company) || text(data.company_name) || text(data.organization);
  return { name, sub: [title, company].filter(Boolean).join(" · ") };
}

async function readLeads(c: MeerkoClient): Promise<Snapshot["leads"]> {
  const tables = (await c.listTables()).filter((t) => t.rowCount > 0).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const table = tables[0];
  if (!table) return null;
  const rows = await c.queryRows(table.id, { limit: 3 });
  return {
    table: table.name,
    count: table.rowCount,
    rows: rows.map((r) => ({ id: r.id, ...leadOf(r.data), fit: r.icp?.score ?? null })),
  };
}

async function readSequence(c: MeerkoClient, mailboxes: number): Promise<SequencePreview | null> {
  const all = await c.listSequences();
  // The draft waiting for an OK first, else the newest one: it's the one this page is about.
  const pick = all.find((s) => s.status === "draft") ?? all.at(-1);
  if (!pick) return null;
  const seq = await c.getSequence(pick.id);
  let preview: Awaited<ReturnType<MeerkoClient["previewSequence"]>> | null = null;
  let to: SequencePreview["to"] = null;
  try {
    preview = await c.previewSequence(seq.id);
    const row = (await c.queryRows(seq.tableId, { limit: 50 })).find((r) => r.id === preview!.rowId);
    if (row) to = { ...leadOf(row.data), email: preview.to };
  } catch (err) {
    // A sequence on an empty table has nothing to preview yet: show its templates.
    if (!(err instanceof MeerkoApiError)) throw err;
  }
  let day = 0;
  const steps = seq.steps.map((s, i) => {
    day += i === 0 ? 0 : s.delayDays;
    const p = preview?.steps[i];
    return { day, subject: p?.subject ?? s.subject ?? "", body: p?.body ?? s.body };
  });
  return { id: seq.id, name: seq.name, status: seq.status, enrolled: pick.enrolled, hasMailbox: mailboxes > 0, to, steps };
}

/** Where the workspace is now: what the onboarding polls while it waits for the person's AI. */
export async function snapshot(): Promise<Snapshot> {
  const c = await session();
  const [onboarding, apps, mailboxes] = await Promise.all([c.getOnboarding(), c.listConnectedApps(), c.listMailboxes()]);
  const app = [...apps].sort((a, b) => (b.lastUsedAt ?? b.createdAt).localeCompare(a.lastUsedAt ?? a.createdAt))[0];
  const [leads, sequence] = await Promise.all([
    onboarding.milestones.leads_found ? readLeads(c) : null,
    readSequence(c, mailboxes.length),
  ]);
  return {
    onboarding,
    app: app ? { name: app.name, at: app.createdAt } : null,
    leads,
    sequence,
    mailbox: mailboxes[0]?.email ?? null,
  };
}

/** Pages 1 and 2: kept as PostHog person properties by the API; "where did you find us" is the sign-up source. */
export async function saveAnswers(answers: { found_via?: FoundVia; agents?: SignupAgent[] }) {
  try {
    await (await meerko()).saveProfile(answers);
  } catch (err) {
    // Never hold someone up on an optional question.
    if (!(err instanceof MeerkoApiError)) throw err;
  }
}

/** Page 3: the picks become the workspace's ICP (added to what's there), which ticks `icp_set`. */
export async function saveSellsTo(input: { personas: string[] }): Promise<{ ok: true; icp_set: boolean } | { ok: false; error: string }> {
  const personas = input.personas.filter((p): p is Persona => (PERSONAS as readonly string[]).includes(p));
  try {
    const c = await meerko();
    const icp = icpFromPersonas(personas, await c.getIcp());
    if (icp) await c.setIcp(icp);
    return { ok: true, icp_set: !!icp };
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
}

const BACK_TO_MAILBOX = () => `${site.url}/onboarding?step=connect_mailbox`;

/** Page 6, Google: the API's callback brings the browser back to this page with the outcome. */
export async function connectGmailHere() {
  let url: string;
  try {
    url = (await (await meerko()).connectGmail(undefined, BACK_TO_MAILBOX())).url;
  } catch (err) {
    if (!(err instanceof MeerkoApiError)) throw err;
    url = `/onboarding?step=connect_mailbox&gmail_error=${encodeURIComponent(err.message)}&provider=gmail`;
  }
  redirect(url);
}

/** Page 6, Microsoft. */
export async function connectOutlookHere() {
  let url: string;
  try {
    url = (await (await meerko()).connectOutlook(undefined, BACK_TO_MAILBOX())).url;
  } catch (err) {
    if (!(err instanceof MeerkoApiError)) throw err;
    url = `/onboarding?step=connect_mailbox&gmail_error=${encodeURIComponent(err.message)}&provider=outlook`;
  }
  redirect(url);
}

/**
 * Page 7, "Approve and start": the person read the first email, so their leads get it. The sequence sends from the
 * workspace's mailboxes when it has none of its own, enrolls its table when nobody is in it yet, starts, and the
 * first email to each lead is approved. Follow-ups still wait for an OK in the Inbox.
 */
export async function approveAndStart(sequenceId: string): Promise<{ ok: true; approved: number } | { ok: false; error: string }> {
  try {
    const c = await meerko();
    const [seq, mailboxes, list] = await Promise.all([c.getSequence(sequenceId), c.listMailboxes(), c.listSequences()]);
    const usable = mailboxes.filter((m) => m.status !== "error").map((m) => m.id);
    if (!usable.length) return { ok: false, error: "Connect a mailbox first: the emails go out from it." };
    if (!seq.mailboxIds.length) await c.updateSequence(seq.id, { mailbox_ids: usable });
    if (!(list.find((s) => s.id === seq.id)?.enrolled ?? 0)) await c.enrollRows(seq.id);
    if (seq.status !== "active") await c.startSequence(seq.id);
    const { approved } = await c.approveEmails({ sequenceId: seq.id });
    return { ok: true, approved };
  } catch (err) {
    if (err instanceof MeerkoApiError) return { ok: false, error: err.message };
    throw err;
  }
}
