// OAuth 2.1 authorization server for remote MCP clients (Claude Code, Cursor, Codex…) and the CLI, as the
// MCP authorization spec describes: dynamic client registration (RFC 7591), the authorization code flow
// with PKCE (S256 only), and short-lived access tokens with a rotating refresh token.
// The person approves an app on the dashboard's consent page; the app then acts on that workspace.
import { createHash, createHmac, randomBytes } from "node:crypto";
import { and, desc, eq, gt, lte, notInArray, or, memberships, oauthClients, oauthCodes, oauthGrants, sql, users, workspaces, type Db } from "@meerko/db";
import { clientDisplayName, httpsUri } from "./oauth-logo.ts";
import type { SecretBox } from "./provider-keys.ts";

const ACCESS_PREFIX = "mo_";
const REFRESH_PREFIX = "mr_";
const CODE_PREFIX = "mx_";
const ACCESS_TTL_MS = 60 * 60_000;
const REFRESH_TTL_MS = 60 * 24 * 60 * 60_000;
/** How long a replaced refresh token still answers, for a client that lost the response or refreshed twice at once. */
const REFRESH_GRACE_MS = 60_000;
/** Connections kept per app, person and workspace. Past it, the one refreshed longest ago goes. */
const MAX_GRANTS_PER_APP = 20;
const CODE_TTL_MS = 10 * 60_000;
/** How long the consent page has to approve a request. */
const REQUEST_TTL_MS = 15 * 60_000;
const TOUCH_EVERY_MS = 60 * 60_000;
const UNUSED_CLIENT_TTL_MS = 24 * 60 * 60_000;

/**
 * The one OAuth scope: the whole workspace, which is what every token grants. It exists for clients
 * that won't register without a scope (Muse). A client may ask for it, for nothing, or for a scope we
 * don't know: the request is never refused over its scope, and every token is granted this one.
 */
export const OAUTH_SCOPE = "meerko";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const token = (prefix: string) => prefix + randomBytes(32).toString("base64url");
const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

/** An OAuth error response: `error` is the RFC 6749 code, the message its description. */
export class OAuthError extends Error {
  constructor(
    public error: "invalid_request" | "invalid_client" | "invalid_grant" | "unsupported_grant_type" | "invalid_redirect_uri" | "invalid_client_metadata",
    message: string,
  ) {
    super(message);
  }
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);
const BLOCKED_SCHEMES = new Set(["javascript:", "data:", "file:", "vbscript:", "about:", "blob:"]);

/** https, http on loopback (native apps and CLIs), or an app's own scheme (e.g. cursor://). No fragments. */
export function isValidRedirectUri(uri: string) {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return false;
  }
  if (url.hash || BLOCKED_SCHEMES.has(url.protocol)) return false;
  if (url.protocol === "http:") return LOOPBACK.has(url.hostname);
  return true;
}

/** Exact match, except that loopback redirects may use any port (RFC 8252 §7.3). */
function redirectUriMatches(registered: string[], given: string) {
  if (registered.includes(given)) return true;
  let g: URL;
  try {
    g = new URL(given);
  } catch {
    return false;
  }
  if (g.protocol !== "http:" || !LOOPBACK.has(g.hostname)) return false;
  return registered.some((r) => {
    const u = new URL(r);
    return u.protocol === "http:" && u.hostname === g.hostname && u.pathname === g.pathname && u.search === g.search;
  });
}

/**
 * `logoUri` and `clientUri` are kept only when they're https URLs (RFC 7591 §2 lets the server ignore
 * the rest): the consent page fetches the logo from them, never the browser.
 */
