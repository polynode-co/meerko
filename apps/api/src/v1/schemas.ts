/**
 * The /v1 contract. The routes in app.ts validate with the request schemas below, and spec.ts publishes the same
 * objects as OpenAPI, so what the docs say a route accepts is what it accepts.
 *
 * The response schemas describe what the routes return. They mirror the types in @meerko/sdk, which every surface
 * (web, CLI, MCP) reads responses through.
 */
import { z } from "zod";
import { AGENT_INTENTS, BYOK_PROVIDERS, KNOWN_APPS, MAX_CREDIT_PACKS, unknownCountries } from "@meerko/core";
import { API_KEY_SCOPES, CRM_PROVIDERS, ROUTINE_RUN_OUTCOMES, ROUTINE_STATUSES, ROUTINE_TRIGGERS, ROUTINE_WHENS, STAGES } from "@meerko/db";

// --- Requests ---

const jsonObject = z.record(z.string(), z.unknown());

export const columnType = z.enum(["text", "number", "email", "url", "boolean", "json"]);
export const columnInput = z.object({
  name: z.string().min(1),
  type: columnType.default("text"),
  prompt: z.string().min(1).optional().describe("Makes it an AI column: an instruction filled in for each row by your AI"),
});
export const updateRowsInput = z.object({
  updates: z.array(z.object({ id: z.string(), data: jsonObject })).max(1000),
});
export const createTableInput = z.object({ name: z.string().min(1), columns: z.array(columnInput).optional() });
export const renameTableInput = z.object({ name: z.string().trim().min(1).max(120).describe("The table's new name") });
export const insertRowsInput = z.object({ rows: z.array(jsonObject).max(10_000) });
export const deleteRowsInput = z.object({ row_ids: z.array(z.string()).min(1).max(1000) });
export const moveStageInput = z.object({ row_ids: z.array(z.string()).min(1).max(1000), stage: z.enum(STAGES) });
export const queryInput = z.object({
  filter: z
    .string()
    .optional()
    .transform((s, ctx) => {
      if (!s) return undefined;
      try {
        const parsed = JSON.parse(s);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
      } catch {}
      ctx.addIssue({ code: "custom", message: "filter must be a JSON object, e.g. {\"country\":\"Spain\"}" });
      return z.NEVER;
    })
    .describe('A JSON object matched against row data, e.g. {"country":"Spain"}'),
  limit: z.coerce.number().int().min(1).max(1000).optional(),
  offset: z.coerce.number().int().min(0).optional(),
  stage: z.enum(STAGES).optional(),
});
const rowSearch = z
  .string()
  .max(200)
  .optional()
  .transform((s) => s?.trim() || undefined)
  .describe('Part of a lead\'s name, company, email or job title, ignoring capitals and accents, e.g. garcia finds "García"');
export const rowsQuery = queryInput.extend({ search: rowSearch });
// Filters are passed through to Icypeas, which validates field names and shapes itself.
const leadQuery = z
  .record(z.string(), z.record(z.string(), z.unknown()))
  .refine((q) => Object.keys(q).length > 0, { message: "query needs at least one filter" })
  .describe('Icypeas filters, e.g. {"currentJobTitle":{"include":["CTO"]},"currentCompany.headcount":{">=":20}}');
export const searchInput = z.object({
  query: leadQuery,
  // Hard cap per call to bound credit spend until the credit ledger lands.
  limit: z.number().int().min(1).max(1000).default(25),
  table_id: z.string().optional().describe("Add the leads to this table"),
  table_name: z.string().min(1).optional().describe("Or create a table with this name"),
});
export const countInput = z.object({ query: leadQuery });
export const websiteInput = z.object({ url: z.string().min(1).max(500).describe("The website, e.g. acme.com") });
const stepInput = z.object({
  subject: z.string().max(300).nullable().optional(),
  body: z.string().min(1).max(20_000),
  delay_days: z.number().int().min(0).max(60).optional(),
});
const sequenceFields = {
  name: z.string().min(1).max(200),
  // The mailbox pool. `mailbox_id` (one mailbox) is still accepted from older clients.
  mailbox_ids: z.array(z.string()).min(1).max(50).optional().describe("The mailbox pool: each lead gets one and keeps it for every step"),
  mailbox_id: z.string().optional().describe("Deprecated: use mailbox_ids"),
  assignment: z.enum(["capacity", "even"]).optional().describe("How new leads are spread over the pool. Default \"capacity\""),
  steps: z
    .array(stepInput)
    .min(1)
    .max(10)
    .describe("1–10 emails: { subject?, body, delay_days? }. The first needs a subject; follow-ups reply in the same thread. {{var}} fills in row data, and rows missing a used variable are skipped at enrollment"),
  timezone: z.string().optional(),
  window_start_hour: z.number().int().min(0).max(23).optional(),
  window_end_hour: z.number().int().min(1).max(24).optional(),
};
export const createSequenceInput = z
  .object({ table_id: z.string(), ...sequenceFields })
  .refine((i) => i.mailbox_ids?.length || i.mailbox_id, { message: "mailbox_ids is required" });
