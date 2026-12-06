// The company a visitor typed into the landing hero, carried to /login inside `next` (/app/welcome?site=…), so the
// sign-in page can greet them with their own name and icon.

/** A bare hostname from what people type ("https://www.Acme.com/about" → "acme.com"), or null if it isn't one. */
export function siteHost(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const host = raw
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
    .split(/[/?#]/)[0]!
    .replace(/:\d+$/, "")
    .replace(/^www\./, "");
  return /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host) ? host : null;
}

// Free mail providers: an address there says nothing about the person's company, so its domain is never offered as
// their site.
const FREE_MAIL = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "yahoo.es", "yahoo.fr", "ymail.com", "rocketmail.com",
  "hotmail.com", "hotmail.co.uk", "hotmail.es", "hotmail.fr", "outlook.com", "outlook.es", "live.com", "msn.com",
  "icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "pm.me", "gmx.com", "gmx.de", "gmx.net",
  "web.de", "mail.com", "zoho.com", "yandex.com", "yandex.ru", "mail.ru", "qq.com", "163.com", "126.com", "hey.com",
  "fastmail.com", "tutanota.com", "orange.fr", "free.fr", "libero.it", "seznam.cz", "wp.pl", "naver.com",
]);

/** The `pattern` of the hero's website field, for browsers without JS: no "@", no spaces, a dot somewhere. */
export const SITE_PATTERN = "[^@\\s]+\\.[^@\\s]+";

/**
 * Whether what was typed in a website field is a website. An email address isn't; its domain is offered back
 * (`suggest`) when it's a company's own, not a free mail provider's.
 */
export function checkSite(raw: string | null | undefined): { host: string } | { host: null; suggest: string | null } {
  const value = raw?.trim() ?? "";
  if (value.includes("@")) {
    const domain = siteHost(value.slice(value.lastIndexOf("@") + 1));
    return { host: null, suggest: domain && !FREE_MAIL.has(domain) ? domain : null };
  }
  const host = siteHost(value);
  return host ? { host } : { host: null, suggest: null };
}

/** The hero's site, if `next` is the welcome page with one. */
export function siteFromNext(next: string | null | undefined): string | null {
  if (!next?.startsWith("/app/welcome")) return null;
  return siteHost(new URL(next, "https://x.invalid").searchParams.get("site"));
}

/** "acme.com" → "Acme", "my-shop.co.uk" → "My Shop": a readable name until we know the real one. */
export function siteName(host: string) {
  return host
    .split(".")[0]!
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
