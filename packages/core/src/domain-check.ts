// Lead databases keep the website a company once listed, and small businesses let domains lapse. A domain that no
// longer exists can't be read or emailed, so a search checks its results in public DNS before saving them (#238).
import { Resolver } from "node:dns/promises";

/** `dead` only when DNS says for certain there's nothing there; a timeout or a server error is `unknown`. */
export type DomainStatus = "live" | "dead" | "unknown";
export type DomainCheck = (domain: string) => Promise<DomainStatus>;

type Lookups = Pick<Resolver, "resolve4" | "resolve6" | "resolveMx">;

const code = (err: unknown) => (err as { code?: string } | null)?.code;

/** Always registered (IANA keeps it). A DNS server that can't find it isn't answering for the public internet. */
const CONTROL_DOMAIN = "example.com";
const CONTROL_TTL_MS = 60_000;

/** Checks a domain in DNS: its own address first, then IPv6, mail and `www.` (rows are saved without the www). */
export function dnsDomainCheck(dns: Lookups = new Resolver({ timeout: 1500, tries: 2 })): DomainCheck {
  // Some networks (proxy-only, offline, allowlisted) answer "doesn't exist" for every public name. Before calling a
  // domain dead, look up one that certainly exists, at most once a minute.
  let control: { ok: Promise<boolean>; at: number } | undefined;
  const dead = async (): Promise<DomainStatus> => {
    if (!control || Date.now() - control.at >= CONTROL_TTL_MS) {
      control = { ok: dns.resolve4(CONTROL_DOMAIN).then((a) => a.length > 0, () => false), at: Date.now() };
    }
    return (await control.ok) ? "dead" : "unknown";
  };
  return async (domain) => {
    try {
      if ((await dns.resolve4(domain)).length > 0) return "live";
    } catch (err) {
      // ENOTFOUND is NXDOMAIN: the name, and so everything under it, doesn't exist.
      if (code(err) === "ENOTFOUND") return dead();
      if (code(err) !== "ENODATA") return "unknown";
    }
    const others = await Promise.allSettled([dns.resolve6(domain), dns.resolveMx(domain), dns.resolve4(`www.${domain}`)]);
    if (others.some((r) => r.status === "fulfilled" && r.value.length > 0)) return "live";
    const certain = others.every((r) => r.status === "fulfilled" || code(r.reason) === "ENODATA" || code(r.reason) === "ENOTFOUND");
    return certain ? dead() : "unknown";
  };
}

const CONCURRENCY = 50;
const BUDGET_MS = 5000;

/**
 * Moves each domain that doesn't exist from `domain` to `dead_domain`, so nobody reads or emails it but the person
 * can still see what the lead database had. Domains not checked within the time budget stay as they are: a slow DNS
 * server must not hold up a search. Returns how many rows had a dead domain.
 */
export async function setAsideDeadDomains(rows: Record<string, unknown>[], check: DomainCheck, budgetMs = BUDGET_MS): Promise<number> {
  const queue = [...new Set(rows.map((r) => r.domain).filter((d): d is string => typeof d === "string" && d !== ""))];
  const dead = new Set<string>();
  let expired = false;
  const work = async () => {
    for (let domain = queue.pop(); domain !== undefined && !expired; domain = queue.pop()) {
      const status = await check(domain).catch(() => "unknown" as const);
      if (status === "dead" && !expired) dead.add(domain);
    }
  };
  let timer: NodeJS.Timeout | undefined;
  const budget = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, budgetMs);
  });
  await Promise.race([Promise.all(Array.from({ length: CONCURRENCY }, work)), budget]);
  expired = true;
  clearTimeout(timer);

  let count = 0;
  for (const row of rows) {
    if (typeof row.domain !== "string" || !dead.has(row.domain)) continue;
    row.dead_domain = row.domain;
    row.domain = null;
    count++;
  }
  return count;
}
