/**
 * Holds the sync until the pictures in the new emails exist. The API and the web app deploy side by side from the same
 * push, and the web app, which serves the pictures (`apps/web/public/email/`), is often live a minute after the API's
 * `sync-lifecycle-emails` step runs, or not at all when its build fails. PostHog sends whatever was written last, so
 * writing too early means emails with a missing banner.
 */
import type { PostHogEnv } from "./index.ts";
import { syncLifecycleEmails, type PostHogApi, type SyncEmail, type SyncResult } from "./posthog-sync.ts";
import { SITE } from "./shell.ts";

/**
 * How long prd waits for the web app. The API's build may take 20 minutes (core-infrastructure apps/meerko/app/build.tf)
 * and has needed up to 4 with this step last; the web app has finished up to 95 seconds after it (33 releases, 2026-12-30).
 */
export const PICTURES_WAIT_MS = 5 * 60_000;
const RETRY_MS = 10_000;
/** One request's limit, so a server that never answers counts as a miss. */
const REQUEST_MS = 10_000;

export interface MissingPicture {
  url: string;
  /** "404", "200 but text/html", or the network error. */
  why: string;
}

export interface PictureDeps {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<unknown>;
  now?: () => number;
  log?: (line: string) => void;
}

/**
 * The pictures meerko.ai serves for the emails this env sends, once each. The signature's photo lives on another site
 * and doesn't ship with this repo, so it's no reason to hold a release.
 */
export function emailPictures(emails: readonly SyncEmail[]): string[] {
  const all = emails.filter((e) => e.target).flatMap((e) => [...e.html.matchAll(/<img\b[^>]*?\ssrc="([^"]+)"/g)].map((m) => m[1]!));
  return [...new Set(all)].filter((url) => url.startsWith(`${SITE}/`));
}

async function missingPictures(urls: readonly string[], fetchImpl: typeof fetch): Promise<MissingPicture[]> {
  const checked = await Promise.all(
    urls.map(async (url) => {
      try {
        const res = await fetchImpl(url, { cache: "no-store", signal: AbortSignal.timeout(REQUEST_MS) });
        await res.body?.cancel();
        const type = res.headers.get("content-type") ?? "no content type";
        if (res.status !== 200) return { url, why: String(res.status) };
        return type.startsWith("image/") ? null : { url, why: `200 but ${type}` };
      } catch (error) {
        return { url, why: error instanceof Error ? error.message : String(error) };
      }
    }),
  );
  return checked.filter((p) => p !== null);
}

/** Checks until every picture loads or `waitMs` is over, and returns those still missing. 0 checks once. */
export async function waitForPictures(urls: readonly string[], waitMs: number, deps: PictureDeps = {}): Promise<MissingPicture[]> {
  const { fetch: fetchImpl = fetch, sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms)), now = Date.now, log = console.log } = deps;
  const end = now() + waitMs;
  for (;;) {
    // All of them each time: while a new web revision takes over, one can load from it and the next from the old one.
    const missing = await missingPictures(urls, fetchImpl);
    if (missing.length === 0 || now() + RETRY_MS > end) return missing;
    log(`Waiting for the web app: ${missing.length} of ${urls.length} email pictures don't load yet (${missing[0]!.url}: ${missing[0]!.why}).`);
    await sleep(RETRY_MS);
  }
}

/**
 * `--apply`: pushes the emails once their pictures load.
 *
 * - prd waits up to {@link PICTURES_WAIT_MS}, and with a picture still missing writes nothing (`results` is null), so
 *   PostHog goes on sending the emails it has.
 * - dev looks once and pushes either way. Its emails also load their pictures from meerko.ai, where a new one arrives
 *   with the next prd release, and it's where a new email is tried before that. `missing` says which won't show yet.
 */
export async function applyLifecycleEmails(
  emails: readonly SyncEmail[],
  api: PostHogApi,
  env: PostHogEnv,
  deps: PictureDeps = {},
): Promise<{ results: SyncResult[] | null; missing: MissingPicture[] }> {
  const missing = await waitForPictures(emailPictures(emails), env === "prd" ? PICTURES_WAIT_MS : 0, deps);
  if (env === "prd" && missing.length > 0) return { results: null, missing };
  return { results: await syncLifecycleEmails(emails, api, { apply: true }), missing };
}