export const updateSequenceInput = z
  .object({
    ...sequenceFields,
    steps_version: z.string().max(100).describe("With steps: the sequence's stepsVersion as it was read. If its steps changed since, nothing is saved and the answer is a 409"),
  })
  .partial();
export const toSequenceInput = (i: z.infer<typeof updateSequenceInput>) => ({
  name: i.name,
  mailboxIds: i.mailbox_ids ?? (i.mailbox_id ? [i.mailbox_id] : undefined),
  assignment: i.assignment,
  steps: i.steps?.map((s) => ({ subject: s.subject, body: s.body, delayDays: s.delay_days })),
  timezone: i.timezone,
  windowStartHour: i.window_start_hour,
  windowEndHour: i.window_end_hour,
  stepsVersion: i.steps_version,
});
export const previewQuery = z.object({ row_id: z.string().optional() });
export const enrollInput = z.object({
  row_ids: z.array(z.string()).max(5000).optional(),
  filter: jsonObject.optional(),
  limit: z.number().int().min(1).max(5000).optional().describe("How many people to add (default 1000). Skipped rows don't count, so calling again goes on with the rest"),
});
export const enrichInput = z.object({
  fields: z
    .array(z.enum(["email", "email_verification", "phone"]))
    .min(1)
    .default(["email", "email_verification"])
    .describe("phone is opt-in (40 credits per number found, Pro on Meerko Cloud); the default finds and verifies emails"),
  filter: jsonObject.optional(),
  row_ids: z.array(z.string()).max(1000).optional().describe("Only these rows"),
  min_icp_score: z.number().int().min(0).max(100).optional().describe("Only rows whose ICP fit is at least this (0-100); needs an ICP"),
  // Rows are enriched synchronously, one at a time (~3s each), so keep calls small.
  limit: z.number().int().min(1).max(50).default(25),
  overwrite: z.boolean().default(false),
});
/** The same call, priced. Nothing is looked up, so it can be about more rows than one call takes. */
export const enrichCostInput = enrichInput.extend({ limit: z.number().int().min(1).max(10_000).default(25) });
export const workspaceNameInput = z.object({ name: z.string().trim().min(1).max(80).describe("What the workspace (a brand) is called") });
export const switchWorkspaceInput = z.object({ workspace_id: z.string().describe("One of the ids from GET /workspaces") });
export const oauthRequestInput = z.object({ request: z.string().min(1) });
export const oauthDecideInput = oauthRequestInput.extend({ approve: z.boolean() });
export const oauthClientLogo = z
  .discriminatedUnion("type", [
    z.object({ type: z.literal("known"), app: z.enum(KNOWN_APPS).describe("An app whose logo the dashboard ships") }),
    z.object({ type: z.literal("image"), data_url: z.string().describe("The app's own logo or favicon, fetched and checked by the API, as a data: URL") }),
  ])
  .nullable()
  .describe("The connecting app's logo; null shows a letter tile");
export const createApiKeyInput = z.object({ name: z.string().trim().min(1).max(100), scope: z.enum(API_KEY_SCOPES).default("full") });
export const digestInput = z.object({ enabled: z.boolean() });
export const SIGNUP_ROLES = ["founder", "gtm", "agency", "other"] as const;
export const COMPANY_SIZES = ["1", "2-10", "11-50", "51-200", "201+"] as const;
export const SIGNUP_AGENTS = ["claude", "chatgpt", "gemini", "claude_code", "codex", "cursor", "grok", "other", "none"] as const;
/** "Where did you find us?", the onboarding's first question: kept as the person's sign-up source. */
export const FOUND_VIA = ["google", "ai_recommended", "claude_directory", "github", "tools_directory", "hacker_news", "reddit", "linkedin", "x", "youtube", "friend", "other"] as const;
export const profileInput = z.object({
  role: z.enum(SIGNUP_ROLES).optional(),
  company_size: z.enum(COMPANY_SIZES).optional(),
  agent: z.enum(SIGNUP_AGENTS).optional(),
  agents: z.array(z.enum(SIGNUP_AGENTS)).max(SIGNUP_AGENTS.length).optional().describe("Every AI they use"),
  found_via: z.enum(FOUND_VIA).optional().describe("Where they heard about Meerko, in their words: kept as the sign-up source"),
});

const cadence = z
  .object({
    days: z.array(z.number().int().min(1).max(7)).min(1).describe("ISO weekdays: 1 = Monday … 7 = Sunday"),
    time: z.string().describe("HH:MM, 24-hour, in `timezone`"),
    timezone: z.string().describe("IANA zone, e.g. Europe/Madrid"),
  })
  .describe("When a scheduled routine is due");
