/**
 * Renders every lifecycle email the way PostHog would send it, for each user state it can meet, and screenshots it
 * at desktop and mobile width. For reviewing copy and layout before a release; nothing is sent.
 *
 *   pnpm --filter @meerko/api email-preview [out-dir]      # default: a new folder in the OS temp dir
 *
 * Liquid is filled with liquidjs and a sample person; images load from `apps/web/public/email/` so new banners show
 * before they're deployed. Needs Google Chrome (headless).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Liquid } from "liquidjs";
import { LIFECYCLE_EMAILS } from "./index.ts";
import { reachableSteps, samplePerson, STATE_AT } from "./sequence.ts";
import { EMAIL_ASSETS } from "./shell.ts";
import { SENDERS } from "./types.ts";

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const ASSETS = fileURLToPath(new URL("../../../web/public/email", import.meta.url));
const out = resolve(process.argv[2] ?? mkdtempSync(join(tmpdir(), "meerko-emails-")));
mkdirSync(out, { recursive: true });

const liquid = new Liquid();
// One sample event carrying every email's properties (payment_failed's as core/billing.ts formats them).
const event = {
  properties: { sequence_id: "seq_123", mailbox: "you@yourcompany.com", balance: 38, invoice: "in_123", amount: "$49.00", next_attempt: "on 16 December 2026" },
};

/** A mail client's view: the subject and preheader above the message, as an inbox shows them. */
function page(subject: string, preheader: string, from: string, html: string, width?: number): string {
  // Headless Chrome won't make a window narrower than 500px, so the phone width is a fixed-width body inside it.
  const body = width ? `width:${width}px;border-right:1px dashed #cfc9be` : "";
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#ffffff;${body}">
<div style="padding:16px 20px;border-bottom:1px solid #e6e1d6;font-family:-apple-system,sans-serif;background:#f7f7f5">
<div style="font-size:12px;color:#8c857d">From: ${from}</div>
<div style="font-size:17px;font-weight:600;color:#16161a;margin-top:4px">${subject}</div>
<div style="font-size:13px;color:#5f5b53;margin-top:2px">${preheader}</div></div>
${html.split(EMAIL_ASSETS).join(`file://${ASSETS}`)}
<script>addEventListener("load", () => { document.title = String(document.documentElement.scrollHeight) })</script></body></html>`;
}

function shoot(file: string, png: string, width: number) {
  const flags = ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--force-device-scale-factor=2", "--virtual-time-budget=3000"];
  const dom = execFileSync(CHROME, [...flags, `--window-size=${width},800`, "--dump-dom", `file://${file}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const height = Number(dom.match(/<title>(\d+)<\/title>/)?.[1] ?? 2000);
  execFileSync(CHROME, [...flags, `--window-size=${width},${height}`, `--screenshot=${png}`, `file://${file}`], { stdio: "ignore" });
}

for (const email of LIFECYCLE_EMAILS) {
  const states = email.known ? reachableSteps(email.known).filter((s) => s !== "done" || email.key === "welcome") : [null];
  for (const step of states) {
    const name = step ? `${email.key}--${step}` : email.key;
    const ctx = { person: samplePerson(step ? STATE_AT[step] : {}), event, unsubscribe_url: "https://meerko.ai/unsubscribe-example" };
    const r = (t: string) => liquid.parseAndRenderSync(t, ctx);
    const from = SENDERS[email.sender].name;
    const file = join(out, `${name}.html`);
    const phone = join(out, `${name}.mobile.html`);
    writeFileSync(file, page(r(email.subject), r(email.preheader), from, r(email.html)));
    writeFileSync(phone, page(r(email.subject), r(email.preheader), from, r(email.html), 390));
    writeFileSync(join(out, `${name}.txt`), `Subject: ${r(email.subject)}\n\n${r(email.text)}\n`);
    shoot(file, join(out, `${name}.desktop.png`), 900);
    shoot(phone, join(out, `${name}.mobile.png`), 500);
    console.log(name);
  }
}
console.log(`\n${out}`);
