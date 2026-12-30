import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { MeerkoApiError, MeerkoClient } from "@meerko/sdk";
import { actionCall } from "./action-call";

/**
 * Holds the dashboard's credential: a session token (`ms_…`) from Google or an email link, or an API key
 * (`mk_…`) on self-hosted installs with neither. The API accepts either as a Bearer token.
 */
export const SESSION_COOKIE = "meerko_session";
export const apiUrl = () => process.env.MEERKO_API_URL ?? "http://localhost:8787";
/**
 * The API as browsers and agents reach it: sign-in redirects, the MCP URL, examples in the docs. The same as
 * apiUrl() unless MEERKO_PUBLIC_URL says otherwise, as in Docker Compose, where this server calls http://api:8080.
 */
export const publicApiUrl = () => process.env.MEERKO_PUBLIC_URL || apiUrl();

const THIRTY_DAYS_S = 60 * 60 * 24 * 30;

/** Only callable from a Server Function or Route Handler (pages can't set cookies). */
export async function setSessionCookie(token: string, expiresAt?: Date) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    ...(expiresAt ? { expires: expiresAt } : { maxAge: THIRTY_DAYS_S }),
  });
}

/** Every API call of a server action, so `perform` can tell the browser when one was refused or never got through. */
const watched: typeof fetch = async (input, init) => {
  const call = actionCall.getStore();
  if (!call) return fetch(input, init);
  let res: Response;
  try {
    res = await fetch(input, init);
  } catch (err) {
    call.unreachable = true;
    throw err;
  }
  const json = res.headers.get("content-type")?.includes("json");
  // A gateway's own error page: the API answers in JSON.
  if ([502, 503, 504].includes(res.status) && !json) call.unreachable = true;
  if (res.status === 409 && json) {
    const body = (await res.clone().json().catch(() => null)) as { code?: string; workspace?: { id: string; name: string } } | null;
    if (body?.code === "workspace_changed" && body.workspace) call.moved = body.workspace;
  }
  return res;
};

/**
 * API client for the session, whichever workspace it's in: for drawing pages, and for the few actions that aren't
 * about the workspace on screen (switching, making a new one). Sends anyone without a credential to /login.
 */
export async function session() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) redirect("/login");
  return new MeerkoClient({ apiUrl: apiUrl(), apiKey: token, fetch: watched });
}

/**
 * API client for a server action: it only works in the workspace the page was drawn for. When the session has moved to
 * another since, the API refuses every call, so nothing is saved in the wrong one. Actions reach it through `perform`.
 */
export async function meerko() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) redirect("/login");
  const workspace = actionCall.getStore()?.workspace;
  if (!workspace) throw new Error("An action that writes must be called through components/app/act.ts, from a page wrapped in drawnFor");
  return new MeerkoClient({
    apiUrl: apiUrl(),
    apiKey: token,
    fetch: (input, init) => watched(input, { ...init, headers: { ...(init?.headers as Record<string, string>), "x-meerko-workspace": workspace } }),
  });
}

/** Runs an API read; an expired or revoked credential goes back to /login instead of crashing the page. */
export async function load<T>(fn: (client: MeerkoClient) => Promise<T>): Promise<T> {
  const client = await session();
  try {
    return await fn(client);
  } catch (err) {
    if (err instanceof MeerkoApiError && err.status === 401) redirect("/login?expired=1");
    throw err;
  }
}

/** `load` for the page of one thing: when it was deleted, the page's not-found.tsx says so instead of a server error. */
export async function loadOrGone<T>(fn: (client: MeerkoClient) => Promise<T>): Promise<T> {
  try {
    return await load(fn);
  } catch (err) {
    if (err instanceof MeerkoApiError && err.status === 404) notFound();
    throw err;
  }
}

/** Where to go after signing in (e.g. back to an app's consent page), kept across the Google round trip. */
export const NEXT_COOKIE = "meerko_next";

/** `next` if it's a path on this site, so sign-in can't be turned into an open redirect. */
export const safeNext = (next: string | null | undefined) => (next && /^\/(?![/\\])/.test(next) ? next : null);

/** The hosted MCP endpoint that agents connect to (they sign in with OAuth). */
export const mcpUrl = () => new URL("/mcp", publicApiUrl()).toString();