export async function registerOAuthClient(db: Db, input: { name?: string; redirectUris: string[]; logoUri?: unknown; clientUri?: unknown }) {
  if (input.redirectUris.length === 0 || input.redirectUris.length > 10) throw new OAuthError("invalid_redirect_uri", "Give 1 to 10 redirect_uris");
  const bad = input.redirectUris.find((u) => !isValidRedirectUri(u));
  if (bad) throw new OAuthError("invalid_redirect_uri", `Redirect URI not allowed: ${bad}`);
  const name = (input.name?.trim() || "MCP client").slice(0, 100);
  // Some clients register again on every reconnect; drop registrations that never got access.
  await db
    .delete(oauthClients)
    .where(and(lte(oauthClients.createdAt, new Date(Date.now() - UNUSED_CLIENT_TTL_MS)), sql`not exists (select 1 from ${oauthGrants} where ${oauthGrants.clientId} = ${oauthClients.id})`));
  const [client] = await db
    .insert(oauthClients)
    .values({ name, redirectUris: input.redirectUris, logoUri: httpsUri(input.logoUri), clientUri: httpsUri(input.clientUri) })
    .returning();
  return client!;
}

export async function getOAuthClient(db: Db, clientId: string) {
  if (!isUuid(clientId)) return null;
  const [client] = await db.select().from(oauthClients).where(eq(oauthClients.id, clientId));
  return client ?? null;
}

export interface AuthorizationRequest {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  state?: string;
}

/**
 * Checks an /authorize request and seals it for the consent page. Errors before the redirect URI is
 * known to be the client's are thrown (shown to the person), never redirected (RFC 6749 §4.1.2.1).
 * `scope` isn't checked: whatever it says, the grant is OAUTH_SCOPE.
 */
export async function startAuthorization(db: Db, box: SecretBox, q: Record<string, string | undefined>) {
  const client = q.client_id ? await getOAuthClient(db, q.client_id) : null;
  if (!client) throw new OAuthError("invalid_client", "Unknown client_id. Remove the server from your app and add it again.");
  if (!q.redirect_uri || !redirectUriMatches(client.redirectUris, q.redirect_uri)) {
    throw new OAuthError("invalid_redirect_uri", "redirect_uri isn't one this client registered.");
  }
  const toClient = (error: string, description: string) => errorRedirect(q.redirect_uri!, error, description, q.state);
  if (q.response_type !== "code") return { redirect: toClient("unsupported_response_type", "Only response_type=code is supported") };
  if (!q.code_challenge || q.code_challenge_method !== "S256") {
    return { redirect: toClient("invalid_request", "PKCE is required: send code_challenge with code_challenge_method=S256") };
  }
  const request: AuthorizationRequest & { exp: number } = {
    clientId: client.id,
    redirectUri: q.redirect_uri,
    codeChallenge: q.code_challenge,
    state: q.state,
    exp: Date.now() + REQUEST_TTL_MS,
  };
  return { request: Buffer.from(box.encrypt(JSON.stringify(request)), "base64").toString("base64url") };
}

function openRequest(box: SecretBox, sealed: string): AuthorizationRequest {
  let req: (AuthorizationRequest & { exp?: number }) | null = null;
  try {
    req = JSON.parse(box.decrypt(Buffer.from(sealed, "base64url").toString("base64")));
  } catch {}
  if (!req?.exp || req.exp < Date.now()) throw new OAuthError("invalid_request", "This approval link expired. Start connecting again from your app.");
  return req;
}

function errorRedirect(redirectUri: string, error: string, description: string, state?: string) {
  const url = new URL(redirectUri);
  url.searchParams.set("error", error);
  url.searchParams.set("error_description", description);
  if (state) url.searchParams.set("state", state);
  return url.toString();
}

/**
 * What the consent page shows: which app is asking, and where it'll send you back. `client` is what
 * clientLogo() needs to find its logo.
 */
export async function describeAuthorization(db: Db, box: SecretBox, sealed: string) {
  const req = openRequest(box, sealed);
  const client = await getOAuthClient(db, req.clientId);
  if (!client) throw new OAuthError("invalid_client", "This app is no longer registered. Start connecting again from your app.");
  const target = new URL(req.redirectUri);
  const redirectTo = target.protocol === "http:" || target.protocol === "https:" ? target.host : target.protocol.replace(/:$/, "");
  return { clientName: clientDisplayName(client, redirectTo), redirectTo, client };
}

