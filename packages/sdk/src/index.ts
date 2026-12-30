import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { MailServers, ReplyIntent, Stage } from "./constants.ts";

export * from "./constants.ts";

export type ColumnType = "text" | "number" | "email" | "url" | "boolean" | "json";
/** The connecting app's logo on the OAuth consent page. */
export type OAuthClientLogo =
  | { type: "known"; app: "claude" | "openai" | "cursor" | "gemini" | "windsurf" | "muse" | "meerko_cli" }
  | { type: "image"; data_url: string }
  | null;
export interface Column { key: string; name: string; type: ColumnType; prompt?: string }
export interface PendingCells {
  column: string;
  prompt: string;
  remaining: number;
  rows: { id: string; instruction: string; data: Record<string, unknown> }[];
}
export interface Table { id: string; name: string; columns: Column[]; rowCount: number; createdAt: string }
/** How well a lead fits the workspace's ideal customer profile: a 0-100 score from rules, plus the agent's adjustment. */
export interface IcpFit {
  score: number | null;
  base: number | null;
  checks: { criterion: "industry" | "headcount" | "country" | "title" | "keywords" | "exclude"; matched: boolean; detail: string }[];
  adjust: number | null;
  note: string | null;
  /** One line on why: the agent's note, else what matched and what didn't. */
  reason: string | null;
}
export interface Row { id: string; data: Record<string, unknown>; stage: Stage; stageChangedAt: string | null; createdAt: string; icp?: IcpFit }
/** One lead with its history: the sequences it's in and every email to or from it, oldest first. */
export interface Lead {
  row: Row;
  sequences: {
    sequenceId: string;
    sequenceName: string;
    state: "active" | "completed" | "replied" | "unsubscribed" | "bounced" | "stopped" | "failed";
    stepsSent: number;
    nextSendAt: string | null;
    email: string;
  }[];
  emails: {
    id: string;
    /** out: sent to the lead; in: their reply. */
    direction: "in" | "out";
    step: number | null;
    from: string;
    to: string;
    subject: string | null;
    body: string;
    intent: string | null;
    sentAt: string;
    sequenceName: string | null;
  }[];
}

/** Who a brand sells to. Every lead is scored against it. */
export interface Icp {
  summary?: string;
  industries?: string[];
  countries?: string[];
  headcount?: { min?: number; max?: number };
  titles?: string[];
  keywords?: string[];
  exclude?: string[];
}

export type LeadKind = "people" | "companies";
/** Icypeas filters, e.g. { currentJobTitle: { include: ["CTO"] }, "currentCompany.headcount": { ">=": 20 } }. */
export type LeadQuery = Record<string, Record<string, unknown>>;
/** How one location value of a search was read. */
export interface LocationCheck {
  value: string;
  /** The alpha-2 code it names ("Spain", "España" and "ES" are all ES); null when it isn't a country, so it's matched as text. */
  country: string | null;
  /** When `country` is null: the country the value is a likely typo of. */
  suggestion?: string;
}
export interface CountResult {
  total: number;
  locations: LocationCheck[];
}
export interface SearchResult {
  /** Null when nothing matched and no table was named, so none was made. */
  tableId: string | null;
  tableName: string | null;
  total: number;
  inserted: number;
  addedColumns: Column[];
  locations: LocationCheck[];
}

export type EnrichField = "email" | "email_verification" | "phone";
export interface EnrichInput {
  fields?: EnrichField[];
  filter?: Record<string, unknown>;
  row_ids?: string[];
  min_icp_score?: number;
  limit?: number;
  overwrite?: boolean;
}

/** What an enrichRows call would cost, before making it. Without credits (`enabled: false`) the prices are 0. */
export interface EnrichCost {
  enabled: boolean;
  /** Leads the call would look something up for. */
  leads: number;
  /** Rows it would pass over, at no charge, because they lack what the lookup needs. */
  missingInput: number;
  /** Rows still waiting for a result, this call's included. */
  remaining: number;
  /** Credits per result found, for the fields asked for. Misses are free. */
  prices: Partial<Record<EnrichField, number>>;
  maxCredits: number;
  balance?: number;
  /** How many of `leads` the balance covers, if everything is found. */
  leadsCovered?: number;
  /** Where credits are bought: only on Meerko Cloud, when the balance is under `maxCredits`. */
  buy_url?: string;
}

export interface EnrichResult {
  processed: number;
  found: Record<EnrichField, number>;
  notFound: number;
  errors: number;
  firstError?: string;
  creditsSpent: number;
  /** Lookups not made, at no charge, because the row lacks what they need. Older servers leave it out, like the next two. */
  missingInput?: number;
  /** Emails, verifications and phones an overwrite left alone, at no charge, because they were found in the last 15 minutes. */
  recentlyFound?: number;
  /** Rows skipped, at no charge, because another call was enriching them. Servers from before it existed leave it out. */
  inProgress?: number;
  remaining: number;
  stoppedReason?: "insufficient_credits";
  balance?: number;
  /** Where a person buys credits: only on Meerko Cloud, when it stopped for credits. */
  buy_url?: string;
}

export interface Me {
  user: { id: string; email: string; name: string | null; role: string } | null;
  workspace: { id: string; name: string };
}

/** The AIs the onboarding asks about ("Which AI do you use?"). */
export const SIGNUP_AGENTS = ["claude", "chatgpt", "gemini", "claude_code", "codex", "cursor", "grok", "other", "none"] as const;
export type SignupAgent = (typeof SIGNUP_AGENTS)[number];
/** "Where did you find us?": kept as the person's sign-up source. */
export const FOUND_VIA = ["google", "ai_recommended", "claude_directory", "github", "tools_directory", "hacker_news", "reddit", "linkedin", "x", "youtube", "friend", "other"] as const;
export type FoundVia = (typeof FOUND_VIA)[number];

/** The five getting-started steps, in the order they're asked for. */
export const ONBOARDING_STEPS = ["connect_ai", "find_leads", "find_emails", "connect_mailbox", "start_sequence"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** Getting started: each step ticked from the workspace's data, and the one to do now (null when there's none). */
export interface Onboarding {
  steps: { id: OnboardingStep; done: boolean }[];
  next_step: OnboardingStep | null;
  done_count: number;
  credits_low: boolean;
  /** What the steps are ticked from, plus `icp_set` (who the workspace sells to), which no step stands on. */
  milestones: Record<"icp_set" | "ai_client_connected" | "leads_found" | "emails_found" | "mailbox_connected" | "sequence_started", boolean>;
  /** Where a person buys credits: only on Meerko Cloud, when `credits_low`. */
  buy_url?: string;
}

