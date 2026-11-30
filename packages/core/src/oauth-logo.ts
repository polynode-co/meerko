// The connecting app's logo on the OAuth consent page, in this order:
//   1. the https `logo_uri` the app registered, when it loads as an image;
//   2. a logo Meerko ships for an app it recognises by where it returns to (or, for a native app on a
//      loopback or its own scheme, by its name);
//   3. the favicon of the app's `client_uri`, or of its https redirect host;
//   4. nothing: the page shows a letter tile.
// Images come from the app, so they're fetched here, never hot-linked: public addresses only, https only,
// capped in size and time, sniffed to be an image, and cached. The page gets them as a data: URL, which an
// <img> renders without running scripts or loading anything else. Nothing from the app can stand for
// Meerko: images on Meerko's own hosts are skipped, and a name that claims to be Meerko is replaced.
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { isPrivateAddress } from "./routines/http.ts";

/** Apps whose logo the web app ships (apps/web/public/logos/agents). */
export const KNOWN_APPS = ["claude", "openai", "cursor", "gemini", "windsurf", "muse", "meerko_cli"] as const;
export type KnownApp = (typeof KNOWN_APPS)[number];

export type ClientLogo = { type: "image"; dataUrl: string } | { type: "known"; app: KnownApp } | null;

export interface OAuthClientLook {
  name: string;
  redirectUris: string[];
  logoUri: string | null;
  clientUri: string | null;
}

export interface ClientLogoOptions {
  fetch?: typeof fetch;
  /** DNS override (tests). */
  resolve?: (host: string) => Promise<string[]>;
  /** Hosts that are Meerko's own (the API's and the dashboard's), besides meerko.ai: never an app's logo. */
  ownHosts?: string[];
  /** How long the consent page waits; a slower logo keeps loading into the cache for the next view. */
  budgetMs?: number;
}

const IMAGE_BYTES_MAX = 256 * 1024;
const PAGE_BYTES_MAX = 512 * 1024;
const FETCH_TIMEOUT_MS = 4000;
const BUDGET_MS = 2500;
const MAX_REDIRECTS = 3;
const URI_MAX = 2048;
const HIT_TTL_MS = 24 * 60 * 60_000;
const MISS_TTL_MS = 60 * 60_000;
const CACHE_MAX = 500;
const USER_AGENT = "MeerkoBot/1.0 (+https://meerko.ai)";

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** An https URL without credentials, or null: what `logo_uri` and `client_uri` are kept as. */
export function httpsUri(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > URI_MAX) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname) return null;
    return url.toString();
  } catch {
    return null;
  }
}

const isMeerkoHost = (host: string, ownHosts: string[] = []) => {
  const h = host.toLowerCase().replace(/\.$/, "");
  return h === "meerko.ai" || h.endsWith(".meerko.ai") || ownHosts.some((o) => o.toLowerCase() === h);
};
const hostIs = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

function parse(uri: string) {
  try {
    return new URL(uri);
  } catch {
    return null;
  }
}

/** Where web apps return to, by host; native apps by their own URI scheme. */
const BY_HOST: [KnownApp, string[]][] = [
  ["claude", ["claude.ai", "claude.com", "anthropic.com"]],
  ["openai", ["chatgpt.com", "openai.com"]],
  ["cursor", ["cursor.com", "cursor.sh"]],
  ["gemini", ["gemini.google.com"]],
  ["windsurf", ["windsurf.com", "codeium.com"]],
  ["muse", ["muse.ai"]],
];
const BY_SCHEME: Record<string, KnownApp> = { "cursor:": "cursor", "windsurf:": "windsurf", "codeium:": "windsurf" };
const BY_NAME: [KnownApp, RegExp][] = [
  ["meerko_cli", /^meerko cli\b/i],
  ["claude", /claude/i],
  ["openai", /codex|openai|chatgpt/i],
  ["cursor", /cursor/i],
  ["gemini", /gemini/i],
  ["windsurf", /windsurf/i],
];

/**
 * The app we recognise, if any. A web app is known by its redirect hosts, all of which must belong to
 * the same app; a native app by its scheme, or else by the name it registered with (anyone on the
 * person's own machine could pick that name, as before).
 */
