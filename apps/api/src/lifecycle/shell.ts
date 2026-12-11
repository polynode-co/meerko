/**
 * The one layout every lifecycle email uses, ported from Antwork's `email-layout.ts` (its `emailBodyShell`) in
 * Meerko's own brand: the workspace's light paper and ink, the lime-on-ink button the sign-in and digest emails use,
 * Inter and the mono labels from the web app.
 *
 *   banner        a picture drawn for this email (1280×480 at meerko.ai/email/heroes/, shown at 600)
 *   [band]        notices from Meerko open with the ink band and the mark; notes from Iker don't, so they read as mail
 *   headline      one, short
 *   body          a few short paragraphs, maybe a prompt to paste into the AI
 *   button        one primary action
 *   help          an optional muted line under it ("Stuck? Reply…")
 *   signature     Iker's, on every email: replies reach him
 *   footer        why this came, © line, meerko.ai, and PostHog's unsubscribe on marketing ones
 *
 * The rules mail clients impose, as in Antwork: tables for layout (Outlook renders with Word), inline styles only, no
 * web fonts (the stack asks for Inter and falls back to the system face), images with alt text and explicit widths.
 *
 * HTML and plain text render from the same blocks, so they can't say different things. Text is escaped for HTML
 * (`&`, `<`, `>` only), so Liquid tags and quotes pass through for PostHog to fill at send.
 */

const SANS = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, 'JetBrains Mono', Menlo, Consolas, monospace";

/** The workspace's light palette (apps/web globals.css, `.ws3`) and the emails' lime-on-ink button. */
const C = {
  ground: "#ffffff",
  ink: "#0b0b0c",
  soft: "#2f2c27",
  muted: "#5f5b53",
  dim: "#8c857d",
  line: "#e6e1d6",
  panel: "#fbfaf6",
  lime: "#a8f326",
  saffron: "#f4b400",
} as const;

/** 600 is the width every client's preview pane fits; the banner is drawn at twice that so it stays sharp. */
const WIDTH = 600;

export const SITE = "https://meerko.ai";
const HOME = `${SITE}/`;
export const APP_URL = `${SITE}/app`;
export const SETTINGS_URL = `${APP_URL}/settings`;
/** Where the email pictures live: `apps/web/public/email/`, served by the web app. */
export const EMAIL_ASSETS = `${SITE}/email`;

/** PostHog's per-recipient unsubscribe link. */
export const UNSUBSCRIBE_URL = "{{ unsubscribe_url }}";
/** The footer's year, evaluated per send: PostHog stores the rendered HTML, so a literal year would go stale. */
const LIQUID_YEAR = '{{ "now" | date: "%Y" }}';