/** A workspace is a brand. `role` is null for an API key, which belongs to the workspace rather than a person. */
export interface Workspace {
  id: string;
  name: string;
  role: "owner" | "member" | null;
}

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  /** `replies`: may only read replies and save drafts. */
  scope: "full" | "replies";
  lastUsedAt: string | null;
  createdAt: string;
}

export type ApprovalMode = "approve" | "auto";
export interface SendingMode {
  sequence_emails: ApprovalMode;
  reply_drafts: ApprovalMode;
}

/** A sequence email waiting for a person to approve it, as the lead will get it. */
export interface PendingEmail {
  enrollment_id: string;
  sequence_id: string;
  sequence_name: string;
  to: string;
  /** 1 is the first email, 2 the first follow-up… */
  step: number;
  subject: string;
  body: string;
  send_at: string | null;
  /** Its text was edited for this person. Missing from an older API. */
  edited?: boolean;
  /** Names the text as it was read, the sequence's and this email's: approveEmails and editEmail take it back, and touch no other text. Missing from an older API. */
  text_version?: string;
}

export interface PendingEmails {
  emails: PendingEmail[];
  /** Everything waiting, also past the ones in `emails`. */
  total: number;
  /** When this was read: approveEmails takes it back with `total`. Null from an API that doesn't say it yet. */
  as_of: string | null;
}

export interface ApproveEmails {
  emails?: Pick<PendingEmail, "enrollment_id" | "step" | "text_version">[];
  enrollmentIds?: string[];
  sequenceId?: string;
  asOf?: string;
  total?: number;
  /** With enrollmentIds or sequenceId: the `text_version` of the emails that were read. */
  textVersion?: string;
}

export interface EditEmail {
  /** The email's step and text_version in the pending list: one that changed since isn't edited (409). */
  step: number;
  text_version: string;
  /** Only for step 1: a follow-up keeps the subject of its thread. */
  subject?: string;
  /** Sent as it is: placeholders aren't filled in. */
  body: string;
}

/** What "Don't send", and undoing it, answer. `stopped`: this person gets no more emails from the sequence. */
export interface RefusedEmail {
  enrollment_id: string;
  to: string;
  stopped: boolean;
}

/** An active sequence is "sending" only when some email can go out. */
export type SequenceActivity = "draft" | "paused" | "sending" | "waiting_approval" | "mailbox_paused" | "mailbox_lost" | "nothing_to_send";

export interface EnrollResult {
  enrolled: number;
  /** How many more could be added: call again for them. */
  left: number;
  /** Rows not added, by reason. `duplicate`: the address is already in the sequence on another row. */
  skipped: Record<string, number>;
  /** People added all the same who are still in another sequence (`in_other_sequence`) or replied to one (`answered_before`). */
  notices: Record<string, number>;
  byMailbox: Record<string, number>;
}

/** The daily email of replies waiting. Workspace owners get it unless they turn it off. */
export interface Digest {
  eligible: boolean;
  enabled: boolean;
  last_sent_at: string | null;
}

export const ROUTINE_TRIGGERS = ["own_scheduler", "claude_routine", "chatgpt_events", "webhook"] as const;
export type RoutineTrigger = (typeof ROUTINE_TRIGGERS)[number];
export type RoutineWhen = "replies" | "schedule";

/** On ISO weekdays (1 = Monday … 7 = Sunday) at HH:MM in an IANA zone. */
export interface RoutineCadence {
  days: number[];
  time: string;
  timezone: string;
}

export interface RoutineRun {
  id: string;
  dueAt: string | null;
  /** `schedule`, `replies`, `manual` (Run it now) or `ai` (started by the AI itself). */
  reason: string;
  outcome: "firing" | "fired" | "fire_failed" | "ran" | "missed" | "no_callback";
  firedAt: string | null;
  startedAt: string | null;
  httpStatus: number | null;
  error: string | null;
  replies: number | null;
  sessionUrl: string | null;
  createdAt: string;
}

/** An Autopilot routine: a brief your own AI follows, started by new replies or on a schedule. Secrets are never returned. */
export interface Routine {
  id: string;
  name: string;
  brief: string;
  when: RoutineWhen;
  cadence: RoutineCadence | null;
  /** In words: "Weekdays at 09:00 (Europe/Madrid)". */
  schedule: string;
  status: "active" | "paused";
  statusReason: string | null;
  trigger: RoutineTrigger;
  triggerUrl: string | null;
  secretLast4: string | null;
  needsSetup: boolean;
  nextDueAt: string | null;
  lastFiredAt: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
  runs: RoutineRun[];
  setup: { howItRuns: string; prompt?: string; setupPrompt?: string; steps?: { client: string; text: string }[] };
}

export interface RoutineStart {
  run_id: string;
  routine: { id: string; name: string; when: RoutineWhen; schedule: string };
  brief: string;
  instructions: string;
}

/** The CRM contacted leads are pushed to. The token itself is never returned. */
export interface CrmConnection {
  provider: "hubspot" | "attio";
  last4: string;
  accountName: string | null;
  /** On: leads go to the CRM once Meerko has contacted them, and again when their stage changes. */
  autoSync: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
  createdAt: string;
}

export interface CrmSyncResult {
  provider: "hubspot" | "attio";
  synced: number;
  /** Rows without a usable email: CRMs match contacts by email. */
  skipped: number;
  failed: number;
  /** Rows still waiting; call again to continue. */
  remaining: number;
  errors: string[];
}

/** Where Meerko posts new replies and drafts in Slack: the Meerko Slack app (with buttons) or a pasted webhook. */
export interface SlackConnection {
  kind: "app" | "webhook";
  teamName: string | null;
  channelName: string | null;
  enabled: boolean;
  lastPostedAt: string | null;
  lastError: string | null;
  createdAt: string;
}

export interface Mailbox {
  id: string;
  /**
   * `gmail`: connected through Google's consent screen (Gmail API). `gmail_imap`: Gmail with an app password.
   * `imap`: any other provider over IMAP and SMTP, with its `servers`. `outlook`: Microsoft Graph, signed in with Microsoft.
   */
  provider: "gmail" | "gmail_imap" | "imap" | "outlook";
  email: string;
  /** The account it signs in as, when that isn't `email` (an alias, or a provider's own user name). */
  login: string | null;
  servers: MailServers | null;
  displayName: string | null;
  dailyLimit: number;
  /** Set while a new mailbox ramps up to its daily limit. */
  rampStartedAt: string | null;
  /** What it may send in the next 24 hours: lower than dailyLimit while ramping. */
  effectiveLimit: number;
  /** Day of the ramp (1-based), or null when not ramping. */
  rampDay: number | null;
  status: "active" | "error";
  lastError: string | null;
  /** Set while Meerko holds the mailbox for too many bounces or spam rejections: it sends nothing until resumed. */
  heldAt: string | null;
  holdReason: "bounces" | "rejections" | null;
  /** What tripped the hold, in words. */
  holdDetail: string | null;
  createdAt: string;
}