export function knownClientApp(client: Pick<OAuthClientLook, "name" | "redirectUris">): KnownApp | null {
  const urls = client.redirectUris.map(parse);
  if (urls.length === 0 || urls.some((u) => !u)) return null;
  // Each https or known-scheme redirect names an app (null: one we don't know); loopback and other app
  // schemes say nothing about which app it is.
  const named = new Set<KnownApp | null>();
  for (const u of urls as URL[]) {
    if (u.protocol === "https:") named.add(BY_HOST.find(([, hosts]) => hosts.some((h) => hostIs(u.hostname, h)))?.[0] ?? null);
    else if (BY_SCHEME[u.protocol]) named.add(BY_SCHEME[u.protocol]!);
    else if (u.protocol === "http:" && !LOOPBACK.has(u.hostname)) named.add(null);
  }
  if (named.size > 0) return named.size === 1 ? [...named][0]! : null;
  return BY_NAME.find(([, re]) => re.test(client.name))?.[0] ?? null;
}

/**
 * The name the consent page shows. An app that calls itself Meerko (other than the Meerko CLI on the
 * person's own machine) is shown by where it returns to instead, so it can't pass for Meerko.
 */
export function clientDisplayName(client: Pick<OAuthClientLook, "name" | "redirectUris">, redirectTo: string) {
  if (!/meerko/i.test(client.name)) return client.name;
  if (knownClientApp(client) === "meerko_cli") return client.name;
  return `An app at ${redirectTo}`;
}

const cache = new Map<string, { value: Promise<string | null>; expires: number }>();

/** Clears the image cache (tests). */
export function clearClientLogoCache() {
  cache.clear();
}

function cached(key: string, load: () => Promise<string | null>): Promise<string | null> {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  cache.delete(key);
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  const value = load().catch(() => null);
  const entry = { value, expires: Date.now() + HIT_TTL_MS };
  cache.set(key, entry);
  void value.then((v) => {
    if (v === null) entry.expires = Date.now() + MISS_TTL_MS;
  });
  return value;
}

interface Fetcher {
  fetch: typeof fetch;
  resolve: (host: string) => Promise<string[]>;
  ownHosts: string[];
}

async function isPublic(url: URL, f: Fetcher) {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  try {
    const addresses = isIP(host) ? [host] : await f.resolve(host);
    return addresses.length > 0 && !addresses.some(isPrivateAddress);
  } catch {
    return false;
  }
}

/** GETs a public https URL, re-checking every redirect; the body is read up to `max` bytes, or null if larger. */
async function getCapped(start: URL, accept: string, max: number, f: Fetcher): Promise<{ url: URL; type: string; body: Uint8Array } | null> {
  let url = start;
  for (let hop = 0; ; hop++) {
    if (url.protocol !== "https:" || url.username || url.password || isMeerkoHost(url.hostname, f.ownHosts) || !(await isPublic(url, f))) return null;
    const res = await f.fetch(url, { redirect: "manual", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), headers: { "user-agent": USER_AGENT, accept } });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      await res.body?.cancel().catch(() => {});
      if (!location || hop >= MAX_REDIRECTS) return null;
      url = new URL(location, url);
      continue;
    }
    if (!res.ok || !res.body) {
      await res.body?.cancel().catch(() => {});
      return null;
    }
    if (Number(res.headers.get("content-length") ?? 0) > max) {
      await res.body.cancel().catch(() => {});
      return null;
    }
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
    const body = new Uint8Array(size);
    let at = 0;
    for (const c of chunks) {
      body.set(c, at);
      at += c.byteLength;
    }
    return { url, type: res.headers.get("content-type") ?? "", body };
  }
}

