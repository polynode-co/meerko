/**
 * The one look of every email Meerko sends its own users: the lifecycle emails (apps/api/src/lifecycle/shell.ts adds the
 * banner's address, the signature and the footer) and the transactional ones here in core (sign-in link, daily digest,
 * paused mailbox). It's the site's and the app's light design (apps/web globals.css, components/ui): a white page, ink
 * text, hairlines, corner marks around the headline and the button, and yellow only on the button's arrow tile.
 *
 *   logo       the meerkat's head and "meerko" as text, so the name is there with pictures blocked
 *   [banner]   a picture for this email; short account mail has none
 *   headline   one, in corner marks, after the site's small ring (red when something is broken)
 *   body       blocks: paragraphs, a prompt to paste, a list, a warning, one button
 *   [footer]   under a hairline
 *
 * What mail clients impose: tables for layout (Outlook renders with Word), inline styles only, no web fonts (the stack
 * asks for Inter and falls back to the system face), images with explicit widths. Every coloured part is a background
 * with text on it, not a picture, so a client that inverts colours for dark mode inverts both together.
 */

export const EMAIL_SANS = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
/** Small capitals: the site's DM Mono where it's installed, else the system's mono. */
export const EMAIL_MONO = "'DM Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

/** The kit's colours (apps/web globals.css, `--color-kit-*`). */
export const EMAIL_COLORS = {
  ground: "#ffffff",
  ink: "#0a0a0a",
  text: "#33312d",
  muted: "#55524c",
  dim: "#716c65",
  line: "#ece9e2",
  lineStrong: "#d9d5cc",
  surface: "#faf8f3",
  soft: "#f5f4f3",
  /** The corner marks: the kit's see-through ink, as it looks on white (Outlook has no transparency). */
  mark: "#5f5f5f",
  accent: "#f4b400",
  danger: "#b91c1c",
} as const;
const C = EMAIL_COLORS;

/** 600 is the width every client's preview pane fits. */
export const EMAIL_WIDTH = 600;

