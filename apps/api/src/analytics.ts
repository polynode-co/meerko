import { PostHog } from "posthog-node";
import { setOnceProperties } from "./lifecycle/sequence.ts";

/**
 * Product events the API sends to PostHog. snake_case, past tense, one emitter each, never built by
 * string interpolation. Never prefix with `mcp_`: PostHog's MCP analytics owns `$mcp_*` (see /mcp).
 */
export const EVENTS = {
  signUp: "sign_up",
  signInCompleted: "sign_in_completed",
  apiKeyCreated: "api_key_created",
  aiClientConnected: "ai_client_connected",
  mailboxConnected: "mailbox_connected",
  mailboxDisconnected: "mailbox_disconnected",
  creditsLow: "credits_low",
  /** A lead search that saved leads to a table. The other ways one ends are the three events below. */
  leadsSearched: "leads_searched",
  /** A free count of how many leads match (find_leads count_only): nothing saved, no credits spent. */
  leadsCounted: "leads_counted",
  /** A search that ran and saved nothing, because nobody matched. */
  leadsSearchEmpty: "leads_search_empty",
  /** A count or a search that ended in an error; `reason` says which (lead-search-events.ts). */
  leadsSearchFailed: "leads_search_failed",
  sendingModeSet: "sending_mode_set",
  emailsApproved: "emails_approved",
  digestToggled: "digest_toggled",
  profileAnswered: "profile_answered",
  websiteRead: "website_read",
  icpSet: "icp_set",
  rowsEnriched: "rows_enriched",
  /** One provider's lookups of one field in an enrichment call (enrichment-events.ts), next to its `rows_enriched`. */
  enrichmentProviderUsed: "enrichment_provider_used",
  sequenceStarted: "sequence_started",
  checkoutStarted: "checkout_started",
  subscriptionChanged: "subscription_changed",
  creditsPurchased: "credits_purchased",
  /** A refund or dispute took bought credits back, or a won dispute returned them (`credits` is the signed change). */
  creditsReversed: "credits_reversed",
  /** A Pro renewal's first payment attempt failed; one per owner of the paying workspace, for the lifecycle email. */
  paymentFailed: "payment_failed",
  routineCreated: "routine_created",
  routineTriggerSet: "routine_trigger_set",
  routineRunStarted: "routine_run_started",
  slackConnected: "slack_connected",
  crmConnected: "crm_connected",
  workspaceCreated: "workspace_created",
  selfHostPinged: "self_host_pinged",
} as const;
export type EventName = (typeof EVENTS)[keyof typeof EVENTS];

/**
 * A sign-up's source, from the query the web app passes to /auth/google/start (apps/web/src/lib/attribution.ts):
 * UTM tags, the referring site and the landing page, as `sign_up` properties. It's how signups are attributed for
 * visitors who said no to the analytics cookie. Unknown keys and odd values are dropped.
 */
export function signupSource(query: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 100) : null);
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
    const v = text(query[k]);
    if (v) out[k] = v;
  }
  const ref = text(query.ref ?? query.referrer_domain);
  if (ref && /^[a-z0-9.-]+(:\d+)?$/i.test(ref)) out.referrer_domain = ref.toLowerCase();
  const landing = text(query.landing ?? query.landing_path);
  if (landing?.startsWith("/")) out.landing_path = landing;
  return out;
}

export interface CaptureInput {
  /** The user, the same id as their `sign_up` (for an API key, who made it). The workspace only when it has no person. */
  distinctId: string;
  event: EventName;
  workspaceId?: string;
  properties?: Record<string, unknown>;
  /** Person properties. */
  set?: Record<string, unknown>;
}

export interface Analytics {
  /** Null when POSTHOG_API_KEY isn't set (local runs, self-hosting): nothing is sent. */
  readonly posthog: PostHog | null;
  /** Properties every event and exception carries. */
  readonly common: { app_env: string; $release?: string };
  /**
   * Never throws; resolves once the event is sent, since Cloud Run throttles CPU after the response, or after
   * CAPTURE_WAIT_MS when PostHog is slow or down, so an outage there can't hold up the request.
   */
  capture(input: CaptureInput): Promise<void>;
  captureException(err: unknown, distinctId?: string, properties?: Record<string, unknown>): Promise<void>;
}

/** The longest a request waits for PostHog. Its client retries for over a minute; that carries on in the background. */
export const CAPTURE_WAIT_MS = 2_000;

export function createAnalytics(env: NodeJS.ProcessEnv = process.env): Analytics {
  const common = { app_env: env.APP_ENV || "local", ...(env.COMMIT_SHA ? { $release: env.COMMIT_SHA } : {}) };
  const posthog = env.POSTHOG_API_KEY
    ? new PostHog(env.POSTHOG_API_KEY, { host: env.POSTHOG_HOST || "https://eu.i.posthog.com", flushAt: 1, flushInterval: 0 })
    : null;
  /** Owns failures that belong to no user, e.g. the Scheduler tick. */
  const serviceId = `service:api:${common.app_env}`;

  return {
    posthog,
    common,
    async capture({ distinctId, event, workspaceId, properties, set }) {
      if (!posthog) return;
      try {
        // A milestone event also marks the person, once, so the onboarding emails know which steps are done
        // (apps/api/src/lifecycle/sequence.ts).
        const setOnce = setOnceProperties(event, properties);
        const now = new Date().toISOString();
        posthog.capture({
          distinctId,
          event,
          properties: {
            ...properties,
            ...common,
            surface: "api",
            ...(set ? { $set: set } : {}),
            ...(setOnce.length ? { $set_once: Object.fromEntries(setOnce.map((p) => [p, now])) } : {}),
          },
          ...(workspaceId ? { groups: { workspace: workspaceId } } : {}),
        });
        const sent = posthog.flush().catch((err: unknown) => console.error("posthog capture failed:", err));
        let timer: NodeJS.Timeout | undefined;
        const waited = new Promise<void>((resolve) => (timer = setTimeout(resolve, CAPTURE_WAIT_MS)));
        await Promise.race([sent, waited]);
        clearTimeout(timer);
      } catch (err) {
        console.error("posthog capture failed:", err);
      }
    },
    async captureException(err, distinctId, properties) {
      if (!posthog) return;
      try {
        await posthog.captureExceptionImmediate(err, {
          distinctId: distinctId ?? serviceId,
          properties: { ...properties, ...common, surface: "api" },
        });
      } catch (e) {
        console.error("posthog captureException failed:", e);
      }
    },
  };
}