export type MailboxAssignment = "capacity" | "even";

/** SPF, DKIM and DMARC for a sending domain. "managed": consumer Gmail, handled by Google. */
export interface DomainHealth {
  domain: string;
  spf: "pass" | "missing" | "managed";
  /** "unconfirmed": no key under the names common mail providers use. DNS can't list the others, so it may still be set up. */
  dkim: "pass" | "unconfirmed" | "managed";
  dmarc: "pass" | "missing" | "managed";
  /** When DKIM is unconfirmed: why, and how to check it. */
  dkimNote: string | null;
}

/** A sequence's mailboxes with today's sending, for the pool panel. */
export interface SequencePool {
  assignment: MailboxAssignment;
  sentToday: number;
  capacityToday: number;
  mailboxes: {
    id: string;
    email: string;
    displayName: string | null;
    status: "active" | "error";
    /** Paused by Meerko for bounces or spam rejections (see Mailbox.heldAt). */
    held: boolean;
    dailyLimit: number;
    effectiveLimit: number;
    rampDay: number | null;
    sentToday: number;
    leads: number;
  }[];
}

export interface SequenceStep {
  subject?: string | null;
  body: string;
  /** Days after the previous step; ignored for the first. Default 3. */
  delay_days?: number;
}
export interface SequenceInput {
  name: string;
  /** The mailbox pool: each lead gets one of these and keeps it for every step. */
  mailbox_ids: string[];
  /** How new leads are spread over the pool (default "capacity"). */
  assignment?: MailboxAssignment;
  steps: SequenceStep[];
  timezone?: string;
  window_start_hour?: number;
  window_end_hour?: number;
}
/** What to change in a sequence. `steps_version`: the sequence's stepsVersion as it was read; steps that changed since aren't saved over (409). */
export type SequencePatch = Partial<SequenceInput> & { steps_version?: string };
export interface Sequence {
  id: string;
  name: string;
  status: "draft" | "active" | "paused";
  tableId: string;
  mailboxIds: string[];
  assignment: MailboxAssignment;
  timezone: string;
  windowStartHour: number;
  windowEndHour: number;
  steps: { position: number; delayDays: number; subject: string | null; body: string }[];
  /** Names these steps, to send back as `steps_version`. Missing from an older API. */
  stepsVersion?: string;
}

/** One email in a conversation, oldest first. `step` is set for sequence emails (0 = the first). */
export interface ThreadMessage {
  id: string;
  direction: "in" | "out";
  step: number | null;
  subject: string | null;
  body: string;
  sentAt: string;
}

export interface Reply {
  id: string;
  from: string;
  subject: string | null;
  body: string;
  intent: string | null;
  receivedAt: string;
  handledAt: string | null;
  sequenceId: string | null;
  sequenceName: string | null;
  row: Record<string, unknown> | null;
  thread: ThreadMessage[];
}

export interface RepliesPage {
  replies: Reply[];
  /** Pass as `before` for the next, older page. Null on the last one. */
  next: string | null;
  /** How many conversations match in all, on every page. */
  conversations: number;
}

export interface ListRepliesOptions {
  sequenceId?: string;
  intent?: string;
  unclassified?: boolean;
  includeAutomatic?: boolean;
  /** Only out-of-office, bounces and unsubscribes. */
  automatic?: boolean;
  /** Replies from people, classified or not, until they're answered or marked as handled. */
  needsYou?: boolean;
  /** A reply's id: only older replies. */
  before?: string;
  limit?: number;
}

export interface Draft {
  id: string;
  body: string;
  status: "pending" | "sent" | "discarded";
  updatedAt: string;
  replyId: string;
  to: string;
  replySubject: string | null;
  replyBody: string;
  intent: string | null;
  row: Record<string, unknown> | null;
  thread: ThreadMessage[];
}

export interface ConnectedApp {
  id: string;
  name: string;
  userEmail: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface MeerkoConfig {
  apiUrl: string;
  apiKey: string;
  /** Overrides fetch, e.g. so the API's hosted MCP endpoint can call itself in-process. */
  fetch?: typeof fetch;
  /** Gets a fresh access token when the API answers 401 (OAuth sign-in); null if it can't. */
  refresh?: (usedToken: string) => Promise<string | null>;
}

/** ~/.meerko/config.json: an API key, or the tokens from `meerko login` in the browser. */
export interface StoredConfig {
  apiUrl?: string;
  apiKey?: string;
  oauth?: { clientId: string; accessToken: string; refreshToken: string };
  /** When the CLI showed its one-time "star the repo" note; it never shows again after this. */
  starPromptShownAt?: string;
}

export function readStoredConfig(): StoredConfig {
  try {
    return JSON.parse(readFileSync(CONFIG_PATH, "utf8"));
  } catch {
    return {};
  }
}

export function writeStoredConfig(config: StoredConfig) {
  mkdirSync(dirname(CONFIG_PATH), { recursive: true });
  writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), { mode: 0o600 });
}

/**
 * Trades the stored refresh token for new tokens and saves them. Another process (the CLI and the MCP
 * server share the file) may have refreshed first, in which case its token is used.
 */
async function refreshStored(apiUrl: string, usedToken: string): Promise<string | null> {
  const stored = readStoredConfig();
  if (!stored.oauth) return null;
  if (stored.oauth.accessToken !== usedToken) return stored.oauth.accessToken;
  const res = await fetch(new URL("/oauth/token", apiUrl), {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: stored.oauth.refreshToken, client_id: stored.oauth.clientId }),
  });
  if (!res.ok) return null;
  const tokens = (await res.json()) as { access_token: string; refresh_token: string };
  writeStoredConfig({ ...stored, oauth: { ...stored.oauth, accessToken: tokens.access_token, refreshToken: tokens.refresh_token } });
  return tokens.access_token;
}

export const CONFIG_PATH = join(homedir(), ".meerko", "config.json");
export const DEFAULT_API_URL = "http://localhost:8787";

/** Env vars win over ~/.meerko/config.json, so agents can be configured without a login step. */
export function loadConfig(): Partial<MeerkoConfig> & { oauth?: boolean } {
  const file = readStoredConfig();
  const apiUrl = process.env.MEERKO_API_URL ?? file.apiUrl ?? DEFAULT_API_URL;
  if (process.env.MEERKO_API_KEY) return { apiUrl, apiKey: process.env.MEERKO_API_KEY };
  return { apiUrl, apiKey: file.apiKey ?? file.oauth?.accessToken, oauth: !file.apiKey && !!file.oauth };
}