/** Greets by first name, or "there" when PostHog has no name for the person. */
export const HI = "Hi {{ person.properties.name | split: ' ' | first | default: 'there' }},";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const attr = (s: string) => esc(s).replace(/"/g, "&quot;");

export type Block =
  | { p: string }
  /** Something to paste into the AI client, set as a quote. */
  | { prompt: string }
  | { button: string; href: string };

export const p = (text: string): Block => ({ p: text });
export const prompt = (text: string): Block => ({ prompt: text });
export const button = (label: string, href: string): Block => ({ button: label, href });

/** A banner, by file name in `apps/web/public/email/heroes/`. */
export interface Hero {
  name: string;
  alt: string;
}

export interface EmailLayout {
  /**
   * `note`: from Iker, no band, opens with a greeting. `notice`: from Meerko about the account (the band, no
   * greeting). Both carry the banner and the signature.
   */
  kind: "note" | "notice";
  hero: Hero;
  /** What the inbox previews. Repeated hidden at the top of the HTML, so Gmail doesn't preview the banner's alt. */
  preheader: string;
  headline: string;
  blocks: Block[];
  /** The muted line under the button. */
  help?: string;
  /** Why this reader got it, first line of the footer. */
  reason: string;
  /** Marketing emails carry PostHog's unsubscribe link; a transactional notice always sends, so it doesn't offer one. */
  unsubscribe: boolean;
}

export const SIGNATURE = { name: "Iker González", role: "Founder, Meerko" } as const;
/**
 * Iker's photo beside the signature: the one Antwork's emails use, a 192px circle with transparent corners (so it
 * stays round where `border-radius` doesn't, Outlook), shown at 48. Served by antwork.io with an immutable cache;
 * the photo stays out of this public repo (personal photos live with Iker's own site, not product repos).
 */
const SIGNATURE_PHOTO = "https://antwork.io/iker-avatar.png";
/** The band's mark (`apps/web/public/email/meerko-mark.png`, 136×90 shown at 34×22). */
const BAND_MARK = `${EMAIL_ASSETS}/meerko-mark.png`;

export const heroUrl = (name: string) => `${EMAIL_ASSETS}/heroes/${name}.png`;

function blockHtml(b: Block): string {
  if ("p" in b) return `<p style="margin:0 0 16px;font-family:${SANS};font-size:15px;line-height:1.6;color:${C.soft};">${esc(b.p)}</p>`;
  if ("prompt" in b) {
    return (
      `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 20px;"><tr>` +
      `<td bgcolor="${C.panel}" style="background-color:${C.panel};border:1px solid ${C.line};border-left:3px solid ${C.saffron};padding:14px 16px;font-family:${MONO};font-size:13px;line-height:1.55;color:${C.ink};">${esc(b.prompt)}</td>` +
      `</tr></table>`
    );
  }
  // A table, not a styled link: Outlook ignores padding on an anchor.
  return (
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px;"><tr>` +
    `<td bgcolor="${C.ink}" style="background-color:${C.ink};">` +
    `<a href="${attr(b.href)}" style="display:block;padding:13px 22px;font-family:${SANS};font-size:14px;line-height:16px;font-weight:600;color:${C.lime};text-decoration:none;">${esc(b.button)}</a>` +
    `</td></tr></table>`
  );
}

function blockText(b: Block): string {
  if ("p" in b) return b.p;
  if ("prompt" in b) return `> ${b.prompt}`;
  return `${b.button}: ${b.href}`;
}

function signatureHtml(): string {
  return (
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 0;"><tr>` +
    `<td width="48" valign="middle" style="padding-right:14px;"><img src="${SIGNATURE_PHOTO}" alt="${SIGNATURE.name}" width="48" height="48" style="display:block;width:48px;height:48px;border:0;"></td>` +
    `<td valign="middle" style="padding-left:14px;border-left:1px solid ${C.line};font-family:${SANS};font-size:13px;line-height:1.45;color:${C.ink};">` +
    `<strong style="font-size:14px;font-weight:600;">${SIGNATURE.name}</strong><br>` +
    `<span style="color:${C.muted};">Founder, <a href="${HOME}" style="color:${C.muted};text-decoration:none;">Meerko</a></span>` +
    `</td></tr></table>`
  );
}

const SIGNATURE_TEXT = `${SIGNATURE.name}\n${SIGNATURE.role} (${SITE})`;

function bandHtml(): string {
  return (
    `<tr><td bgcolor="${C.ink}" style="background-color:${C.ink};padding:14px 32px;line-height:0;font-size:0;">` +
    `<a href="${HOME}" style="text-decoration:none;"><img src="${BAND_MARK}" alt="Meerko" width="34" height="22" style="display:inline-block;width:34px;height:22px;border:0;vertical-align:middle;font-family:${MONO};font-size:14px;line-height:22px;color:#ffffff;"></a>` +
    `<span style="display:inline-block;vertical-align:middle;padding-left:10px;font-family:${MONO};font-size:13px;line-height:22px;font-weight:600;letter-spacing:0.18em;color:#ffffff;">MEERKO</span>` +
    `</td></tr>`
  );
}

function heroHtml(hero: Hero): string {
  return (
    `<tr><td style="padding:0;line-height:0;font-size:0;">` +
    `<img src="${heroUrl(hero.name)}" alt="${attr(hero.alt)}" width="${WIDTH}" style="display:block;width:100%;max-width:${WIDTH}px;height:auto;border:0;font-family:${SANS};font-size:14px;line-height:1.4;color:${C.muted};">` +
    `</td></tr>`
  );
}

function footerHtml(reason: string, unsubscribe: boolean): string {
  const link = (href: string, label: string) =>
    `<a href="${attr(href)}" style="font-family:${MONO};font-size:10px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:${C.dim};text-decoration:none;">${label}</a>`;
  const dot = `<span style="font-family:${MONO};font-size:10px;color:${C.line};"> · </span>`;
  const label = `<span style="font-family:${MONO};font-size:10px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:${C.dim};">© ${LIQUID_YEAR} Polynode Technologies S.L.</span>`;
  return (
    `<p style="margin:0 0 8px;font-family:${SANS};font-size:12px;line-height:1.5;color:${C.dim};">${esc(reason)}</p>` +
    [label, link(HOME, "meerko.ai"), ...(unsubscribe ? [link(UNSUBSCRIBE_URL, "Unsubscribe")] : [])].join(dot)
  );
}

/** The email, as the HTML fragment PostHog stores in its one Unlayer `html` block (Unlayer supplies the document). */
export function layoutHtml(e: EmailLayout): string {
  const greeting = e.kind === "note" ? [p(HI)] : [];
  const body =
    `<h1 style="margin:0 0 18px;font-family:${SANS};font-size:22px;line-height:1.3;font-weight:600;letter-spacing:-0.01em;color:${C.ink};">${esc(e.headline)}</h1>` +
    [...greeting, ...e.blocks].map(blockHtml).join("") +
    (e.help ? `<p style="margin:0;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.muted};">${esc(e.help)}</p>` : "") +
    signatureHtml();
  return (
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${C.ground};">${esc(e.preheader)}</div>` +
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${C.ground}" style="background-color:${C.ground};width:100%;"><tr><td align="center" style="padding:24px 12px;">` +
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="${WIDTH}" style="width:100%;max-width:${WIDTH}px;border:1px solid ${C.line};">` +
    (e.kind === "notice" ? bandHtml() : "") +
    heroHtml(e.hero) +
    `<tr><td style="padding:32px 32px 28px;">${body}</td></tr>` +
    `<tr><td style="border-top:1px solid ${C.line};padding:16px 32px 20px;">${footerHtml(e.reason, e.unsubscribe)}</td></tr>` +
    `</table></td></tr></table>`
  );
}

/** The plain-text alternative, from the same blocks. */
export function layoutText(e: EmailLayout): string {
  const greeting = e.kind === "note" ? [HI] : [];
  return [
    e.headline,
    ...greeting,
    ...e.blocks.map(blockText),
    ...(e.help ? [e.help] : []),
    SIGNATURE_TEXT,
    "--",
    e.reason,
    ...(e.unsubscribe ? [`Unsubscribe: ${UNSUBSCRIBE_URL}`] : []),
  ].join("\n\n");
}

export function layout(e: EmailLayout): { html: string; text: string } {
  return { html: layoutHtml(e), text: layoutText(e) };
}
