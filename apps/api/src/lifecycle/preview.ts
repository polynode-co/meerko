/**
 * Renders every email Meerko sends its own users, in each state it can have, for reviewing copy and layout before a
 * release. The lifecycle ones are filled in as PostHog would, the transactional ones (sign-in link, digest, paused
 * mailbox) come from @meerko/core with sample data. Nothing is sent.
 *
 *   pnpm --filter @meerko/api email-preview [out-dir]      # default: a new folder in the OS temp dir
 *
 * Writes, per state, the HTML, the plain text and screenshots at desktop and phone width; `index.html`, a page with all
 * of them by flow; and two pictures, `all-emails.png` and `all-banners.png`. The folder is self-contained (it copies
 * `apps/web/public/email/`), so any static server can show it. Needs Google Chrome (headless).
 */
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { digestMail, mailboxHoldMail, signInLinkMail, type SystemMail } from "@meerko/core";
import { Liquid } from "liquidjs";
import { openChrome } from "./chrome.ts";
import { LIFECYCLE_EMAILS } from "./index.ts";
import { reachableSteps, samplePerson, STATE_AT, type NextStep } from "./sequence.ts";
import { EMAIL_ASSETS, SITE } from "./shell.ts";
import { SENDERS, type LifecycleEmail } from "./types.ts";

const ASSETS = fileURLToPath(new URL("../../../web/public/email", import.meta.url));
const out = resolve(process.argv[2] ?? mkdtempSync(join(tmpdir(), "meerko-emails-")));
mkdirSync(out, { recursive: true });
cpSync(ASSETS, join(out, "email"), { recursive: true });

type Flow = "Onboarding" | "Account notices" | "Transactional";

/** One email in one state, as it arrives. */
interface Shown {
  /** File name, without extension. */
  name: string;
  flow: Flow;
  title: string;
  when: string;
  state?: string;
  from: string;
  subject: string;
  preheader: string;
  html: string;
  text: string;
}

const liquid = new Liquid();
// One sample event carrying every email's properties (payment_failed's as core/billing.ts formats them).
const EVENT = { sequence_id: "seq_123", mailbox: "you@yourcompany.com", balance: 38, invoice: "in_123", amount: "$49.00", next_attempt: "on 16 December 2026" };

const STEP_STATE: Record<NextStep, string> = {
  connect_ai: "Next step: connect an AI",
  find_leads: "Next step: find leads",
  find_emails: "Next step: find emails",
  connect_mailbox: "Next step: connect a mailbox",
  start_sequence: "Next step: start a sequence",
  done: "Every step done",
};

/** When each lifecycle email goes out, in a few words. The full rule is the email's `trigger`. */
const WHEN: Record<string, string> = {
  welcome: "15 minutes after signing up",
  "first-prompts": "1 day after connecting an AI, if nothing was asked yet",
  "onboarding-day-1-next-step": "1 day after signing up, until a sequence starts",
  "onboarding-day-3-mailbox-connected": "3 days after signing up, with a mailbox connected",
  "onboarding-day-3-next-step": "3 days after signing up, without a mailbox",
  "onboarding-day-7-last-nudge": "7 days after signing up, the last reminder",
  "approval-waiting": "1 day after starting a sequence, if nothing was approved",
  "first-emails-approved": "Right after the first approval, once",
  "mailbox-disconnected": "When Meerko can't sign in to a mailbox",
  "credits-low": "When the balance drops below 40 credits",
  "payment-failed": "When a Pro renewal's first charge fails",
};