/** The image's real type from its first bytes, whatever the server says; null if it isn't one we show. */
export function sniffImage(body: Uint8Array): string | null {
  const b = body;
  const starts = (...bytes: number[]) => bytes.every((x, i) => b[i] === x);
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x47, 0x49, 0x46, 0x38)) return "image/gif";
  if (starts(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  if (starts(0x00, 0x00, 0x01, 0x00)) return "image/x-icon";
  const head = new TextDecoder().decode(b.subarray(0, 1024)).replace(/^﻿/, "");
  // An SVG: its first element (after an XML declaration, doctype or comments) is <svg>.
  if (/^\s*(<\?xml[^>]*\?>\s*)?(<!--[\s\S]*?-->\s*|<!DOCTYPE[^>]*>\s*)*<svg[\s>]/i.test(head)) return "image/svg+xml";
  return null;
}

async function fetchImage(raw: string, f: Fetcher): Promise<string | null> {
  const url = parse(raw);
  if (!url) return null;
  return cached(`image:${url}`, async () => {
    const got = await getCapped(url, "image/*", IMAGE_BYTES_MAX, f);
    if (!got || got.body.byteLength === 0) return null;
    const type = sniffImage(got.body);
    if (!type) return null;
    return `data:${type};base64,${Buffer.from(got.body).toString("base64")}`;
  });
}

/** Icons a page links to, best first: an SVG, then the largest declared size, apple-touch-icon breaking ties. */
export function iconLinks(html: string, base: URL): URL[] {
  const found: { url: URL; score: number }[] = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = tag.match(/\brel\s*=\s*["']?([^"'>]+)/i)?.[1]?.toLowerCase() ?? "";
    if (!/(^|\s)(icon|apple-touch-icon)(\s|$)/.test(rel)) continue;
    const href = tag.match(/\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i);
    const value = href?.[1] ?? href?.[2] ?? href?.[3];
    if (!value) continue;
    let url: URL;
    try {
      url = new URL(value.replace(/&amp;/g, "&"), base);
    } catch {
      continue;
    }
    if (url.protocol !== "https:") continue;
    const type = tag.match(/\btype\s*=\s*["']([^"']+)/i)?.[1] ?? "";
    const sizes = (tag.match(/\bsizes\s*=\s*["']([^"']+)/i)?.[1] ?? "").toLowerCase();
    const size = sizes === "any" ? 512 : Math.max(0, ...sizes.split(/\s+/).map((s) => Number(s.split("x")[0]) || 0));
    const svg = /svg/i.test(type) || /\.svg(\?|$)/i.test(url.pathname);
    found.push({ url, score: (svg ? 10_000 : 0) + size + (rel.includes("apple-touch-icon") ? 180 : 0) });
  }
  return found.sort((a, b) => b.score - a.score).map((f) => f.url);
}

async function fetchFavicon(site: URL, f: Fetcher): Promise<string | null> {
  const origin = new URL(site.origin);
  return cached(`favicon:${origin}`, async () => {
    const page = await getCapped(site, "text/html", PAGE_BYTES_MAX, f).catch(() => null);
    const links = page && /html/i.test(page.type) ? iconLinks(new TextDecoder().decode(page.body), page.url) : [];
    const candidates = [...links.slice(0, 2), new URL("/favicon.ico", origin)];
    for (const url of candidates) {
      const image = await fetchImage(url.toString(), f);
      if (image) return image;
    }
    return null;
  });
}

/** The site whose favicon stands for the app: its `client_uri`, else its one https redirect host. */
function faviconSite(client: OAuthClientLook): URL | null {
  if (client.clientUri) return parse(client.clientUri);
  const hosts = [...new Set(client.redirectUris.map(parse).filter((u) => u?.protocol === "https:").map((u) => u!.origin))];
  return hosts.length === 1 ? new URL(hosts[0]!) : null;
}

async function resolveLogo(client: OAuthClientLook, f: Fetcher): Promise<ClientLogo> {
  if (client.logoUri) {
    const image = await fetchImage(client.logoUri, f);
    if (image) return { type: "image", dataUrl: image };
  }
  const app = knownClientApp(client);
  if (app) return { type: "known", app };
  const site = faviconSite(client);
  if (site) {
    const image = await fetchFavicon(site, f);
    if (image) return { type: "image", dataUrl: image };
  }
  return null;
}

/** The app's logo for the consent page, or null (a letter tile) when there's none, or it takes too long. */
export async function clientLogo(client: OAuthClientLook, opts: ClientLogoOptions = {}): Promise<ClientLogo> {
  const f: Fetcher = {
    fetch: opts.fetch ?? fetch,
    resolve: opts.resolve ?? (async (h: string) => (await lookup(h, { all: true })).map((a) => a.address)),
    ownHosts: opts.ownHosts ?? [],
  };
  const app = knownClientApp(client);
  const fallback: ClientLogo = app ? { type: "known", app } : null;
  // A known app without a logo_uri never waits on the network.
  if (app && !client.logoUri) return fallback;
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<ClientLogo>((done) => {
    timer = setTimeout(() => done(fallback), opts.budgetMs ?? BUDGET_MS);
  });
  try {
    return await Promise.race([resolveLogo(client, f).catch(() => fallback), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
