// The confirmation form before anything is sent or deleted (#253): MCP elicitation, form mode
// (https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation).
//
// A guarded call first answers `input_required` with a form that says what will happen. The client shows it to the
// person, not to the model, and repeats the same call with their answer. Only an accepted form, carrying the state
// this server signed for exactly that action, lets the call through; decline or cancel changes nothing.
//
// Whether the client can show a form is read on each call. One that can't keeps the flow it has: the assistant asks
// in chat, as the tool descriptions say. The form approves the action, not the emails: a workspace that approves each
// email still does, after its sequence is started.
import { createHash } from "node:crypto";
import { CLIENT_CAPABILITIES_META_KEY, createRequestStateCodec, inputRequired, inputResponse, type McpServer, type ServerContext, type ServerOptions } from "@modelcontextprotocol/server";
import type { MeerkoClient } from "@meerko/sdk";
import type { ToolGuard } from "./server.ts";

/** The one input this server asks for, as the client names it back. */
export const FORM_KEY = "meerko_confirm";
/** How long an open form can be answered. After that the same call asks again. */
const TTL_SECONDS = 30 * 60;

export interface ConfirmOptions {
  /** Signs the state that goes through the client: 32 bytes or more, the same on every instance that may get the answer. */
  key: string | Uint8Array;
  /** Who is asking, and in which workspace. An answer given as someone else, or in another workspace, doesn't count. */
  principal: string;
}

type Args = Record<string, unknown>;
interface Form {
  /** What will happen, as a question, then any detail worth a line of its own. */
  lines: string[];
  /** What the person is agreeing to. If it changes while the form is open, the form is shown again. */
  facts: unknown;
}

// --- Words ---

const MAX_NAMED = 3;
const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
const people = (n: number) => count(n, "person", "people");
/** Names and emails come from leads and the web: kept to one short line, so they can't pass for the form's own text. */
function short(text: string, max = 80): string {
  const flat = text.replace(/[\s\p{Cc}\p{Cf}]+/gu, " ").trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
}
const named = (list: string[]) => {
  const rest = list.length - MAX_NAMED;
  return list.slice(0, MAX_NAMED).map((s) => short(s)).join(", ") + (rest > 0 ? ` and ${rest} more` : "");
};

/**
 * The day and hours a sequence can first send, e.g. "tomorrow 9:00-17:00 (Europe/Madrid)". It sends on weekdays inside
 * its window (core/sending/window.ts, which this package can't import). Null when the window never opens.
 */
export function firstWindow(seq: { timezone: string; windowStartHour: number; windowEndHour: number }, now = new Date()): string | null {
  const format = new Intl.DateTimeFormat("en-GB", { timeZone: seq.timezone, weekday: "long", hour: "numeric", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit" });
  const local = (at: Date) => {
    const p = Object.fromEntries(format.formatToParts(at).map(({ type, value }) => [type, value]));
    return { weekday: p.weekday!, hour: Number(p.hour), day: Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day)) / 86_400_000 };
  };
  const today = local(now).day;
  for (let i = 0; i < 8 * 24 * 4; i++) {
    const at = local(new Date(now.getTime() + i * 15 * 60_000));
    if (at.weekday === "Saturday" || at.weekday === "Sunday" || at.hour < seq.windowStartHour || at.hour >= seq.windowEndHour) continue;
    const day = at.day === today ? "today" : at.day === today + 1 ? "tomorrow" : at.weekday;
    return `${day} ${seq.windowStartHour}:00-${seq.windowEndHour}:00 (${seq.timezone})`;
  }
  return null;
}

// --- What each guarded call will do ---
// Null means there is nothing to ask: the call does nothing, is refused for its arguments, or emails only the user.

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

async function startSequence(c: MeerkoClient, args: Args): Promise<Form | null> {
  const id = str(args.sequence_id);
  if (!id) return null;
  const [seq, stats, pool, mode] = await Promise.all([c.getSequence(id), c.sequenceStats(id), c.sequencePool(id), c.getSendingMode()]);
  if (seq.status === "active") return null;
  const from = pool.mailboxes.filter((m) => m.status === "active");
  if (!from.length) return null; // Meerko refuses to start it, and says why.
  const resumed = stats.emailsSent > 0;
  const when = firstWindow(seq);
  const held = from.filter((m) => m.held).map((m) => m.email);
  return {
    lines: [
      `${resumed ? "Resume" : "Start"} sequence "${short(seq.name)}": ${people(stats.remaining)}` +
        `${when ? `, ${resumed ? "next" : "first"} emails ${when} at the earliest` : ""}, from ${named(from.map((m) => m.email))}?`,
      ...(stats.remaining === 0 ? ["Nobody is waiting in it now. People enrolled later will be emailed."] : []),
      ...(held.length ? [`On hold, so not sending: ${named(held)}.`] : []),
      ...(mode.sequence_emails === "approve" ? ["Each email still waits for your approval before it goes."] : []),
    ],
    facts: [id, seq.name, seq.steps, seq.timezone, seq.windowStartHour, seq.windowEndHour, stats.remaining, from.map((m) => [m.email, m.held]), mode.sequence_emails],
  };
}

