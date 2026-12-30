import { emailLayout } from "@meerko/core";

/**
 * The layout of the lifecycle emails: @meerko/core's email layout (`mail/email-layout.ts`, shared with the sign-in link,
 * the digest and the paused-mailbox email, so every Meerko email looks the same) plus what only these have.
 *
 *   logo          on every email, core's
 *   banner        a picture drawn for this email (`banners.ts`: 1280×480 at meerko.ai/email/heroes/, shown at 600)
 *   headline      one, short, in corner marks; its ring is red when something is broken
 *   body          a few short paragraphs, maybe a prompt to paste into the AI
 *   button        one primary action
 *   help          an optional muted line under it ("Stuck? Reply…")
 *   signature     Iker's, on every email: replies reach him
 *   footer        why this came, © line, meerko.ai, and PostHog's unsubscribe on marketing ones
 *
 * HTML and plain text render from the same blocks, so they can't say different things. Text is escaped for HTML
 * (`&`, `<`, `>` only), so Liquid tags and quotes pass through for PostHog to fill at send.
 */

const { EMAIL_COLORS: C, EMAIL_MONO: MONO, EMAIL_SANS: SANS, emailBlock, emailFrame, emailHelp, escapeAttr, escapeText } = emailLayout;

export const SITE = "https://meerko.ai";
const HOME = `${SITE}/`;
export const APP_URL = `${SITE}/app`;
/** The page the app calls Connections: mailboxes, sending, notifications. */
export const SETTINGS_URL = `${APP_URL}/settings`;
/** Settings → Billing. */
export const BILLING_URL = `${APP_URL}/workspace#billing`;
/** Where the email pictures live: `apps/web/public/email/`, served by the web app. */
export const EMAIL_ASSETS = `${SITE}/email`;

/** PostHog's per-recipient unsubscribe link. */
export const UNSUBSCRIBE_URL = "{{ unsubscribe_url }}";
/** The footer's year, evaluated per send: PostHog stores the rendered HTML, so a literal year would go stale. */
const LIQUID_YEAR = '{{ "now" | date: "%Y" }}';

/** Greets by first name, or "there" when PostHog has no name for the person. */
export const HI = "Hi {{ person.properties.name | split: ' ' | first | default: 'there' }},";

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
   * `note`: from Iker, opens with a greeting. `notice`: from Meerko about the account, no greeting. Both carry the
   * logo, the banner and the signature.
   */
  kind: "note" | "notice";
  hero: Hero;
  /** What the inbox previews. Repeated hidden at the top of the HTML, so Gmail doesn't preview the banner's alt. */
  preheader: string;
  headline: string;
  /** Something stopped working (a mailbox, a payment): the headline's ring turns red. */
  broken?: boolean;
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

/**
 * A banner's address. Emails already in inboxes, and PostHog's copies until the next sync, load the first design's
 * `heroes/<name>.png`: those files stay as they are. A redesign gets a new suffix, never the same name.
 */
export const heroUrl = (name: string) => `${EMAIL_ASSETS}/heroes/${name}-light.jpg`;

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

function footerHtml(reason: string, unsubscribe: boolean): string {
  const link = (href: string, label: string) =>
    `<a href="${escapeAttr(href)}" style="font-family:${MONO};font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:${C.dim};text-decoration:none;">${label}</a>`;
  const dot = `<span style="font-family:${MONO};font-size:11px;color:${C.lineStrong};"> · </span>`;
  const label = `<span style="font-family:${MONO};font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:${C.dim};">© ${LIQUID_YEAR} Polynode Technologies S.L.</span>`;
  return (
    `<p style="margin:0 0 8px;font-family:${SANS};font-size:12px;line-height:1.5;color:${C.dim};">${escapeText(reason)}</p>` +
    [label, link(HOME, "meerko.ai"), ...(unsubscribe ? [link(UNSUBSCRIBE_URL, "Unsubscribe")] : [])].join(dot)
  );
}

/** The email, as the HTML fragment PostHog stores in its one Unlayer `html` block (Unlayer supplies the document). */
export function layoutHtml(e: EmailLayout): string {
  const greeting = e.kind === "note" ? [p(HI)] : [];
  return emailFrame({
    preheader: e.preheader,
    home: HOME,
    assets: EMAIL_ASSETS,
    banner: { src: heroUrl(e.hero.name), alt: e.hero.alt },
    headline: e.headline,
    broken: e.broken,
    body: [...greeting, ...e.blocks].map(emailBlock).join("") + (e.help ? emailHelp(escapeText(e.help)) : "") + signatureHtml(),
    footer: footerHtml(e.reason, e.unsubscribe),
  });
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