function lifecycle(email: LifecycleEmail): Shown[] {
  const show = (id: string, state: string | undefined, person: ReturnType<typeof samplePerson>, event: Partial<typeof EVENT> = EVENT): Shown => {
    const r = (t: string) => liquid.parseAndRenderSync(t, { person, event: { properties: event }, unsubscribe_url: `${SITE}/unsubscribe-example` });
    return {
      name: id ? `${email.key}--${id}` : email.key,
      flow: email.category === "transactional" ? "Account notices" : "Onboarding",
      title: email.name,
      when: WHEN[email.key] ?? email.trigger.event,
      state,
      from: SENDERS[email.sender].name,
      subject: r(email.subject),
      preheader: r(email.preheader),
      html: r(email.html),
      text: r(email.text),
    };
  };
  if (email.known) {
    // A started sequence ends the onboarding, and the branches without a mailbox never reach "start a sequence": those
    // renderings exist only in case PostHog is missing a property.
    const noMailbox = email.key === "onboarding-day-3-next-step" || email.key === "onboarding-day-7-last-nudge";
    const fallback = (s: NextStep) => email.key !== "welcome" && (s === "done" || (noMailbox && s === "start_sequence"));
    const shown = reachableSteps(email.known).map((s) => show(s, STEP_STATE[s] + (fallback(s) ? " (fallback, not expected)" : ""), samplePerson(STATE_AT[s])));
    if (email.key === "welcome") shown.push(show("no-name", "No name on the account", { properties: { email: "ada@example.com" } }));
    return shown;
  }
  if (email.key === "first-prompts") {
    return [show("no-icp", "Hasn't said who they sell to", samplePerson({})), show("icp", "Has said who they sell to", samplePerson({ icp_set: true }))];
  }
  if (email.key === "payment-failed") {
    const { next_attempt: _, ...unknown } = EVENT;
    return [show("", "Stripe gave the next date", samplePerson({})), show("no-date", "Next date not known", samplePerson({}), unknown)];
  }
  return [show("", undefined, samplePerson({}))];
}