export const createRoutineInput = z.object({
  name: z.string().trim().min(1).max(80),
  brief: z.string().trim().min(1).max(4000).describe("What the AI does on each run, in plain words"),
  when: z.enum(ROUTINE_WHENS).describe("`replies`: when new replies wait (one per workspace). `schedule`: on `cadence`"),
  cadence: cadence.optional().describe("Required for `schedule`"),
});
export const updateRoutineInput = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  brief: z.string().trim().min(1).max(4000).optional(),
  when: z.enum(ROUTINE_WHENS).optional(),
  cadence: cadence.optional(),
  status: z.enum(ROUTINE_STATUSES).optional().describe("`paused` stops it; `active` resumes it from now"),
});
export const routineTriggerInput = z.object({
  kind: z.enum(ROUTINE_TRIGGERS).describe("`own_scheduler`: your AI's scheduled task starts it. `claude_routine`, `chatgpt_events` (a routine.due MCP event to the ChatGPT task subscribed to it), `webhook`: Meerko does"),
  url: z.string().trim().max(2000).optional().describe("The Claude routine's API trigger URL, or your webhook's URL"),
  token: z.string().trim().max(2000).optional().describe("The Claude routine's API trigger token. Leave out to keep the saved one for the same URL"),
});
export const slackWebhookInput = z.object({ url: z.string().trim().min(1).max(2000) });
export const checkoutInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("pro"), interval: z.enum(["month", "year"]).default("month").describe("year: $490 a year") }),
  z.object({ kind: z.literal("credits"), packs: z.number().int().min(1).max(MAX_CREDIT_PACKS).default(1) }),
]);
export const gmailAppPasswordInput = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(100).describe("A Google app password, entered by a person: agents must never handle it"),
  login: z.string().email().optional().nullable(),
  display_name: z.string().max(100).optional().nullable(),
});
export const imapMailboxInput = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
  login: z.string().min(1).max(200).optional().nullable(),
  display_name: z.string().max(100).optional().nullable(),
  imap_host: z.string().min(1).max(253),
  imap_port: z.number().int().default(993),
  smtp_host: z.string().min(1).max(253),
  smtp_port: z.number().int().default(465),
});
export const oauthConnectInput = z.object({ login_hint: z.string().email().optional(), return_to: z.string().url().optional() });
export const updateMailboxInput = z.object({
  daily_limit: z.number().int().min(1).max(500).optional(),
  display_name: z.string().max(100).nullable().optional(),
  ramp: z.boolean().optional(),
  resume: z.literal(true).optional().describe("Lift a hold Meerko put on the mailbox (heldAt) after too many bounces or spam rejections"),
});
export const testEmailInput = z.object({ to: z.string().email() });
export const listRepliesQuery = z.object({
  sequence_id: z.string().optional(),
  intent: z.string().optional(),
  unclassified: z.enum(["true", "false"]).optional(),
  include_automatic: z.enum(["true", "false"]).optional(),
  needs_you: z.enum(["true", "false"]).optional().describe("What waits on the person: replies from people, classified or not, until they're answered or marked as handled"),
  automatic: z.enum(["true", "false"]).optional().describe("Only out-of-office, bounces and unsubscribes"),
  before: z.uuid().optional().describe("A reply's id: only older replies. Pass the last page's `next` to page back"),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
export const classifyInput = z.object({ intent: z.enum(AGENT_INTENTS), handled: z.boolean().optional().describe("Mark it as done: it needs no answer, nor do the earlier replies in its conversation") });
const approvalMode = z.enum(["approve", "auto"]);
export const sendingModeInput = z
  .object({
    sequence_emails: approvalMode.optional().describe("approve: a person approves each sequence email before it goes. auto: Meerko sends them on schedule"),
    reply_drafts: approvalMode.optional().describe("approve: drafts wait for a person. auto: a draft is sent as soon as it's saved"),
  })
  .refine((v) => v.sequence_emails || v.reply_drafts, { message: "Set sequence_emails, reply_drafts or both" });
export const SendingMode = z.object({ sequence_emails: approvalMode, reply_drafts: approvalMode });
const asOf = z.iso.datetime({ offset: true });
const readVersion = z.string().max(100).optional();
export const pendingEmailsQuery = z.object({
  sequence_id: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  as_of: asOf.optional().describe("Only what was already waiting then: the as_of of an earlier answer"),
});
export const approveEmailsInput = z
  .object({
    emails: z
      .array(z.object({ enrollment_id: z.string(), step: z.number().int().min(1), text_version: readVersion.describe("The email's text_version in that list: if the email reads differently since, it keeps waiting") }))
      .max(1000)
      .optional()
      .describe("Approve exactly these emails, as GET /pending-emails lists them. A lead who has moved on to another step is left alone"),
    enrollment_ids: z.array(z.string()).max(1000).optional().describe("Approve these leads' next email"),
    sequence_id: z.string().optional().describe("Approve the next email of every lead waiting in this sequence"),
    as_of: asOf.optional().describe("Only what was already waiting, and hasn't changed, since GET /pending-emails answered with this as_of"),
    total: z.number().int().min(0).optional().describe("With sequence_id: approve at most this many, the total of that same answer"),
    text_version: readVersion.describe("With sequence_id or enrollment_ids: the text_version of the emails that were read. If the sequence's text changed since, nothing of it is approved and text_changed says so. With a single lead, the same goes for any change in their email; with several, send as_of too"),
  })
  .refine((v) => v.emails?.length || v.enrollment_ids?.length || v.sequence_id, { message: "Pass emails, enrollment_ids or sequence_id" });
const step = z.number().int().min(1);
export const editEmailInput = z.object({
  step: step.describe("The email's step in GET /pending-emails"),
  text_version: z.string().min(1).max(100).describe("The email's text_version in that list: an email that changed since isn't edited, and the answer is a 409"),
  subject: z.string().max(500).optional().describe("Only for step 1: a follow-up keeps the subject of its thread"),
  body: z.string().min(1).max(20_000).describe("Plain text, sent as it is: {{placeholders}} aren't filled in. The unsubscribe line is added like in any other email"),
});
export const refuseEmailInput = z.object({
  step: step.optional().describe("The email that was read. If it already went out, nobody is stopped and the answer is a 409"),
});
export const RefusedEmail = z.object({
  enrollment_id: z.string(),
  to: z.string(),
  stopped: z.boolean().describe("True: this person gets no more emails from the sequence. False: undone, and their next email waits for approval"),
});
export const SequenceUpdateCheck = z.object({ waitingAgain: z.number().describe("How many approved emails would wait for approval again") });
export const PendingEmail = z.object({
  enrollment_id: z.string(),
  sequence_id: z.string(),
  sequence_name: z.string(),
  to: z.string(),
  step: z.number(),
  subject: z.string(),
  body: z.string(),
  send_at: z.string().nullable(),
  edited: z.boolean().describe("Its text was edited for this person, so it isn't the sequence's"),
  text_version: z.string().describe("Names the text as it was read here, the sequence's and this email's. Send it back to approve or edit this text and no other"),
});
export const ApprovedEmails = z.object({
  approved: z.number(),
  text_changed: z.literal(true).optional().describe("There when emails were left waiting because they changed after they were read (the sequence's text, an edit, or the lead's data) or were put back since: read them again"),
});
export const PendingEmailsPage = z.object({
  emails: z.array(PendingEmail),
  total: z.number().describe("Everything waiting, also past the emails listed here"),
  as_of: z.string().describe("When this was read. Send it back with total to approve the whole sequence as it was then"),
});

export const draftInput = z.object({ body: z.string().min(1).max(20_000) });
export const listDraftsQuery = z.object({ status: z.enum(["pending", "sent", "discarded"]).optional() });
export const approveDraftInput = z.object({ body: z.string().min(1).max(20_000).optional().describe("Send this instead of the saved draft") });
export const pipelineQuery = z.object({ table_id: z.string().optional(), search: rowSearch });
export const byokProvider = z.enum(BYOK_PROVIDERS);
export const providerKeyInput = z.object({ key: z.string().min(8) });
export const crmConnectInput = z.object({
  provider: z.enum(CRM_PROVIDERS),
  token: z.string().trim().min(8).max(500).describe("A HubSpot private app token or an Attio API key, entered by a person"),
  auto_sync: z.boolean().optional().describe("Push leads automatically once Meerko has contacted them. Defaults to true"),
});
export const crmUpdateInput = z.object({ auto_sync: z.boolean() });
export const crmSyncInput = z.object({
  row_ids: z.array(z.string()).min(1).max(100).optional().describe("Only these rows (up to 100). Without it, every row not yet pushed or changed since, 100 per call"),
});

// --- Responses (mirroring @meerko/sdk) ---

const ts = z.string().describe("ISO 8601 timestamp");
const nts = ts.nullable();
const stage = z.enum(STAGES);
const counts = z.record(z.string(), z.number());

export const ApiError = z.object({ error: z.string() });

export const Column = z.object({ key: z.string(), name: z.string(), type: columnType, prompt: z.string().optional() });
export const Table = z.object({ id: z.string(), name: z.string(), columns: z.array(Column), rowCount: z.number(), createdAt: ts });
export const IcpFit = z.object({
  score: z.number().nullable().describe("0-100; null without an ICP or data to compare"),
  base: z.number().nullable().describe("The rules-only score, before the agent's adjustment"),
  checks: z.array(z.object({ criterion: z.enum(["industry", "headcount", "country", "title", "keywords", "exclude"]), matched: z.boolean(), detail: z.string() })),
  adjust: z.number().nullable(),
  note: z.string().nullable(),
  reason: z.string().nullable().describe("One line on why: the agent's note, else what matched and what didn't"),
});
export const Row = z.object({ id: z.string(), data: jsonObject, stage, stageChangedAt: nts, createdAt: ts, icp: IcpFit.describe("How well the lead fits the workspace ICP") });
export const Lead = z.object({
  row: Row,
  sequences: z
    .array(
      z.object({
        sequenceId: z.string(),
        sequenceName: z.string(),
        state: z.enum(["active", "completed", "replied", "unsubscribed", "bounced", "stopped", "failed"]),
        stepsSent: z.number(),
        nextSendAt: nts,
        email: z.string(),
      }),
    )
    .describe("The sequences this lead is enrolled in"),
  emails: z
    .array(
      z.object({
        id: z.string(),
        direction: z.enum(["in", "out"]).describe("out: sent to the lead; in: their reply"),
        step: z.number().nullable(),
        from: z.string(),
        to: z.string(),
        subject: z.string().nullable(),
        body: z.string(),
        intent: z.string().nullable(),
        sentAt: ts,
        sequenceName: z.string().nullable(),
      }),
    )
    .describe("Every email sent to the lead or received from them, oldest first"),
});
export const PendingCells = z.object({
  column: z.string(),
  prompt: z.string(),
  remaining: z.number(),
  rows: z.array(z.object({ id: z.string(), instruction: z.string(), data: jsonObject })),
});
const LocationCheck = z.object({
  value: z.string(),
  country: z.string().nullable().describe("The alpha-2 code the value names (Spain, España and ES are all ES); null when it isn't a country, so it's matched as text"),
  suggestion: z.string().optional().describe("When country is null: the country the value is a likely typo of"),
});
const locations = z.array(LocationCheck).describe("How each location value in the query was read");
export const CountResult = z.object({ total: z.number(), locations });
export const SearchResult = z.object({
  tableId: z.string().nullable().describe("The table the leads were saved in; null when nothing matched and no table was named, so none was made"),
  tableName: z.string().nullable(),
  total: z.number(),
  inserted: z.number(),
  addedColumns: z.array(Column),
  creditsSpent: z.number(),
  locations,
  deadDomains: z.number().optional().describe("Rows whose website no longer exists: `domain` is empty and `dead_domain` has what the lead database listed"),
  cappedByCredits: z.boolean().optional().describe("Set when the credit balance, not `limit`, decided how many leads were added"),
});
export const EnrichResult = z.object({
  processed: z.number(),
  found: z.object({ email: z.number(), email_verification: z.number(), phone: z.number() }),
  notFound: z.number(),
  errors: z.number(),
  firstError: z.string().optional(),
  creditsSpent: z.number(),
  missingInput: z.number().describe("Lookups not made, at no charge, because the row lacks what they need: a phone needs a LinkedIn profile URL or an email"),
  recentlyFound: z.number().describe("Emails, verifications and phones that overwrite left alone, at no charge, because they were found in the last 15 minutes"),
  inProgress: z.number().describe("Rows skipped, at no charge, because another call was enriching them"),
  remaining: z.number(),
  stoppedReason: z.literal("insufficient_credits").optional(),
  balance: z.number().optional(),
  buy_url: z.string().optional().describe("Where a person buys credits: only on Meerko Cloud, when it stopped for credits"),
});
const credits = z.number().optional();
export const EnrichCost = z.object({
  enabled: z.boolean().describe("Whether credits are charged here; false on a self-hosted install, where nothing below costs credits"),
  leads: z.number().describe("Leads the call would look something up for, `limit` at most"),
  missingInput: z.number().describe("Rows it would pass over, at no charge, because they lack what the lookup needs"),
  remaining: z.number().describe("Rows still waiting for a result, this call's included"),
  prices: z.object({ email: credits, email_verification: credits, phone: credits }).describe("Credits per result found, for the fields asked for; misses are free. 0 on the workspace's own key"),
  maxCredits: z.number().describe("The most the call can charge, if everything is found and every email needs a check"),
  balance: z.number().optional(),
  leadsCovered: z.number().optional().describe("How many of `leads` the balance covers, if everything is found"),
  buy_url: z.string().optional().describe("Where a person buys credits: only on Meerko Cloud, when the balance is under maxCredits"),
});
export const Me = z.object({
  user: z.object({ id: z.string(), email: z.string(), name: z.string().nullable(), role: z.string() }).nullable(),
  workspace: z.object({ id: z.string(), name: z.string() }),
});
const onboardingStep = z.enum(["connect_ai", "find_leads", "find_emails", "connect_mailbox", "start_sequence"]);
export const Onboarding = z.object({
  steps: z.array(z.object({ id: onboardingStep, done: z.boolean().describe("Ticked from the workspace's data, never by hand") })),
  next_step: onboardingStep.nullable().describe("The step to do now: the first not done, where a later step counts for the ones before it (finding leads counts for connecting an AI), except the mailbox. Null once a sequence has started and a mailbox is connected"),
  done_count: z.number(),
  credits_low: z.boolean().describe("The credit balance is low; false when credits are off"),
  milestones: z
    .object({
      icp_set: z.boolean().describe("The workspace says who it sells to (set_icp)"),
      ai_client_connected: z.boolean(),
      leads_found: z.boolean(),
      emails_found: z.boolean(),
      mailbox_connected: z.boolean(),
      sequence_started: z.boolean(),
    })
    .describe("What the steps are ticked from, read from the workspace's data, plus icp_set, which no step stands on"),
  buy_url: z.string().optional().describe("Where a person buys credits: only on Meerko Cloud, when credits_low"),
});
export const Workspace = z.object({
  id: z.string(),
  name: z.string(),
  role: z.enum(["owner", "member"]).nullable().describe("Null for an API key, which belongs to the workspace rather than a person"),
});
export const WorkspaceListItem = Workspace.extend({ current: z.boolean().describe("The workspace this credential acts on now") });
export const ApiKey = z.object({
  id: z.string(),
  name: z.string(),
  prefix: z.string(),
  scope: z.enum(API_KEY_SCOPES),
  lastUsedAt: nts,
  createdAt: ts,
});
export const Digest = z.object({
  /** Only workspace owners get the digest. */
  eligible: z.boolean(),
  enabled: z.boolean(),
  last_sent_at: z.string().nullable(),
});

export const RoutineRun = z.object({
  id: z.string(),
  dueAt: nts.describe("The scheduled time it ran for; null for replies, Run it now and runs the AI started itself"),
  reason: z.string().describe("`schedule`, `replies`, `manual` (Run it now) or `ai`"),
  outcome: z.enum(ROUTINE_RUN_OUTCOMES),
  firedAt: nts,
  startedAt: nts.describe("When the AI checked in with start_routine_run"),
  httpStatus: z.number().nullable(),
  error: z.string().nullable(),
  replies: z.number().nullable(),
  sessionUrl: z.string().nullable(),
  createdAt: ts,
});
export const RoutineSetup = z.object({
  howItRuns: z.string(),
  prompt: z.string().optional(),
  setupPrompt: z.string().optional(),
  steps: z.array(z.object({ client: z.string(), text: z.string() })).optional(),
});
export const Routine = z.object({
  id: z.string(),
  name: z.string(),
  brief: z.string(),
  when: z.enum(ROUTINE_WHENS),
  cadence: cadence.nullable(),
  schedule: z.string().describe("In words: \"Weekdays at 09:00 (Europe/Madrid)\""),
  status: z.enum(ROUTINE_STATUSES),
  statusReason: z.string().nullable(),
  trigger: z.enum(ROUTINE_TRIGGERS),
  triggerUrl: z.string().nullable(),
  secretLast4: z.string().nullable(),
  needsSetup: z.boolean(),
  nextDueAt: nts,
  lastFiredAt: nts,
  lastError: z.string().nullable(),
  createdAt: ts,
  updatedAt: ts,
  runs: z.array(RoutineRun).describe("The latest runs, newest first"),
  setup: RoutineSetup,
});
export const RoutineStart = z.object({
  run_id: z.string(),
  routine: z.object({ id: z.string(), name: z.string(), when: z.enum(ROUTINE_WHENS), schedule: z.string() }),
  brief: z.string(),
  instructions: z.string(),
});
export const CrmConnection = z.object({
  provider: z.enum(CRM_PROVIDERS),
  last4: z.string(),
  accountName: z.string().nullable(),
  autoSync: z.boolean(),
  lastSyncedAt: nts,
  lastError: z.string().nullable(),
  createdAt: ts,
});
export const CrmSyncResult = z.object({
  provider: z.enum(CRM_PROVIDERS),
  synced: z.number().int(),
  skipped: z.number().int().describe("Rows without a usable email: CRMs match contacts by email"),
  failed: z.number().int(),
  remaining: z.number().int().describe("Rows still waiting; call again to continue"),
  errors: z.array(z.string()),
});
export const SlackConnection = z.object({
  kind: z.enum(["app", "webhook"]),
  teamName: z.string().nullable(),
  channelName: z.string().nullable(),
  enabled: z.boolean(),
  lastPostedAt: nts,
  lastError: z.string().nullable(),
  createdAt: ts,
});
const server = z.object({ host: z.string(), port: z.number() });
export const Mailbox = z.object({
  id: z.string(),
  provider: z.enum(["gmail", "gmail_imap", "imap", "outlook"]),
  email: z.string(),
  login: z.string().nullable(),
  servers: z.object({ imap: server, smtp: server }).nullable(),
  displayName: z.string().nullable(),
  dailyLimit: z.number(),
  rampStartedAt: nts,
  effectiveLimit: z.number().describe("What it may send in the next 24 hours: lower than dailyLimit while ramping"),
  rampDay: z.number().nullable(),
  status: z.enum(["active", "error"]),
  lastError: z.string().nullable(),
  heldAt: nts.describe("Set while Meerko holds the mailbox for bounces or spam rejections: it sends nothing until resumed"),
  holdReason: z.enum(["bounces", "rejections"]).nullable(),
  holdDetail: z.string().nullable().describe('What tripped the hold, e.g. "6 hard bounces in 80 emails over 7 days (7.5%)"'),
  createdAt: ts,
});
const dns = z.enum(["pass", "missing", "managed"]);
export const DomainHealth = z.object({
  domain: z.string(),
  spf: dns,
  dkim: z
    .enum(["pass", "unconfirmed", "managed"])
    .describe("`unconfirmed`: no key under the names common mail providers use. DNS can't list the others, so DKIM may still be set up"),
  dmarc: dns,
  dkimNote: z.string().nullable().describe("When DKIM is `unconfirmed`: why, and how to check it"),
});
const assignment = z.enum(["capacity", "even"]);
export const Sequence = z.object({
  id: z.string(),
  name: z.string(),
  status: z.enum(["draft", "active", "paused"]),
  tableId: z.string(),
  mailboxIds: z.array(z.string()),
  assignment,
  timezone: z.string(),
  windowStartHour: z.number(),
  windowEndHour: z.number(),
  steps: z.array(z.object({ position: z.number(), delayDays: z.number(), subject: z.string().nullable(), body: z.string() })),
  stepsVersion: z.string().describe("Names these steps, delays included. Send it back as steps_version when changing them"),
});
export const UpdatedSequence = Sequence.extend({
  waitingAgain: z.number().describe("How many approved emails wait for approval again, because this change gave them another text. 0 when the workspace sends on its own"),
});
export const SequenceSummary = Sequence.omit({ steps: true, stepsVersion: true, timezone: true, windowStartHour: true, windowEndHour: true }).extend({ enrolled: z.number() });
export const SequencePreview = z.object({
  rowId: z.string(),
  to: z.string().nullable(),
  missingVars: z.array(z.string()),
  steps: z.array(z.object({ position: z.number(), delayDays: z.number(), subject: z.string(), body: z.string() })),
});
export const EnrollResult = z.object({
  enrolled: z.number(),
  left: z.number().describe("How many more could be added: call again for them"),
  skipped: counts.describe("Rows not added, by reason. duplicate: the same address is already in the sequence on another row"),
  notices: counts.describe("People added all the same: in_other_sequence are still being emailed by another sequence, answered_before replied to one"),
  byMailbox: counts,
});
export const SequencePool = z.object({
  assignment,
  sentToday: z.number(),
  capacityToday: z.number(),
  mailboxes: z.array(
    z.object({
      id: z.string(),
      email: z.string(),
      displayName: z.string().nullable(),
      status: z.enum(["active", "error"]),
      held: z.boolean().describe("Paused by Meerko for bounces or spam rejections; resume it from the mailbox"),
      dailyLimit: z.number(),
      effectiveLimit: z.number(),
      rampDay: z.number().nullable(),
      sentToday: z.number(),
      leads: z.number(),
    }),
  ),
});
export const SequenceStats = z.object({
  id: z.string(),
  name: z.string(),
  status: z.string(),
  activity: z
    .enum(["draft", "paused", "sending", "waiting_approval", "mailbox_paused", "mailbox_lost", "nothing_to_send"])
    .describe("What it's really doing: an active sequence is sending only when some email can go out"),
  waitingApproval: z.number().describe("Emails waiting for a person's approval"),
  enrolled: z.number(),
  remaining: z.number(),
  emailsSent: z.number(),
  states: counts.describe("People per state. `replied` includes people who answered another sequence, since that stops this one too"),
  replied: z.number().describe("People who answered this sequence"),
  replyRate: z.number().describe("`replied` as a percentage of `enrolled`; it says nothing while `emailsSent` is 0"),
  steps: z.array(z.object({ position: z.number(), sent: z.number(), repliedAfter: z.number() })),
});
export const Recipient = z.object({
  enrollmentId: z.string(),
  rowId: z.string(),
  email: z.string(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  company: z.string().nullable(),
  mailboxEmail: z.string().nullable(),
  state: z.enum(["active", "completed", "replied", "unsubscribed", "bounced", "stopped", "failed"]),
  stepsSent: z.number(),
  nextSendAt: nts,
  lastError: z.string().nullable(),
  refused: z.boolean().describe("Someone chose \"Don't send\" for this person. It can be undone"),
  lastSentAt: nts,
});
const ThreadMessage = z.object({
  id: z.string(),
  direction: z.enum(["in", "out"]),
  step: z.number().nullable(),
  subject: z.string().nullable(),
  body: z.string(),
  sentAt: ts,
});
export const Reply = z.object({
  id: z.string(),
  from: z.string(),
  subject: z.string().nullable(),
  body: z.string(),
  intent: z.string().nullable(),
  receivedAt: ts,
  handledAt: nts,
  sequenceId: z.string().nullable(),
  sequenceName: z.string().nullable(),
  row: jsonObject.nullable(),
  thread: z.array(ThreadMessage),
});
export const RepliesPage = z.object({
  replies: z.array(Reply),
  next: z.string().nullable().describe("Pass as `before` for the next, older page. Null on the last one"),
  conversations: z.number().describe("How many conversations match in all, on every page"),
});
export const Draft = z.object({
  id: z.string(),
  body: z.string(),
  status: z.enum(["pending", "sent", "discarded"]),
  updatedAt: ts,
  replyId: z.string(),
  to: z.string(),
  replySubject: z.string().nullable(),
  replyBody: z.string(),
  intent: z.string().nullable(),
  row: jsonObject.nullable(),
  thread: z.array(ThreadMessage),
});
export const ConnectedApp = z.object({ id: z.string(), name: z.string(), userEmail: z.string(), createdAt: ts, lastUsedAt: nts });
export const Billing = z.union([
  z.object({ enabled: z.literal(false) }),
  z.object({
    enabled: z.literal(true),
    plan: z.enum(["free", "pro"]),
    status: z.string().nullable(),
    current_period_end: nts,
    cancel_at_period_end: z.boolean(),
    has_customer: z.boolean(),
    balance: z.number(),
    pro_monthly_credits: z.number(),
    credit_pack: z.number(),
    interval: z.enum(["month", "year"]).nullable().describe("How the current Pro subscription is billed"),
    prices: z.object({ month: z.number(), year: z.number().nullable().describe("Null when annual Pro isn't sold here") }).describe("Pro in US dollars"),
  }),
]);
export const Credits = z.object({
  enabled: z.boolean(),
  balance: z.number().nullable(),
  plan: z.enum(["free", "pro"]).optional(),
  buy_url: z.string().optional().describe("Where a person buys credits: only on Meerko Cloud"),
});
export const Pipeline = z.object({
  tableId: z.string().nullable(),
  stages: z.record(stage, z.number()),
  total: z.number(),
  replied: z
    .number()
    .describe("People who replied (not auto-replies, bounces or unsubscribes), each counted once, including leads since moved past the replied stage"),
});
export const ProviderKey = z.object({ provider: z.string(), last4: z.string(), createdAt: ts });
export const Url = z.object({ url: z.string() });

export const Website = z.object({
  url: z.string().describe("The page read, after redirects"),
  title: z.string().nullable(),
  description: z.string().nullable(),
  headings: z.array(z.string()),
  text: z.string().describe("Visible text, capped at 6,000 characters"),
  truncated: z.boolean(),
});

const icpList = z.array(z.string().trim().min(1).max(120)).max(50);
export const icpInput = z.object({
  summary: z.string().trim().max(500).optional().describe("One line: who you sell to, e.g. 'Owner-run consumer brands that sell on Instagram'"),
  industries: icpList.optional().describe("LinkedIn industry names, e.g. 'Software Development'"),
  countries: z
    .array(z.string().trim().min(1).max(120))
    .max(50)
    .superRefine((values, ctx) => {
      const message = unknownCountries(values);
      if (message) ctx.addIssue({ code: "custom", message });
    })
    .optional()
    .describe("Countries by name in any main language, or by alpha-2 code: 'Spain', 'España' and 'ES' are the same. Saved as codes"),
  headcount: z.object({ min: z.number().int().min(0).optional(), max: z.number().int().min(0).optional() }).optional().describe("Company size range"),
  titles: icpList.optional().describe("Buyer job titles, in every language you sell in"),
  keywords: icpList.optional().describe("Words a good fit's description or title mentions"),
  exclude: icpList.optional().describe("Words that rule a lead out, e.g. 'agency', 'Intern'"),
});
export const Icp = icpInput.extend({ countries: z.array(z.string()).optional().describe("Alpha-2 country codes, e.g. ES, US") });

export const icpReviewInput = z.object({
  rows: z
    .array(z.object({ row_id: z.string(), adjust: z.number().int().min(-30).max(30).nullable().describe("Move the score by up to ±30; null clears it"), note: z.string().max(300).optional().describe("Why, in one line") }))
    .min(1)
    .max(200),
});