export class MeerkoApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export type Billing =
  | { enabled: false }
  | {
      enabled: true;
      plan: "free" | "pro";
      /** Stripe's subscription status (`active`, `past_due`, `canceled`…); null without a subscription. */
      status: string | null;
      current_period_end: string | null;
      cancel_at_period_end: boolean;
      /** Whether there's a Stripe customer, i.e. anything for the billing portal to show. */
      has_customer: boolean;
      balance: number;
      pro_monthly_credits: number;
      /** Credits in one top-up pack. */
      credit_pack: number;
      /** How the current Pro subscription is billed; null on Free. */
      interval: "month" | "year" | null;
      /** Pro in US dollars; `year` is null where annual Pro isn't sold. */
      prices: { month: number; year: number | null };
    };

export class MeerkoClient {
  /** Set once by the CLI and the stdio MCP server, so the API can tell their calls from a script's. Never by scripts. */
  static channel: "cli" | "mcp" | undefined;

  constructor(private config: MeerkoConfig) {}

  static fromEnv(): MeerkoClient {
    const { apiUrl, apiKey, oauth } = loadConfig();
    if (!apiKey) throw new Error("Not logged in. Run `meerko login`, or set MEERKO_API_KEY.");
    return new MeerkoClient({ apiUrl: apiUrl!, apiKey, refresh: oauth ? (used) => refreshStored(apiUrl!, used) : undefined });
  }

  private request<T>(method: string, path: string, body?: unknown): Promise<T> {
    return this.call<T>(method, `/v1${path}`, body);
  }