function transactional(): Shown[] {
  const to = "ada@example.com";
  const show = (name: string, title: string, when: string, state: string | undefined, mail: SystemMail): Shown => ({
    name, flow: "Transactional", title, when, state, from: "Meerko", subject: mail.subject, preheader: mail.text.split("\n")[0]!, html: mail.html, text: mail.text,
  });
  const at = new Date("2026-12-01T08:00:00Z");
  const replies = [
    { from: "lucia@quondero.example", subject: "Re: Two growth roles", intent: "interested", sentAt: at },
    { from: "pau@vencuota.example", subject: "Re: Outbound at Vencuota", intent: "not_now", sentAt: at },
    { from: "ana@fandrulo.example", subject: "Re: A quick idea for Fandrulo", intent: "question", sentAt: at },
    { from: "irene@tasunquia.example", subject: null, intent: null, sentAt: at },
    { from: "someone.with.a.long.address@growth-and-partnerships.tasunquia.example", subject: "Re: Your note", intent: "interested", sentAt: at },
  ];
  const digest = { to, workspaceName: "Acme", appUrl: SITE, unsubscribeUrl: `${SITE}/digest/unsubscribe?t=example` };
  const hold = { to, mailbox: "you@yourcompany.com", workspaceName: "Acme", appUrl: SITE };
  const daily = "Once a day from 07:00 UTC, when people have replied";
  const paused = "When Meerko pauses a mailbox to protect its domain";
  const bounces = "6 hard bounces in 80 emails over 7 days (7.5%)";
  return [
    show("sign-in", "Sign-in link", "When someone asks to sign in by email", undefined, signInLinkMail(to, `${SITE}/login/email?token=example`)),
    show("digest--one", "Daily digest", daily, "One reply", digestMail({ ...digest, waiting: 1, newCount: 1, replies: replies.slice(0, 1) })),
    show("digest--many", "Daily digest", daily, "More than five replies", digestMail({ ...digest, waiting: 8, newCount: 3, replies })),
    show("digest--paused", "Daily digest", daily, "With a paused mailbox", digestMail({ ...digest, waiting: 2, newCount: 2, replies: replies.slice(0, 2), held: [{ email: "you@yourcompany.com", detail: bounces }] })),
    show("mailbox-paused--bounces", "Mailbox paused", paused, "Too many bounces", mailboxHoldMail({ ...hold, reason: "bounces", detail: bounces })),
    show("mailbox-paused--rejections", "Mailbox paused", paused, "Refused as spam", mailboxHoldMail({ ...hold, reason: "rejections", detail: "3 emails refused as spam or for a blocklist in the last 24 hours" })),
    show("mailbox-paused--no-app", "Mailbox paused", paused, "Self-hosted, without the app's address", mailboxHoldMail({ ...hold, appUrl: undefined, reason: "bounces", detail: bounces })),
  ];
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A mail client's view: the subject and preheader above the message, as an inbox shows them. */
function page(e: Shown): string {
  const inner = e.html.replace(/^<!doctype html>.*?<body[^>]*>|<\/body><\/html>$/gs, "");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(e.subject)}</title><base target="_blank"></head>
<body style="margin:0;background:#ffffff">
<div style="padding:14px 20px;border-bottom:1px solid #ece9e2;font-family:-apple-system,sans-serif;background:#f5f4f3">
<div style="font-size:12px;color:#716c65">From: ${esc(e.from)}</div>
<div style="font-size:17px;font-weight:600;color:#0a0a0a;margin-top:4px">${esc(e.subject)}</div>
<div style="font-size:13px;color:#55524c;margin-top:2px">${esc(e.preheader)}</div></div>
${inner.split(EMAIL_ASSETS).join("email")}
</body></html>`;
}

const DESKTOP = 700;
const PHONE = 390;
const chrome = await openChrome((file, data) => writeFileSync(join(out, file), data));
const open = (file: string) => `file://${join(out, file)}`;

async function render(e: Shown): Promise<Shown & { desktop: number; phone: number }> {
  writeFileSync(join(out, `${e.name}.html`), page(e));
  writeFileSync(join(out, `${e.name}.txt`), `Subject: ${e.subject}\n\n${e.text}\n`);
  const [desktop, phone] = await Promise.all([
    chrome.shoot(open(`${e.name}.html`), DESKTOP, () => ({ file: `${e.name}.desktop.png`, scale: 2 })),
    chrome.shoot(open(`${e.name}.html`), PHONE, () => ({ file: `${e.name}.phone.png`, scale: 2 })),
  ]);
  console.log(e.name);
  return { ...e, desktop, phone };
}

const shown = [...LIFECYCLE_EMAILS.flatMap(lifecycle), ...transactional()];
const rendered: Awaited<ReturnType<typeof render>>[] = [];
for (let i = 0; i < shown.length; i += 6) rendered.push(...(await Promise.all(shown.slice(i, i + 6).map(render))));

// --- The index, and the two pictures ---

const FLOWS: Flow[] = ["Onboarding", "Account notices", "Transactional"];
const STYLE = `*{box-sizing:border-box;margin:0}body{font:15px/1.5 Inter,-apple-system,sans-serif;color:#0a0a0a;background:#fff}
a{color:inherit}.caps{font:12px/1.4 "DM Mono",ui-monospace,monospace;letter-spacing:.8px;text-transform:uppercase;color:#55524c}
h1{font-size:32px;font-weight:500;letter-spacing:-1.2px}h2{font-size:26px;font-weight:500;letter-spacing:-.8px}h3{font-size:18px;font-weight:600}`;

const index = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Meerko emails</title><style>${STYLE}
header{padding:40px 32px 32px;background:linear-gradient(#fadf94,#fff)}main{padding:0 32px 80px}
nav{display:flex;flex-wrap:wrap;gap:8px 20px;margin-top:16px}section{border-top:1px solid #ece9e2;padding-top:32px;margin-top:40px}
article{padding:28px 0;scroll-margin-top:0}article+article{border-top:1px solid #ece9e2}.meta{color:#55524c;margin:2px 0 16px}
.pair{display:flex;gap:24px;align-items:flex-start;overflow-x:auto;padding-bottom:8px}iframe{border:1px solid #d9d5cc;flex:none;background:#fff}</style></head><body>
<header><h1>Meerko emails</h1><p class="meta">Every email in every state, with sample data. ${DESKTOP} px wide on the left, ${PHONE} px (a phone) on the right.</p>
<nav>${FLOWS.map((f) => `<a href="#${f.replace(/ /g, "-")}">${f}</a>`).join("")}<a href="all-emails.png">All emails in one picture</a><a href="all-banners.png">All banners</a></nav></header><main>
${FLOWS.map((flow) => {
  const list = rendered.filter((e) => e.flow === flow);
  return `<section id="${flow.replace(/ /g, "-")}"><h2>${flow}</h2><nav>${list.map((e) => `<a href="#${e.name}">${esc(e.title)}${e.state ? `: ${esc(e.state)}` : ""}</a>`).join("")}</nav>
${list
  .map(
    (e) => `<article id="${e.name}"><p class="caps">${esc(e.when)}</p><h3>${esc(e.title)}</h3><p class="meta">${e.state ? `${esc(e.state)} · ` : ""}<a href="${e.name}.html">open alone</a> · <a href="${e.name}.txt">plain text</a></p>
<div class="pair"><iframe loading="lazy" title="${esc(e.title)}, desktop" src="${e.name}.html" width="${DESKTOP}" height="${e.desktop + 2}"></iframe><iframe loading="lazy" title="${esc(e.title)}, phone" src="${e.name}.html" width="${PHONE}" height="${e.phone + 2}"></iframe></div></article>`,
  )
  .join("\n")}</section>`;
}).join("\n")}
</main></body></html>`;
writeFileSync(join(out, "index.html"), index);

const COLUMNS = 6;
const CELL = { desktop: 280, phone: 156, gap: 28 };
writeFileSync(
  join(out, "all-emails.html"),
  `<!doctype html><meta charset="utf-8"><style>${STYLE}body{padding:32px;width:${COLUMNS * (CELL.desktop + CELL.phone + 8 + CELL.gap) + 64}px}h2{margin:8px 0 16px}
.grid{display:grid;grid-template-columns:repeat(${COLUMNS},max-content);gap:32px ${CELL.gap}px;margin-bottom:40px}.pair{display:flex;gap:8px;align-items:flex-start;margin-top:8px}img{display:block;border:1px solid #d9d5cc}
p{width:${CELL.desktop + CELL.phone + 8}px;font-size:13px;line-height:1.35}</style>
${FLOWS.map((flow) => `<h2>${flow}</h2><div class="grid">${rendered.filter((e) => e.flow === flow).map((e) => `<div><p><b>${esc(e.title)}</b><br>${esc(e.state ?? e.when)}</p><div class="pair"><img src="${e.name}.desktop.png" width="${CELL.desktop}"><img src="${e.name}.phone.png" width="${CELL.phone}"></div></div>`).join("")}</div>`).join("")}`,
);
const sheetWidth = COLUMNS * (CELL.desktop + CELL.phone + 8 + CELL.gap) + 64;
// Chrome's screenshots stop at 16384 pixels, so the scale gives way if the sheet is taller than that.
await chrome.shoot(open("all-emails.html"), sheetWidth, (height) => ({ file: "all-emails.png", scale: Math.min(1.5, 16000 / height) }));

const banners = [...new Set(LIFECYCLE_EMAILS.flatMap((e) => [...e.html.matchAll(/email\/heroes\/([a-z-]+\.jpg)/g)].map((m) => m[1]!)))];
writeFileSync(
  join(out, "all-banners.html"),
  `<!doctype html><meta charset="utf-8"><style>${STYLE}body{padding:32px;width:1328px;display:grid;grid-template-columns:600px 600px;gap:28px 64px}img{display:block;width:600px;border:1px solid #ece9e2;margin-top:8px}</style>
${banners.map((b) => `<div><span class="caps">${b.replace("-light.jpg", "").replace(/-/g, " ")}</span><img src="email/heroes/${b}"></div>`).join("")}`,
);
await chrome.shoot(open("all-banners.html"), 1328, () => ({ file: "all-banners.png", scale: 2 }));
await chrome.close();
console.log(`\n${rendered.length} emails, ${banners.length} banners\n${join(out, "index.html")}`);