/** The person said yes: issues a one-time code and returns where to send their browser. */
export async function approveAuthorization(db: Db, box: SecretBox, sealed: string, who: { userId: string; workspaceId: string }, issuer: string) {
  const req = openRequest(box, sealed);
  if (!(await getOAuthClient(db, req.clientId))) throw new OAuthError("invalid_client", "This app is no longer registered.");
  await db.delete(oauthCodes).where(lte(oauthCodes.expiresAt, new Date()));
  const code = token(CODE_PREFIX);
  await db.insert(oauthCodes).values({
    codeHash: hash(code),
    clientId: req.clientId,
    userId: who.userId,
    workspaceId: who.workspaceId,
    redirectUri: req.redirectUri,
    codeChallenge: req.codeChallenge,
    expiresAt: new Date(Date.now() + CODE_TTL_MS),
  });
  const url = new URL(req.redirectUri);
  url.searchParams.set("code", code);
  if (req.state) url.searchParams.set("state", req.state);
  url.searchParams.set("iss", issuer); // RFC 9207
  return url.toString();
}

/** The person said no. */
export function denyAuthorization(box: SecretBox, sealed: string) {
  const req = openRequest(box, sealed);
  return errorRedirect(req.redirectUri, "access_denied", "The request was declined", req.state);
}

interface TokenPair {
  access: string;
  refresh: string;
}

/** What a grant stores for a pair issued now. */
const pairValues = ({ access, refresh }: TokenPair) => ({
  accessHash: hash(access),
  accessExpiresAt: new Date(Date.now() + ACCESS_TTL_MS),
  refreshHash: hash(refresh),
  refreshExpiresAt: new Date(Date.now() + REFRESH_TTL_MS),
});

/**
 * The pair that replaces a refresh token. Derived, not random, so a retry can be given the same pair although only
 * hashes are stored: it takes both the old token (only the client has it) and the salt (only the database has it).
 */
function nextPair(refreshToken: string, salt: string): TokenPair {
  const derive = (use: string) => createHmac("sha256", salt).update(`${use}:${refreshToken}`).digest("base64url");
  return { access: ACCESS_PREFIX + derive("access"), refresh: REFRESH_PREFIX + derive("refresh") };
}

/** `scope` is the granted scope (RFC 6749 §5.1), which may differ from what the client asked for. */
const tokenResponse = ({ access, refresh }: TokenPair, accessExpiresAt: Date) => ({
  access_token: access,
  token_type: "Bearer" as const,
  expires_in: Math.max(0, Math.round((accessExpiresAt.getTime() - Date.now()) / 1000)),
  refresh_token: refresh,
  scope: OAUTH_SCOPE,
});

/** One app's grants for one person in one workspace: a single row in Connections → Your agent. */
const sameApp = (g: { clientId: string; userId: string; workspaceId: string }) =>
  and(eq(oauthGrants.clientId, g.clientId), eq(oauthGrants.userId, g.userId), eq(oauthGrants.workspaceId, g.workspaceId));