  private async call<T>(method: string, path: string, body?: unknown, retried = false): Promise<T> {
    const res = await (this.config.fetch ?? fetch)(new URL(path, this.config.apiUrl), {
      method,
      headers: { authorization: `Bearer ${this.config.apiKey}`, "content-type": "application/json", ...(MeerkoClient.channel ? { "x-meerko-channel": MeerkoClient.channel } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    // OAuth access tokens last an hour; refresh once and retry.
    if (res.status === 401 && this.config.refresh && !retried) {
      const token = await this.config.refresh(this.config.apiKey);
      if (token) {
        this.config = { ...this.config, apiKey: token };
        return this.call<T>(method, path, body, true);
      }
      throw new MeerkoApiError(401, "Your Meerko sign-in expired. Run `meerko login` again.");
    }
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) throw new MeerkoApiError(res.status, json.error ?? res.statusText);
    return json as T;
  }

  /** Whether the server offers "Sign in with Google", and whether anyone can sign up (public; no key needed). */
  authConfig() {
    return this.call<{ google: boolean; email?: boolean; signup: "open" | "invite" }>("GET", "/auth/config");
  }

  /** Reads a public website's home page (title, description, headings, text), for working out who it sells to. Free. */
  readWebsite(url: string) {
    return this.request<{ url: string; title: string | null; description: string | null; headings: string[]; text: string; truncated: boolean }>("POST", "/websites/read", { url });
  }

  /** The workspace's ideal customer profile, or null. */
  getIcp() {
    return this.request<{ icp: Icp | null }>("GET", "/icp").then((r) => r.icp);
  }

  /** Replaces the ideal customer profile; every lead is rescored against it. */
  setIcp(icp: Icp) {
    return this.request<{ icp: Icp }>("PUT", "/icp", icp).then((r) => r.icp);
  }

  clearIcp() {
    return this.request<{ cleared: boolean }>("DELETE", "/icp");
  }

  /** Moves rows' ICP scores by up to ±30 with a reason; `adjust: null` clears it. */
  reviewIcpFit(tableId: string, rows: { row_id: string; adjust: number | null; note?: string }[]) {
    return this.request<{ updated: number }>("POST", `/tables/${tableId}/icp-review`, { rows });
  }

  /** Emails a sign-in link to `email` (public; the server needs MEERKO_SMTP_URL). `source` is the visit's attribution. */
  requestEmailSignIn(email: string, source?: Record<string, string>) {
    return this.call<void>("POST", "/auth/email/start", { email, source });
  }

  /** Uses the token from a sign-in link and returns a session token, once (public). */
  verifyEmailSignIn(token: string) {
    return this.call<{ token: string; expires_at: string; new_user?: boolean }>("POST", "/auth/email/verify", { token });
  }

  /**
   * Uses a directory reviewer's sign-in link and returns a session token (public). `from` is the visitor's
   * X-Forwarded-For and user agent, for the server's per-IP limit and its log.
   */
  reviewerSignIn(token: string, from: { forwardedFor?: string | null; userAgent?: string | null } = {}) {
    return this.call<{ token: string; expires_at: string }>("POST", "/auth/reviewer-link", { token, forwarded_for: from.forwardedFor, user_agent: from.userAgent });
  }

  /** Trades the one-time code from the Google sign-in callback for a session token (public; no key needed). */
  exchangeAuthCode(code: string) {
    return this.call<{ token: string; expires_at: string }>("POST", "/auth/exchange", { code });
  }

  /** Ends the dashboard session this client was built with. */
  logout() {
    return this.call<void>("POST", "/auth/logout");
  }

  /** The workspace this key or session acts on, and the signed-in person (null for API keys). */
  me() {
    return this.request<Me>("GET", "/me");
  }

  /** Getting started: which of the five steps to a first sequence are done, and which is next. */
  getOnboarding() {
    return this.request<Onboarding>("GET", "/onboarding");
  }

  /** Your workspaces (brands), with the one this credential acts on marked `current`. An API key sees only its own. */
  listWorkspaces() {
    return this.request<{ workspaces: (Workspace & { current: boolean })[] }>("GET", "/workspaces").then((r) => r.workspaces);
  }

  /** A new workspace sharing the plan and credits of the ones you own. Doesn't switch to it. Not for API keys. */
  createWorkspace(name: string) {
    return this.request<{ workspace: Workspace }>("POST", "/workspaces", { name }).then((r) => r.workspace);
  }

  /** Owners only. */
  renameWorkspace(id: string, name: string) {
    return this.request<{ workspace: Workspace }>("PATCH", `/workspaces/${encodeURIComponent(id)}`, { name }).then((r) => r.workspace);
  }

  /** Points this session or app connection (not others) at another of your workspaces. Not for API keys. */
  switchWorkspace(workspaceId: string) {
    return this.request<{ workspace: Workspace }>("POST", "/workspaces/switch", { workspace_id: workspaceId }).then((r) => r.workspace);
  }

  /**
   * What the OAuth consent page shows for a pending authorization request (dashboard session only).
   * `client_logo` is an app whose logo the dashboard ships, the app's own image as a data: URL, or null.
   */
  describeOAuthRequest(request: string) {
    return this.request<{ client_name: string; redirect_to: string; workspace: string; client_logo: OAuthClientLogo }>("POST", "/oauth/requests/describe", { request });
  }

  /** Approves or declines an app's authorization request; returns where to send the browser next. */
  decideOAuthRequest(request: string, approve: boolean) {
    return this.request<{ redirect_to: string }>("POST", "/oauth/requests/decide", { request, approve });
  }

  /** Apps (MCP clients, the CLI) that were given access to this workspace with OAuth. */
  listConnectedApps() {
    return this.request<{ apps: ConnectedApp[] }>("GET", "/connected-apps").then((r) => r.apps);
  }

  revokeConnectedApp(id: string) {
    return this.request<void>("DELETE", `/connected-apps/${encodeURIComponent(id)}`);
  }

  listApiKeys() {
    return this.request<{ api_keys: ApiKey[] }>("GET", "/api-keys").then((r) => r.api_keys);
  }

  /** Needs a dashboard session. The returned `key` is shown once; only its prefix is kept. */
  createApiKey(name: string, scope: ApiKey["scope"] = "full") {
    return this.request<{ id: string; name: string; scope: ApiKey["scope"]; key: string }>("POST", "/api-keys", { name, scope });
  }

  /** Your own daily digest setting for this workspace (a signed-in person only). */
  getDigest() {
    return this.request<{ digest: Digest }>("GET", "/digest").then((r) => r.digest);
  }

  setDigest(enabled: boolean) {
    return this.request<{ digest: Digest }>("PUT", "/digest", { enabled }).then((r) => r.digest);
  }

  /** The optional questions asked once after sign-up; every answer may be left out. */
  saveProfile(answers: { role?: "founder" | "gtm" | "agency" | "other"; company_size?: "1" | "2-10" | "11-50" | "51-200" | "201+"; agent?: SignupAgent; agents?: SignupAgent[]; found_via?: FoundVia }) {
    return this.request<void>("POST", "/me/profile", answers);
  }

  listRoutines() {
    return this.request<{ routines: Routine[] }>("GET", "/routines").then((r) => r.routines);
  }

  getRoutine(id: string) {
    return this.request<{ routine: Routine }>("GET", `/routines/${id}`).then((r) => r.routine);
  }

  createRoutine(input: { name: string; brief: string; when: RoutineWhen; cadence?: RoutineCadence }) {
    return this.request<{ routine: Routine }>("POST", "/routines", input).then((r) => r.routine);
  }

  updateRoutine(id: string, input: { name?: string; brief?: string; when?: RoutineWhen; cadence?: RoutineCadence; status?: Routine["status"] }) {
    return this.request<{ routine: Routine }>("PATCH", `/routines/${id}`, input).then((r) => r.routine);
  }

  deleteRoutine(id: string) {
    return this.request<void>("DELETE", `/routines/${id}`);
  }

  /** Meerko starts it now. On your AI's own scheduler it isn't started (`started: false`): run `routine.setup.prompt`. */
  runRoutine(id: string) {
    return this.request<{ started: boolean; run: RoutineRun | null; error: string | null; routine: Routine }>("POST", `/routines/${id}/run`);
  }

  /** The AI's check-in at the start of a run: records it and returns the brief. */
  startRoutineRun(id: string) {
    return this.request<RoutineStart>("POST", `/routines/${id}/start`);
  }

  /** Needs a dashboard session. A webhook's signing `secret` is returned once. */
  setRoutineTrigger(id: string, input: { kind: RoutineTrigger; url?: string; token?: string }) {
    return this.request<{ routine: Routine; secret?: string }>("PUT", `/routines/${id}/trigger`, input);
  }

  /** The Slack connection, and whether this server has the Meerko Slack app (with Approve buttons) set up. */
  getSlack() {
    return this.request<{ connection: SlackConnection | null; app_available: boolean }>("GET", "/slack");
  }

  /** The Slack page that installs the Meerko app into a channel (signed-in person only). */
  slackInstallUrl() {
    return this.request<{ url: string }>("GET", "/slack/install").then((r) => r.url);
  }

  /** Connects a Slack incoming webhook: posts only, no buttons. Meerko posts a hello first to check it. */
  setSlackWebhook(url: string) {
    return this.request<{ connection: SlackConnection }>("PUT", "/slack/webhook", { url }).then((r) => r.connection);
  }

  testSlack() {
    return this.request<{ ok: boolean; error: string | null }>("POST", "/slack/test");
  }

  deleteSlack() {
    return this.request<void>("DELETE", "/slack");
  }

  getCrm() {
    return this.request<{ connection: CrmConnection | null }>("GET", "/crm").then((r) => r.connection);
  }

  /** Connects HubSpot (private app token) or Attio (API key). Checked with the CRM before it's stored. */
  connectCrm(provider: "hubspot" | "attio", token: string, opts: { autoSync?: boolean } = {}) {
    return this.request<{ connection: CrmConnection }>("PUT", "/crm", { provider, token, auto_sync: opts.autoSync }).then((r) => r.connection);
  }

  setCrmAutoSync(autoSync: boolean) {
    return this.request<{ connection: CrmConnection }>("PATCH", "/crm", { auto_sync: autoSync }).then((r) => r.connection);
  }

  deleteCrm() {
    return this.request<void>("DELETE", "/crm");
  }

  /** Pushes rows (or every row not yet pushed) to the CRM, up to 100 per call. */
  syncCrm(tableId: string, rowIds?: string[]) {
    return this.request<CrmSyncResult>("POST", `/tables/${tableId}/crm-sync`, rowIds ? { row_ids: rowIds } : {});
  }

  revokeApiKey(id: string) {
    return this.request<void>("DELETE", `/api-keys/${id}`);
  }

  listTables() {
    return this.request<{ tables: Table[] }>("GET", "/tables").then((r) => r.tables);
  }

  getTable(id: string) {
    return this.request<{ table: Table }>("GET", `/tables/${id}`).then((r) => r.table);
  }

  createTable(input: { name: string; columns?: { name: string; type?: ColumnType }[] }) {
    return this.request<{ table: Table }>("POST", "/tables", input).then((r) => r.table);
  }

  renameTable(id: string, name: string) {
    return this.request<{ table: Table }>("PATCH", `/tables/${id}`, { name }).then((r) => r.table);
  }

  /** One lead: its row, the sequences it's in, and every email sent to it or received from it. */
  getLead(tableId: string, rowId: string) {
    return this.request<Lead>("GET", `/tables/${tableId}/rows/${rowId}`);
  }

  addColumn(tableId: string, column: { name: string; type?: ColumnType; prompt?: string }) {
    return this.request<{ table: Table }>("POST", `/tables/${tableId}/columns`, column).then((r) => r.table);
  }

  insertRows(tableId: string, rows: Record<string, unknown>[]) {
    return this.request<{ inserted: number; addedColumns: Column[] }>("POST", `/tables/${tableId}/rows`, { rows });
  }

  /** Free: how many leads match, before spending credits on a search. */
  countLeads(kind: LeadKind, query: LeadQuery) {
    return this.checkLeads(kind, query).then((r) => r.total);
  }

  /** Free: how many leads match, and how each location value was read ("Spain" → ES; "Spian" isn't a country). */
  checkLeads(kind: LeadKind, query: LeadQuery) {
    return this.request<CountResult>("POST", `/search/${kind}/count`, { query });
  }

  /** Searches people or companies and writes the results into `tableId`, or a new table named `tableName`. */
  searchLeads(kind: LeadKind, input: { query: LeadQuery; limit?: number; tableId?: string; tableName?: string }) {
    return this.request<SearchResult & { creditsSpent: number; deadDomains?: number; cappedByCredits?: boolean }>("POST", `/search/${kind}`, {
      query: input.query,
      limit: input.limit,
      table_id: input.tableId,
      table_name: input.tableName,
    });
  }

  /** Finds and/or verifies emails for rows that don't have them yet. Call again while `remaining > 0`. */
  enrichRows(tableId: string, input: EnrichInput = {}) {
    return this.request<EnrichResult>("POST", `/tables/${tableId}/enrich`, input);
  }

  /** Free: what `enrichRows` with the same input would cost. `limit` can be up to 10,000 here. */
  enrichCost(tableId: string, input: EnrichInput = {}) {
    return this.request<EnrichCost>("POST", `/tables/${tableId}/enrich/cost`, input);
  }

  /**
   * How this server connects Gmail: `oauth` when Google's consent screen is on, and `url`, the dashboard page
   * where a person enters an app password (null without MEERKO_APP_URL).
   */
  mailboxConnectOptions() {
    return this.request<{ oauth: boolean; outlook: boolean; url: string | null }>("GET", "/mailboxes/connect");
  }

  /**
   * Connects a Gmail or Google Workspace inbox with a 16-letter app password (IMAP and SMTP). Gmail checks
   * the password first, so a wrong one is refused with the reason. `login` is the Google account to sign in
   * as when `email` is an alias of it.
   */
  connectGmailAppPassword(input: { email: string; password: string; login?: string; displayName?: string }) {
    return this.request<{ mailbox: Mailbox }>("POST", "/mailboxes/gmail/app-password", {
      email: input.email,
      password: input.password,
      login: input.login,
      display_name: input.displayName,
    }).then((r) => r.mailbox);
  }

  /**
   * Connects any provider's inbox over IMAP and SMTP (see MAIL_PROVIDERS for presets). The server signs in to
   * both first and refuses with the reason. Only TLS ports (IMAP 993, SMTP 465 or 587) and public servers.
   */
  connectImapMailbox(input: { email: string; password: string; servers: MailServers; login?: string; displayName?: string }) {
    return this.request<{ mailbox: Mailbox }>("POST", "/mailboxes/imap", {
      email: input.email,
      password: input.password,
      login: input.login,
      display_name: input.displayName,
      imap_host: input.servers.imap.host,
      imap_port: input.servers.imap.port,
      smtp_host: input.servers.smtp.host,
      smtp_port: input.servers.smtp.port,
    }).then((r) => r.mailbox);
  }

  /**
   * Returns a Microsoft sign-in URL for an Outlook / Microsoft 365 mailbox; it appears in listMailboxes once the
   * user approves. With `returnTo` (on the server's MEERKO_APP_URL), the browser is sent back there afterwards.
   */
  connectOutlook(loginHint?: string, returnTo?: string) {
    return this.request<{ url: string }>("POST", "/mailboxes/outlook/connect", { login_hint: loginHint, return_to: returnTo });
  }

  /**
   * Returns a Google consent URL; the mailbox appears in listMailboxes once the user approves.
   * With `returnTo` (on the server's MEERKO_APP_URL), the browser is sent back there afterwards.
   */
  connectGmail(loginHint?: string, returnTo?: string) {
    return this.request<{ url: string }>("POST", "/mailboxes/gmail/connect", { login_hint: loginHint, return_to: returnTo });
  }

  listMailboxes() {
    return this.request<{ mailboxes: Mailbox[] }>("GET", "/mailboxes").then((r) => r.mailboxes);
  }

  /** `resume: true` lifts a hold Meerko put on the mailbox (see Mailbox.heldAt). */
  updateMailbox(id: string, patch: { dailyLimit?: number; displayName?: string | null; ramp?: boolean; resume?: true }) {
    return this.request<{ mailbox: Mailbox }>("PATCH", `/mailboxes/${id}`, {
      daily_limit: patch.dailyLimit,
      display_name: patch.displayName,
      ramp: patch.ramp,
      resume: patch.resume,
    }).then((r) => r.mailbox);
  }

  /** SPF, DKIM and DMARC for every domain the workspace sends from. */
  mailboxHealth() {
    return this.request<{ domains: DomainHealth[] }>("GET", "/mailboxes/health").then((r) => r.domains);
  }

  deleteMailbox(id: string) {
    return this.request<{ deleted: boolean }>("DELETE", `/mailboxes/${id}`);
  }

  sendTestEmail(id: string, to: string) {
    return this.request<{ sent: boolean; messageId: string | null }>("POST", `/mailboxes/${id}/test`, { to });
  }

  listSequences() {
    return this.request<{ sequences: (Omit<Sequence, "steps" | "timezone" | "windowStartHour" | "windowEndHour"> & { enrolled: number })[] }>(
      "GET",
      "/sequences",
    ).then((r) => r.sequences);
  }

  createSequence(input: SequenceInput & { table_id: string }) {
    return this.request<{ sequence: Sequence }>("POST", "/sequences", input).then((r) => r.sequence);
  }

  getSequence(id: string) {
    return this.request<{ sequence: Sequence }>("GET", `/sequences/${id}`).then((r) => r.sequence);
  }

  /** `waitingAgain`: approved emails that wait for approval again, because the change gave them another text. Missing from an older API. */
  updateSequence(id: string, patch: SequencePatch) {
    return this.request<{ sequence: Sequence & { waitingAgain?: number } }>("PATCH", `/sequences/${id}`, patch).then((r) => r.sequence);
  }

  /** What updateSequence would answer as `waitingAgain`, saving nothing. */
  checkSequenceUpdate(id: string, patch: SequencePatch) {
    return this.request<{ waitingAgain: number }>("POST", `/sequences/${id}/check-update`, patch);
  }

  previewSequence(id: string, rowId?: string) {
    const qs = rowId ? `?row_id=${encodeURIComponent(rowId)}` : "";
    return this.request<{
      rowId: string;
      to: string | null;
      missingVars: string[];
      steps: { position: number; delayDays: number; subject: string; body: string }[];
    }>("GET", `/sequences/${id}/preview${qs}`);
  }

  /** Adds up to `limit` people (default 1000), each address once. Call again while `left` isn't 0. */
  enrollRows(id: string, opts: { row_ids?: string[]; filter?: Record<string, unknown>; limit?: number } = {}) {
    return this.request<EnrollResult>("POST", `/sequences/${id}/enroll`, opts);
  }

  sequencePool(id: string) {
    return this.request<SequencePool>("GET", `/sequences/${id}/pool`);
  }

  startSequence(id: string) {
    return this.request<{ sequence: Sequence }>("POST", `/sequences/${id}/start`).then((r) => r.sequence);
  }

  pauseSequence(id: string) {
    return this.request<{ sequence: Sequence }>("POST", `/sequences/${id}/pause`).then((r) => r.sequence);
  }

  /** Delete a paused or draft sequence with its steps and enrollments; replies stay. Refused (400) while it's active. */
  deleteSequence(id: string) {
    return this.request<{ deleted: boolean }>("DELETE", `/sequences/${id}`);
  }

  sequenceStats(id: string) {
    return this.request<{
      id: string;
      name: string;
      status: string;
      /** Missing from an API that doesn't say it yet. */
      activity?: SequenceActivity;
      /** Emails waiting for a person's approval. */
      waitingApproval?: number;
      enrolled: number;
      /** People who will still get emails. */
      remaining: number;
      emailsSent: number;
      states: Record<string, number>;
      /** People who answered this sequence; `states.replied` also has those who answered another one. */
      replied: number;
      replyRate: number;
      steps: { position: number; sent: number; repliedAfter: number }[];
    }>("GET", `/sequences/${id}/stats`);
  }

  /** Everyone in a sequence and where they stand. */
  sequenceRecipients(id: string) {
    return this.request<{
      recipients: {
        enrollmentId: string;
        rowId: string;
        email: string;
        firstName: string | null;
        lastName: string | null;
        company: string | null;
        /** The mailbox this person is emailed from (null if it was removed). */
        mailboxEmail: string | null;
        state: "active" | "completed" | "replied" | "unsubscribed" | "bounced" | "stopped" | "failed";
        stepsSent: number;
        nextSendAt: string | null;
        lastError: string | null;
        /** Someone chose "Don't send" for them, which restoreEmail undoes. Missing from an older API. */
        refused?: boolean;
        lastSentAt: string | null;
      }[];
    }>("GET", `/sequences/${id}/recipients`).then((r) => r.recipients);
  }

  /** Unclassified replies by default, newest first, each with its thread and the prospect's row. */
  listReplies(opts: ListRepliesOptions = {}) {
    return this.repliesPage(opts).then((r) => r.replies);
  }

  /** The same replies, with how to get the next page and how many conversations there are. */
  repliesPage(opts: ListRepliesOptions = {}) {
    const params = new URLSearchParams();
    if (opts.sequenceId) params.set("sequence_id", opts.sequenceId);
    if (opts.intent) params.set("intent", opts.intent);
    if (opts.unclassified !== undefined) params.set("unclassified", String(opts.unclassified));
    if (opts.includeAutomatic) params.set("include_automatic", "true");
    if (opts.needsYou) params.set("needs_you", "true");
    if (opts.automatic) params.set("automatic", "true");
    if (opts.before) params.set("before", opts.before);
    if (opts.limit) params.set("limit", String(opts.limit));
    const qs = params.size ? `?${params}` : "";
    return this.request<RepliesPage>("GET", `/replies${qs}`);
  }

  /** `handled` marks it as done, with the earlier replies in its conversation. */
  classifyReply(id: string, intent: ReplyIntent, handled?: boolean) {
    return this.request<{ reply: { id: string; intent: string; handledAt: string | null } }>("POST", `/replies/${id}/classify`, { intent, handled });
  }

  /**
   * Saves a draft answer to a reply (replaces an earlier pending draft). Nothing is sent until approved, unless the
   * workspace sends reply drafts on its own: then `sent` is set, or `send_error` if it couldn't go and still waits.
   */
  draftReply(replyId: string, body: string) {
    return this.request<{ draft: { id: string; body: string }; sent?: { sent: boolean; to: string; subject: string }; send_error?: string }>("POST", `/replies/${replyId}/draft`, { body }).then(
      (r) => ({ ...r.draft, ...(r.sent ? { sent: r.sent } : {}), ...(r.send_error ? { send_error: r.send_error } : {}) }),
    );
  }

  /** Whether a person approves each email first ("approve") or Meerko sends on its own ("auto"). */
  getSendingMode() {
    return this.request<{ mode: SendingMode }>("GET", "/sending-mode").then((r) => r.mode);
  }

  /** A signed-in person only. */
  setSendingMode(mode: Partial<SendingMode>) {
    return this.request<{ mode: SendingMode }>("PUT", "/sending-mode", mode).then((r) => r.mode);
  }

  /** Sequence emails waiting for approval, soonest first. */
  listPendingEmails(opts: { sequenceId?: string; limit?: number } = {}) {
    return this.pendingEmails(opts).then((r) => r.emails);
  }

  /** The same, with how many wait in all and what approveEmails needs to approve just those. `asOf` lists them as they were then. */
  pendingEmails(opts: { sequenceId?: string; limit?: number; asOf?: string } = {}): Promise<PendingEmails> {
    const q = new URLSearchParams();
    if (opts.sequenceId) q.set("sequence_id", opts.sequenceId);
    if (opts.limit) q.set("limit", String(opts.limit));
    if (opts.asOf) q.set("as_of", opts.asOf);
    return this.request<Partial<PendingEmails> & { emails: PendingEmail[] }>("GET", `/pending-emails${q.size ? `?${q}` : ""}`).then((r) => ({
      emails: r.emails,
      total: r.total ?? r.emails.length,
      as_of: r.as_of ?? null,
    }));
  }

  /**
   * Approve these emails exactly, some leads' next email, or every lead waiting in a sequence. Each goes when it's due.
   * With `sequenceId`, pass the `asOf` and `total` pendingEmails answered, so nothing that came later is approved.
   * With `text_version`, emails whose text changed since keep waiting, and `text_changed` says so.
   */
  approveEmails(input: ApproveEmails) {
    return this.request<{ approved: number; text_changed?: true }>("POST", "/pending-emails/approve", {
      emails: input.emails,
      enrollment_ids: input.enrollmentIds,
      sequence_id: input.sequenceId,
      as_of: input.asOf,
      total: input.total,
      text_version: input.textVersion,
    });
  }

  /** Changes one person's next email. It never approves it: the email waits for approval. */
  editEmail(enrollmentId: string, input: EditEmail) {
    return this.request<{ email: PendingEmail }>("PATCH", `/pending-emails/${enrollmentId}`, input).then((r) => r.email);
  }

  /** "Don't send": stops one person in this sequence. With `step`, only if that email hasn't gone out yet. */
  refuseEmail(enrollmentId: string, step?: number) {
    return this.request<RefusedEmail>("POST", `/pending-emails/${enrollmentId}/refuse`, { step });
  }

  /** Undoes "Don't send". The email then waits for approval, also in a workspace that sends on its own. */
  restoreEmail(enrollmentId: string) {
    return this.request<RefusedEmail>("POST", `/pending-emails/${enrollmentId}/restore`);
  }

  listDrafts(status?: Draft["status"]) {
    return this.request<{ drafts: Draft[] }>("GET", `/drafts${status ? `?status=${status}` : ""}`).then((r) => r.drafts);
  }

  /** Sends the draft (or `body`, if the human edited it) as a reply in the same thread. */
  approveDraft(id: string, body?: string) {
    return this.request<{ sent: boolean; to: string; subject: string }>("POST", `/drafts/${id}/approve`, body ? { body } : {});
  }

  discardDraft(id: string) {
    return this.request<{ discarded: boolean }>("POST", `/drafts/${id}/discard`);
  }

  /** Delete leads. Their sequence enrollments stop; sent emails and do-not-email entries are kept. */
  deleteRows(tableId: string, rowIds: string[]) {
    return this.request<{ deleted: number }>("POST", `/tables/${tableId}/rows/delete`, { row_ids: rowIds });
  }

  /** Delete a table with its rows and its paused or draft sequences. Refused (409) while a sequence is active. */
  deleteTable(tableId: string) {
    return this.request<{ deleted: boolean; rows: number; sequences: number }>("DELETE", `/tables/${tableId}`);
  }

  /** Move leads to a pipeline stage by hand (e.g. meeting, won, lost). */
  moveStage(tableId: string, rowIds: string[], stage: Stage) {
    return this.request<{ moved: number }>("POST", `/tables/${tableId}/rows/stage`, { row_ids: rowIds, stage });
  }

  /**
   * Lead counts per stage, for one table or the whole workspace. `replied` is the people who replied, each once,
   * including leads since moved past the replied stage.
   */
  /** Lead counts per stage. With `search`, only the rows queryRows finds with it, so `total` is how many there are. */
  pipeline(tableId?: string, opts: { search?: string } = {}) {
    const params = new URLSearchParams();
    if (tableId) params.set("table_id", tableId);
    if (opts.search) params.set("search", opts.search);
    const qs = params.size ? `?${params}` : "";
    return this.request<{ tableId: string | null; stages: Record<Stage, number>; total: number; replied: number }>("GET", `/pipeline${qs}`);
  }

  listProviderKeys() {
    return this.request<{ keys: { provider: string; last4: string; createdAt: string }[] }>("GET", "/provider-keys").then((r) => r.keys);
  }

  /** Stores your own provider key, on Pro or self-hosted (validated first); calls through it cost no Meerko credits. */
  setProviderKey(provider: string, key: string) {
    return this.request<{ provider: string; last4: string }>("PUT", `/provider-keys/${provider}`, { key });
  }

  deleteProviderKey(provider: string) {
    return this.request<{ deleted: boolean }>("DELETE", `/provider-keys/${provider}`);
  }

  getCredits() {
    /** `plan` and `buy_url` only on Meerko Cloud, where credits can be bought. */
    return this.request<{ enabled: boolean; balance: number | null; plan?: "free" | "pro"; buy_url?: string }>("GET", "/credits");
  }

  /** The workspace's plan and subscription on Meerko Cloud; `{ enabled: false }` on a self-hosted install. */
  getBilling() {
    return this.request<Billing>("GET", "/billing");
  }

  /** A Stripe Checkout URL for Pro or for credit packs (dashboard session, workspace owner). */
  startCheckout(input: { kind: "pro"; interval?: "month" | "year" } | { kind: "credits"; packs?: number }) {
    return this.request<{ url: string }>("POST", "/billing/checkout", input).then((r) => r.url);
  }

  /** A Stripe customer portal URL: card, invoices, cancelling Pro (dashboard session, workspace owner). */
  openBillingPortal() {
    return this.request<{ url: string }>("POST", "/billing/portal").then((r) => r.url);
  }

  updateRows(tableId: string, updates: { id: string; data: Record<string, unknown> }[]) {
    return this.request<{ updated: number; addedColumns: Column[] }>("PATCH", `/tables/${tableId}/rows`, { updates });
  }

  /** Rows whose AI column is still empty, with the column's instruction rendered per row. */
  getPendingCells(tableId: string, column: string, opts: { filter?: Record<string, unknown>; limit?: number } = {}) {
    const params = new URLSearchParams();
    if (opts.filter) params.set("filter", JSON.stringify(opts.filter));
    if (opts.limit !== undefined) params.set("limit", String(opts.limit));
    const qs = params.size ? `?${params}` : "";
    return this.request<PendingCells>("GET", `/tables/${tableId}/columns/${encodeURIComponent(column)}/pending${qs}`);
  }

  /** `search`: part of a name, company, email or job title, ignoring capitals and accents. */
  queryRows(tableId: string, opts: { filter?: Record<string, unknown>; stage?: Stage; search?: string; limit?: number; offset?: number } = {}) {
    const params = new URLSearchParams();
    if (opts.filter) params.set("filter", JSON.stringify(opts.filter));
    if (opts.stage) params.set("stage", opts.stage);
    if (opts.search) params.set("search", opts.search);
    if (opts.limit !== undefined) params.set("limit", String(opts.limit));
    if (opts.offset !== undefined) params.set("offset", String(opts.offset));
    const qs = params.size ? `?${params}` : "";
    return this.request<{ rows: Row[] }>("GET", `/tables/${tableId}/rows${qs}`).then((r) => r.rows);
  }
}