/** For text in HTML. Quotes stay as they are, so PostHog's Liquid tags pass through. */
export const escapeText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** For an attribute in double quotes. */
export const escapeAttr = (s: string) => escapeText(s).replace(/"/g, "&quot;");

export type EmailBlock =
  | { p: string }
  /** Something to paste into the AI client, set as a quote. */
  | { prompt: string }
  /** The email's one main action. */
  | { button: string; href: string }
  /** Rows on hairlines: who, what, and a small note. */
  | { rows: { title: string; text?: string; note?: string }[]; more?: string }
  /** Something broken: a small red mark in front, the text stays ink. */
  | { warning: string };

const table = (inner: string, { width, style = "" }: { width?: string; style?: string } = {}) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0"${width ? ` width="${width}"` : ""}${style ? ` style="${style}"` : ""}>${inner}</table>`;

/** The site's corner marks (components/ui/marks.tsx): a 3×3 table whose corner cells carry two borders each. */
function marked(inner: string, { full = false, color = C.mark, style = "" }: { full?: boolean; color?: string; style?: string } = {}): string {
  const cell = (borders: string[] = [], width = true) =>
    `<td${width ? ' width="6"' : ""} height="6" style="${width ? "width:6px;" : ""}height:6px;font-size:0;line-height:0;mso-line-height-rule:exactly;${borders.map((b) => `border-${b}:1px solid ${color};`).join("")}"></td>`;
  const edge = (side: "top" | "bottom") => `<tr>${cell([side, "left"])}${cell([], false)}${cell([side, "right"])}</tr>`;
  return table(`${edge("top")}<tr><td></td><td>${inner}</td><td></td></tr>${edge("bottom")}`, { width: full ? "100%" : undefined, style });
}

/** The site's main button: a yellow tile with an arrow and the label on a pale ground, in corner marks. */
function buttonHtml(label: string, href: string): string {
  const link = `href="${escapeAttr(href)}"`;
  const arrow = `<a ${link} aria-hidden="true" tabindex="-1" style="display:block;width:22px;font-family:${EMAIL_SANS};font-size:17px;line-height:22px;color:${C.ink};text-align:center;text-decoration:none;">&rarr;</a>`;
  const tile = table(`<tr><td bgcolor="${C.accent}" style="background-color:${C.accent};">${marked(arrow, { color: C.ink })}</td></tr>`);
  // The padding is on the link inside a table cell, so the whole button is the target; Outlook ignores it on a bare link.
  return marked(
    table(
      `<tr><td bgcolor="${C.soft}" valign="middle" style="background-color:${C.soft};padding:5px 0 5px 5px;">${tile}</td>` +
        `<td bgcolor="${C.soft}" valign="middle" style="background-color:${C.soft};"><a ${link} class="button" style="display:block;padding:12px 18px 12px 13px;font-family:${EMAIL_SANS};font-size:16px;line-height:22px;font-weight:500;letter-spacing:-0.1px;color:${C.ink};text-decoration:none;">${escapeText(label)}</a></td></tr>`,
    ),
    { style: "margin:26px 0 24px;" },
  );
}

export function emailBlock(b: EmailBlock): string {
  if ("p" in b) return `<p style="margin:0 0 16px;font-family:${EMAIL_SANS};font-size:15px;line-height:1.6;color:${C.text};">${escapeText(b.p)}</p>`;
  if ("prompt" in b) {
    return table(
      `<tr><td bgcolor="${C.surface}" style="background-color:${C.surface};border:1px solid ${C.lineStrong};border-radius:10px;padding:15px 18px;font-family:${EMAIL_SANS};font-size:15px;line-height:1.5;color:${C.ink};">${escapeText(b.prompt)}</td></tr>`,
      { width: "100%", style: "margin:0 0 14px;border-collapse:separate;" },
    );
  }
  if ("button" in b) return buttonHtml(b.button, b.href);
  if ("warning" in b) {
    return table(
      `<tr><td width="8" valign="top" style="width:8px;padding:8px 12px 0 0;">${table(`<tr><td width="8" height="8" bgcolor="${C.danger}" style="width:8px;height:8px;background-color:${C.danger};font-size:0;line-height:0;"></td></tr>`)}</td>` +
        `<td valign="top" style="font-family:${EMAIL_SANS};font-size:15px;line-height:1.6;color:${C.ink};">${escapeText(b.warning)}</td></tr>`,
      { width: "100%", style: "margin:0 0 16px;" },
    );
  }
  const cell = `border-top:1px solid ${C.line};padding:12px 0;font-family:${EMAIL_SANS};font-size:15px;line-height:1.5;word-break:break-word;`;
  const rows = b.rows.map(
    (r) =>
      `<tr><td style="${cell}color:${C.ink};"><strong style="font-weight:600;">${escapeText(r.title)}</strong>` +
      (r.text ? ` <span style="color:${C.muted};">${escapeText(r.text)}</span>` : "") +
      (r.note ? ` <span style="font-size:13px;color:${C.muted};">${escapeText(r.note)}</span>` : "") +
      `</td></tr>`,
  );
  if (b.more) rows.push(`<tr><td style="${cell}color:${C.muted};">${escapeText(b.more)}</td></tr>`);
  return table(rows.join(""), { width: "100%", style: `margin:0 0 20px;border-bottom:1px solid ${C.line};` });
}

/** The quiet line under the button, or a short email's last one. `html` is already escaped. */
export const emailHelp = (html: string) => `<p style="margin:0;font-family:${EMAIL_SANS};font-size:13px;line-height:1.6;color:${C.muted};">${html}</p>`;

export interface EmailFrame {
  /** What the inbox previews, repeated hidden at the top so a client doesn't preview the banner's alt text. */
  preheader?: string;
  /** Where the logo links. */
  home?: string;
  /**
   * The folder the logo's picture loads from: the web app's `/email` (apps/web/public/email). Without one the logo is
   * only its name, so an install that doesn't know its own address never points at someone else's.
   */
  assets?: string;
  banner?: { src: string; alt: string };
  headline: string;
  /** Turns the ring in front of the headline red: a payment failed, a mailbox stopped. */
  broken?: boolean;
  /** Rendered HTML: `emailBlock`s, a help line, a signature. */
  body: string;
  /** Rendered HTML, under a hairline. */
  footer?: string;
}

function logoHtml({ home, assets }: Pick<EmailFrame, "home" | "assets">): string {
  const link = (inner: string) => (home ? `<a href="${escapeAttr(home)}" style="color:${C.ink};text-decoration:none;">${inner}</a>` : inner);
  // alt="" because the name follows as text.
  const mark = assets
    ? `<td valign="middle" style="padding-right:9px;font-size:0;line-height:0;">${link(`<img src="${escapeAttr(assets)}/meerko-mark.png" alt="" width="36" height="24" style="display:block;width:36px;height:24px;border:0;">`)}</td>`
    : "";
  return table(
    `<tr>${mark}<td valign="middle" style="font-family:${EMAIL_SANS};font-size:22px;line-height:24px;font-weight:500;letter-spacing:-0.8px;color:${C.ink};">${link("meerko")}</td></tr>`,
  );
}

function headlineHtml(headline: string, broken = false): string {
  const ring = table(
    `<tr><td width="4" height="4" bgcolor="${C.ground}" style="width:4px;height:4px;border:4px solid ${broken ? C.danger : C.ink};border-radius:6px;font-size:0;line-height:0;"></td></tr>`,
    { style: "border-collapse:separate;" },
  );
  return marked(
    table(
      `<tr><td width="12" valign="top" style="width:12px;padding:12px 12px 0 8px;">${ring}</td>` +
        `<td valign="top" style="padding:2px 8px 3px 0;"><h1 style="margin:0;font-family:${EMAIL_SANS};font-size:25px;line-height:1.25;font-weight:500;letter-spacing:-0.8px;color:${C.ink};word-break:break-word;">${escapeText(headline)}</h1></td></tr>`,
      { width: "100%" },
    ),
    { full: true, style: "margin:0 0 22px;" },
  );
}

/** The email as an HTML fragment. */
export function emailFrame(e: EmailFrame): string {
  const row = (style: string, inner: string) => `<tr><td style="${style}">${inner}</td></tr>`;
  const banner = e.banner
    ? row(
        "padding:0;line-height:0;font-size:0;",
        `<img src="${escapeAttr(e.banner.src)}" alt="${escapeAttr(e.banner.alt)}" width="${EMAIL_WIDTH}" style="display:block;width:100%;max-width:${EMAIL_WIDTH}px;height:auto;border:0;font-family:${EMAIL_SANS};font-size:14px;line-height:1.4;color:${C.muted};">`,
      )
    : "";
  return (
    (e.preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${C.ground};">${escapeText(e.preheader)}</div>` : "") +
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${C.ground}" style="background-color:${C.ground};width:100%;"><tr><td align="center" style="padding:24px 12px;">` +
    // Outlook on Windows ignores max-width, so it gets a table of its own at the full width.
    `<!--[if mso]><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="${EMAIL_WIDTH}"><tr><td><![endif]-->` +
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="${EMAIL_WIDTH}" style="width:100%;max-width:${EMAIL_WIDTH}px;border:1px solid ${C.line};text-align:left;">` +
    row("padding:18px 28px 16px;", logoHtml(e)) +
    banner +
    row(`padding:${e.banner ? 24 : 14}px 28px 30px;`, headlineHtml(e.headline, e.broken) + e.body) +
    (e.footer ? row(`border-top:1px solid ${C.line};padding:18px 28px 22px;`, e.footer) : "") +
    `</table>` +
    `<!--[if mso]></td></tr></table><![endif]-->` +
    `</td></tr></table>`
  );
}

/** A whole document around a frame, for mail Meerko sends itself. Its colours are light, and it says so. */
export function emailDocument(e: EmailFrame): string {
  return (
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${escapeText(e.headline)}</title></head>` +
    `<body style="margin:0;padding:0;background-color:${C.ground};">${emailFrame(e)}</body></html>`
  );
}

/** The logo's link and picture for an install: its own web app's, or neither when it doesn't know its address. */
export function emailBrand(appUrl: string | undefined): Pick<EmailFrame, "home" | "assets"> {
  if (!appUrl) return {};
  return { home: new URL("/", appUrl).toString(), assets: new URL("/email", appUrl).toString() };
}