/** authorization_code grant: checks the code, the client, the redirect URI and the PKCE verifier. */
export async function exchangeOAuthCode(db: Db, input: { code?: string; clientId?: string; redirectUri?: string; codeVerifier?: string }) {
  if (!input.code || !input.clientId || !input.codeVerifier) throw new OAuthError("invalid_request", "code, client_id and code_verifier are required");
  if (!input.code.startsWith(CODE_PREFIX)) throw new OAuthError("invalid_grant", "Invalid authorization code");
  // Deleting first makes the code single-use even under concurrent requests.
  const [row] = await db.delete(oauthCodes).where(eq(oauthCodes.codeHash, hash(input.code))).returning();
  if (!row || row.expiresAt <= new Date()) throw new OAuthError("invalid_grant", "Invalid or expired authorization code");
  if (row.clientId !== input.clientId) throw new OAuthError("invalid_grant", "The code was issued to another client");
  if (input.redirectUri !== undefined && input.redirectUri !== row.redirectUri) throw new OAuthError("invalid_grant", "redirect_uri doesn't match");
  const challenge = createHash("sha256").update(input.codeVerifier).digest("base64url");
  if (challenge !== row.codeChallenge) throw new OAuthError("invalid_grant", "PKCE verification failed");
  const pair = { access: token(ACCESS_PREFIX), refresh: token(REFRESH_PREFIX) };
  const values = pairValues(pair);
  // The person's other connections of this app stay: ChatGPT is one client for everyone, so a second chat or Codex
  // looks like the same install. Only the expired ones and those past the cap go.
  await db.insert(oauthGrants).values({ clientId: row.clientId, userId: row.userId, workspaceId: row.workspaceId, ...values });
  const kept = db.select({ id: oauthGrants.id }).from(oauthGrants).where(sameApp(row)).orderBy(desc(oauthGrants.refreshExpiresAt)).limit(MAX_GRANTS_PER_APP);
  await db.delete(oauthGrants).where(and(sameApp(row), or(lte(oauthGrants.refreshExpiresAt, new Date()), notInArray(oauthGrants.id, kept))));
  return tokenResponse(pair, values.accessExpiresAt);
}

/**
 * refresh_token grant. Each refresh token is replaced on use: the response carries the new one. For REFRESH_GRACE_MS
 * after that, the old token gets the same response again, so a lost response or a double refresh doesn't sign the app out.
 */
export async function refreshOAuthToken(db: Db, input: { refreshToken?: string; clientId?: string }) {
  if (!input.refreshToken?.startsWith(REFRESH_PREFIX)) throw new OAuthError("invalid_grant", "Invalid refresh token");
  const used = hash(input.refreshToken);
  const [grant] = await db
    .select()
    .from(oauthGrants)
    .where(or(eq(oauthGrants.refreshHash, used), eq(oauthGrants.previousRefreshHash, used)));
  if (!grant) throw new OAuthError("invalid_grant", "Invalid or expired refresh token");
  if (input.clientId && grant.clientId !== input.clientId) throw new OAuthError("invalid_grant", "The token was issued to another client");

  if (grant.refreshHash === used) {
    if (grant.refreshExpiresAt <= new Date()) throw new OAuthError("invalid_grant", "Invalid or expired refresh token");
    const salt = randomBytes(32).toString("base64url");
    const pair = nextPair(input.refreshToken, salt);
    const values = pairValues(pair);
    // Only while the token is still the current one: of two refreshes at once, the second finds it replaced.
    const rotated = await db
      .update(oauthGrants)
      .set({ ...values, previousRefreshHash: used, previousRefreshExpiresAt: new Date(Date.now() + REFRESH_GRACE_MS), rotationSalt: salt })
      .where(and(eq(oauthGrants.id, grant.id), eq(oauthGrants.refreshHash, used)))
      .returning({ id: oauthGrants.id });
    if (rotated.length) return tokenResponse(pair, values.accessExpiresAt);
  }

  const [replaced] = await db
    .select()
    .from(oauthGrants)
    .where(and(eq(oauthGrants.previousRefreshHash, used), gt(oauthGrants.previousRefreshExpiresAt, new Date())));
  const pair = replaced?.rotationSalt ? nextPair(input.refreshToken, replaced.rotationSalt) : null;
  // The hash differs if the grant was rotated by code that doesn't keep the previous token (an older revision mid-deploy).
  if (!replaced || !pair || hash(pair.refresh) !== replaced.refreshHash) throw new OAuthError("invalid_grant", "Invalid or expired refresh token");
  return tokenResponse(pair, replaced.accessExpiresAt);
}

