import { resolveTxt } from "node:dns/promises";

export type CheckStatus = "pass" | "missing" | "managed";

export interface DomainHealth {
  domain: string;
  /** "managed": a consumer Gmail address, where Google handles SPF, DKIM and DMARC. */
  spf: CheckStatus;
  /** Never "missing": DNS can't list a domain's DKIM keys, so not finding one under the names we know proves nothing. */
  dkim: "pass" | "unconfirmed" | "managed";
  dmarc: CheckStatus;
  /** Why DKIM is unconfirmed and how to check it, in the words every surface shows; null otherwise. */
  dkimNote: string | null;
}

// Google-hosted consumer addresses: the sender can't (and needn't) publish records for them.
const CONSUMER_DOMAINS = new Set(["gmail.com", "googlemail.com"]);
/**
 * The DKIM key names mailbox providers use by default. Names of bulk-email services (k1, s1) and web hosts (default)
 * stay out: their key says nothing about mail sent from the mailbox, so finding one would be a false "pass".
 */
const DKIM_SELECTORS = [
  "google", // Google Workspace
  "selector1", "selector2", // Microsoft 365
  "zoho", // Zoho Mail
  "fm1", "fm2", "fm3", // Fastmail
  "protonmail", "protonmail2", "protonmail3", // Proton Mail
  "sig1", // iCloud Mail
  "hostingermail-a", "hostingermail-b", "hostingermail-c", // Hostinger
];

const unconfirmedNote = (domain: string) =>
  `We couldn't confirm DKIM for ${domain}: there's no key under the names common mail providers use, but yours may use another name. To check, send an email from this domain to a Gmail address, open it there and choose "Show original": DKIM should say PASS with the domain ${domain}. If it doesn't, turn on DKIM at your mail provider.`;

type Resolver = (name: string) => Promise<string[][]>;

async function txt(resolve: Resolver, name: string) {
  try {
    return (await resolve(name)).map((parts) => parts.join(""));
  } catch {
    return [];
  }
}

/** Looks up SPF, DKIM (at DKIM_SELECTORS) and DMARC for the domain an address sends from. */
export async function checkDomainHealth(domain: string, resolve: Resolver = resolveTxt): Promise<DomainHealth> {
  const d = domain.toLowerCase();
  if (CONSUMER_DOMAINS.has(d)) return { domain: d, spf: "managed", dkim: "managed", dmarc: "managed", dkimNote: null };
  const [root, dmarc, ...keys] = await Promise.all([
    txt(resolve, d),
    txt(resolve, `_dmarc.${d}`),
    ...DKIM_SELECTORS.map((s) => txt(resolve, `${s}._domainkey.${d}`)),
  ]);
  // An empty p= is a revoked key, or one a provider keeps for its next rotation.
  const signed = keys.flat().some((r) => /\bp=\s*[a-z0-9+/]/i.test(r));
  return {
    domain: d,
    spf: root.some((r) => /^v=spf1\b/i.test(r)) ? "pass" : "missing",
    dkim: signed ? "pass" : "unconfirmed",
    dmarc: dmarc.some((r) => /^v=DMARC1\b/i.test(r)) ? "pass" : "missing",
    dkimNote: signed ? null : unconfirmedNote(d),
  };
}

const cache = new Map<string, { at: number; health: DomainHealth }>();
const CACHE_MS = 10 * 60_000;

/** checkDomainHealth for several domains, cached for 10 minutes (DNS changes take a while to show anyway). */
export async function domainHealthFor(domains: string[], resolve?: Resolver) {
  const unique = [...new Set(domains.map((d) => d.toLowerCase()))];
  return Promise.all(
    unique.map(async (d) => {
      const hit = cache.get(d);
      if (!resolve && hit && Date.now() - hit.at < CACHE_MS) return hit.health;
      const health = await checkDomainHealth(d, resolve);
      if (!resolve) cache.set(d, { at: Date.now(), health });
      return health;
    }),
  );
}