/** The most pending emails the API lists in one call. */
const PENDING_LIMIT = 200;

async function approveEmails(c: MeerkoClient, args: Args): Promise<Form | null> {
  const draftId = str(args.draft_id);
  const sequenceId = str(args.sequence_id);
  const ids = Array.isArray(args.enrollment_ids) ? [...new Set(args.enrollment_ids as string[])] : [];
  if (draftId) {
    if (ids.length || sequenceId) return null;
    const draft = await pendingDraft(c, draftId);
    const edited = str(args.body)?.trim() ? str(args.body)! : undefined;
    const body = edited ?? draft.body;
    return { lines: [`Send this reply to ${short(draft.to)} now?`, `"${short(body, 300)}"`], facts: [draftId, draft.to, body] };
  }
  if (!ids.length && !sequenceId) return null;
  const [page, stats] = await Promise.all([c.pendingEmails({ sequenceId, limit: PENDING_LIMIT, asOf: str(args.as_of) }), sequenceId ? c.sequenceStats(sequenceId) : null]);
  const listed = page.emails;
  const emails = ids.length ? listed.filter((e) => ids.includes(e.enrollment_id)) : listed;
  // The list stops at 200 (its total doesn't), and leaves out paused sequences and workspaces that send on their own,
  // whose emails can be approved all the same. Then the form says the most it can be.
  const exact = ids.length ? emails.length === ids.length : page.total > 0;
  const cap = typeof args.total === "number" ? args.total : Infinity;
  const most = exact ? (ids.length ? emails.length : Math.min(page.total, cap)) : Math.min(ids.length || Infinity, stats?.remaining ?? Infinity);
  if (most === 0) return null;
  const names = stats ? [stats.name] : [...new Set(emails.map((e) => e.sequence_name))];
  return {
    lines: [
      `Approve the next email to ${exact ? "" : "up to "}${people(most)}${names.length ? ` in ${names.length === 1 ? "sequence" : "sequences"} ${named(names.map((n) => `"${short(n)}"`))}` : ""}?`,
      ...(emails.length ? [`To: ${named(emails.map((e) => e.to))}${!exact && emails.length <= MAX_NAMED ? " and others" : ""}.`] : []),
      "Each goes when it's due, inside the sequence's send window.",
    ],
    facts: [sequenceId ?? null, [...ids].sort(), exact, most, emails.map((e) => [e.enrollment_id, e.step, e.to, e.subject, e.body])],
  };
}

async function testEmail(c: MeerkoClient, args: Args): Promise<Form | null> {
  const [id, to] = [str(args.mailbox_id), str(args.to)];
  if (!id || !to) return null;
  const [me, mailboxes] = await Promise.all([c.me(), c.listMailboxes()]);
  const mailbox = mailboxes.find((m) => m.id === id);
  // An API key belongs to no person, so there only the mailbox writing to itself is known to be the user's own.
  const own = [me.user?.email, mailbox?.email].map((e) => e?.toLowerCase());
  if (own.includes(to.trim().toLowerCase())) return null;
  return { lines: [`Send a test email to ${short(to)} now${mailbox ? `, from ${short(mailbox.email)}` : ""}?`], facts: [id, to] };
}

async function pendingDraft(c: MeerkoClient, id: string) {
  const draft = (await c.listDrafts()).find((d) => d.id === id);
  if (!draft) throw new Error(`No pending draft ${id}`);
  return draft;
}