/** Resolves an access token to its workspace and person, or null if unknown, expired, or they left the workspace. */
export async function verifyAccessToken(db: Db, accessToken: string) {
  if (!accessToken.startsWith(ACCESS_PREFIX)) return null;
  const [row] = await db
    .select({
      grantId: oauthGrants.id,
      expiresAt: oauthGrants.accessExpiresAt,
      lastUsedAt: oauthGrants.lastUsedAt,
      userId: users.id,
      email: users.email,
      workspaceId: workspaces.id,
      workspaceName: workspaces.name,
      clientName: oauthClients.name,
    })
    .from(oauthGrants)
    .innerJoin(users, eq(oauthGrants.userId, users.id))
    .innerJoin(workspaces, eq(oauthGrants.workspaceId, workspaces.id))
    .innerJoin(oauthClients, eq(oauthGrants.clientId, oauthClients.id))
    .innerJoin(memberships, and(eq(memberships.userId, oauthGrants.userId), eq(memberships.workspaceId, oauthGrants.workspaceId)))
    .where(eq(oauthGrants.accessHash, hash(accessToken)));
  if (!row || row.expiresAt <= new Date()) return null;
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > TOUCH_EVERY_MS) {
    await db.update(oauthGrants).set({ lastUsedAt: new Date() }).where(eq(oauthGrants.id, row.grantId));
  }
  return row;
}

/** RFC 7009: revokes the grant behind an access or refresh token. Unknown tokens are not an error. */
export async function revokeOAuthToken(db: Db, anyToken: string) {
  const h = hash(anyToken);
  if (anyToken.startsWith(ACCESS_PREFIX)) await db.delete(oauthGrants).where(eq(oauthGrants.accessHash, h));
  else if (anyToken.startsWith(REFRESH_PREFIX)) await db.delete(oauthGrants).where(or(eq(oauthGrants.refreshHash, h), eq(oauthGrants.previousRefreshHash, h)));
}

/**
 * Apps with access to the workspace, for Connections → Your agent. One row per app and person, however many
 * connections they have: `id` and `createdAt` are the newest one's, `lastUsedAt` the latest use of any.
 */
export async function listConnectedApps(db: Db, workspaceId: string) {
  const grants = await db
    .select({
      id: oauthGrants.id,
      clientId: oauthGrants.clientId,
      userId: oauthGrants.userId,
      name: oauthClients.name,
      userEmail: users.email,
      createdAt: oauthGrants.createdAt,
      lastUsedAt: oauthGrants.lastUsedAt,
    })
    .from(oauthGrants)
    .innerJoin(oauthClients, eq(oauthGrants.clientId, oauthClients.id))
    .innerJoin(users, eq(oauthGrants.userId, users.id))
    .where(and(eq(oauthGrants.workspaceId, workspaceId), gt(oauthGrants.refreshExpiresAt, new Date())))
    .orderBy(desc(oauthGrants.createdAt));
  const apps = new Map<string, { id: string; name: string; userEmail: string; createdAt: Date; lastUsedAt: Date | null }>();
  for (const { clientId, userId, ...grant } of grants) {
    const key = `${clientId}:${userId}`;
    const app = apps.get(key);
    if (!app) apps.set(key, grant);
    else if (grant.lastUsedAt && (!app.lastUsedAt || grant.lastUsedAt > app.lastUsedAt)) app.lastUsedAt = grant.lastUsedAt;
  }
  return [...apps.values()];
}

/** Disconnects an app: removes every connection its row in listConnectedApps stands for, not only the one named. */
export async function revokeConnectedApp(db: Db, workspaceId: string, grantId: string) {
  if (!isUuid(grantId)) return;
  const [grant] = await db.select().from(oauthGrants).where(and(eq(oauthGrants.id, grantId), eq(oauthGrants.workspaceId, workspaceId)));
  if (grant) await db.delete(oauthGrants).where(sameApp(grant));
}