async function deleteData(c: MeerkoClient, args: Args): Promise<Form | null> {
  const [tableId, sequenceId, draftId] = [str(args.table_id), str(args.sequence_id), str(args.draft_id)];
  const stillSending = (names: string[]) => new Error(`Pause ${names.map((n) => `"${n}"`).join(", ")} first: still sending.`);
  if (args.kind === "table" && tableId) {
    // The pipeline counts the rows there are now, whatever the API's version.
    const [table, { total }, all] = await Promise.all([c.getTable(tableId), c.pipeline(tableId), c.listSequences()]);
    const sequences = all.filter((s) => s.tableId === tableId);
    const active = sequences.filter((s) => s.status === "active");
    if (active.length) throw stillSending(active.map((s) => s.name));
    return {
      lines: [
        `Delete table "${short(table.name)}" for good, with its ${count(total, "row")}?`,
        ...(sequences.length ? [`Also deleted: ${count(sequences.length, "sequence")} (${named(sequences.map((s) => s.name))}).`] : []),
      ],
      facts: ["table", tableId, table.name, total, sequences.map((s) => s.id).sort()],
    };
  }
  if (args.kind === "rows" && tableId && Array.isArray(args.row_ids) && args.row_ids.length) {
    const ids = [...new Set(args.row_ids as string[])];
    // The names help to see it's the right leads; one that can't be read is only counted.
    const [table, ...leads] = await Promise.all([c.getTable(tableId), ...ids.slice(0, MAX_NAMED).map((id) => c.getLead(tableId, id).catch(() => null))]);
    const names = leads.flatMap((l) => {
      const { first_name, last_name, email, company } = l?.row.data ?? {};
      return str([first_name, last_name].filter(Boolean).join(" ")) ?? str(email) ?? str(company) ?? [];
    });
    return {
      lines: [
        `Delete ${count(ids.length, "row")} from table "${short(table.name)}" for good?`,
        ...(names.length ? [`${names.map((n) => short(n)).join(", ")}${ids.length > names.length ? ` and ${ids.length - names.length} more` : ""}.`] : []),
        "Sequences stop for anyone deleted.",
      ],
      facts: ["rows", tableId, ids.sort()],
    };
  }
  if (args.kind === "sequence" && sequenceId) {
    const stats = await c.sequenceStats(sequenceId);
    if (stats.status === "active") throw stillSending([stats.name]);
    return { lines: [`Delete sequence "${short(stats.name)}" for good, with its ${count(stats.enrolled, "enrollment")}?`], facts: ["sequence", sequenceId, stats.name, stats.enrolled] };
  }
  if (args.kind === "draft" && draftId) {
    const draft = await pendingDraft(c, draftId);
    return { lines: [`Delete the reply drafted for ${short(draft.to)}?`, `"${short(draft.body, 300)}"`], facts: ["draft", draftId, draft.body] };
  }
  return null;
}

const GUARDED: Record<string, { form: (c: MeerkoClient, args: Args) => Promise<Form | null>; outcome: string }> = {
  start_sequence: { form: startSequence, outcome: "Nothing was started or sent" },
  approve_emails: { form: approveEmails, outcome: "Nothing was approved or sent" },
  send_test_email: { form: testEmail, outcome: "Nothing was sent" },
  delete_data: { form: deleteData, outcome: "Nothing was deleted" },
};

// --- The round trip ---

/** Whether the client behind this call shows forms: declared on the request itself on 2026-07-28, at `initialize` before. */
function showsForms(ctx: ServerContext, server: McpServer): boolean {
  type Capabilities = ReturnType<typeof server.server.getClientCapabilities>;
  const onRequest = (ctx.mcpReq.envelope as Record<string, unknown> | undefined)?.[CLIENT_CAPABILITIES_META_KEY] as Capabilities;
  const elicitation = (onRequest ?? server.server.getClientCapabilities())?.elicitation;
  // A bare `elicitation: {}` means forms; `{ url: {} }` alone means links only.
  return !!elicitation && (elicitation.form !== undefined || elicitation.url === undefined);
}

/**
 * The guard createServer puts in front of the tools that send or delete, and the server option that checks the state
 * coming back. `server` is a getter: the option is needed to make the server the guard then reads.
 */
export function confirmForm(opts: ConfirmOptions, server: () => McpServer): { guard: ToolGuard; requestState: NonNullable<ServerOptions["requestState"]> } {
  const codec = createRequestStateCodec<{ agreed: string }>({ key: opts.key, ttlSeconds: TTL_SECONDS, bind: () => opts.principal });
  const guard: ToolGuard = {
    tools: Object.keys(GUARDED),
    async ask(tool, args, extra, client) {
      const ctx = extra as ServerContext;
      const { form: describe, outcome } = GUARDED[tool]!;
      if (!showsForms(ctx, server())) return undefined;
      const answer = inputResponse(ctx.mcpReq.inputResponses, FORM_KEY);
      if (answer.kind === "elicit" && answer.action !== "accept") {
        return { content: [{ type: "text", text: JSON.stringify({ done: false, declined: true, message: `The user said no in Meerko's confirmation form. ${outcome}.` }, null, 2) }] };
      }
      const form = await describe(client, args);
      if (!form) return undefined;
      const agreed = createHash("sha256").update(JSON.stringify([tool, form.facts])).digest("base64url");
      if (answer.kind === "elicit" && ctx.mcpReq.requestState<{ agreed?: string }>()?.agreed === agreed) return undefined;
      return inputRequired({
        inputRequests: {
          // No fields: the client's own accept and decline buttons are the answer.
          [FORM_KEY]: inputRequired.elicit({ message: form.lines.join("\n"), requestedSchema: { type: "object", properties: {} } }),
        },
        requestState: await codec.mint({ agreed }, ctx),
      });
    },
  };
  // State that is forged, expired or someone else's agrees to nothing, so the form is shown again.
  return { guard, requestState: { verify: (state, ctx) => codec.verify(state, ctx).catch(() => ({})) } };
}
