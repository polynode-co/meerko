/**
 * Draws the lifecycle emails' banners: one 1280×480 PNG per email (shown at 600 wide), in the workspace's look —
 * light paper, hairline cards, mono labels, saffron and lime — with the meerkat beside a card that shows the step.
 * Also the 96×96 signature mark.
 *
 *   pnpm --filter @meerko/api email-banners
 *
 * Writes `apps/web/public/email/heroes/*.png` and `apps/web/public/email/signature.png`, which the web app serves at
 * meerko.ai/email/. Needs Google Chrome (headless) and the network, for the Inter and JetBrains Mono web fonts.
 * The PNGs are committed: run this only to change a banner.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PUBLIC = fileURLToPath(new URL("../../../web/public/", import.meta.url));
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const MASCOT = readFileSync(join(PUBLIC, "meerko-mascot.svg"), "utf8");
const ICON = readFileSync(join(PUBLIC, "meerko-icon.svg"), "utf8");

const ink = "#16161a";
const line = "#e6e1d6";
const muted = "#5f5b53";
const dim = "#8c857d";
const saffron = "#f4b400";
const green = "#15803d";
const red = "#b91c1c";

const mono = (s: string, color = dim) => `<span class="mono" style="color:${color}">${s}</span>`;
const pill = (s: string, fg: string, bg: string) => `<span class="pill" style="color:${fg};background:${bg}">${s}</span>`;
const row = (left: string, right = "") => `<div class="row"><div>${left}</div><div>${right}</div></div>`;
const bar = (w: number) => `<div class="bar" style="width:${w}px"></div>`;

interface Banner {
  /** The ground behind everything. */
  tint: string;
  /** A soft disc behind the card. */
  glow: string;
  card: string;
}

const OK = pill("● connected", green, "#e7f6ec");

const BANNERS: Record<string, Banner> = {
  welcome: {
    tint: "#fbf6ea",
    glow: "#fde9a8",
    card:
      `<div class="title">${mono("MEERKO · OUTBOUND FOR YOUR AI", saffron)}</div>` +
      row(`<b>Find the people</b>`, pill("✓", green, "#e7f6ec")) +
      row(`<b>Find their emails</b>`, pill("✓", green, "#e7f6ec")) +
      row(`<b>Send from your inbox</b>`, pill("✓", green, "#e7f6ec")),
  },
  "connect-ai": {
    tint: "#f7f5ef",
    glow: "#e7e1ff",
    card: `<div class="title">${mono("YOUR AI ↔ MEERKO")}</div>` + row("<b>Claude</b>", OK) + row("<b>ChatGPT</b>", OK) + row("<b>Cursor</b>", OK),
  },
  "find-leads": {
    tint: "#f6f8ef",
    glow: "#dff3b8",
    card:
      `<div class="title">${mono("LEADS")} ${pill("20 found", ink, "#eef9d6")}</div>` +
      row(`<b>Head of Sales</b> ${mono("· Northwind")}`, pill("fit 92", green, "#e7f6ec")) +
      row(`<b>Founder</b> ${mono("· Brightlane")}`, pill("fit 88", green, "#e7f6ec")) +
      row(`<b>VP Growth</b> ${mono("· Fieldnote")}`, pill("fit 81", green, "#e7f6ec")),
  },
  "find-emails": {
    tint: "#f4f7f8",
    glow: "#cfe9f2",
    card:
      `<div class="title">${mono("FIND EMAILS")}</div>` +
      row(mono("j••••@northwind.io", ink), pill("verified", green, "#e7f6ec")) +
      row(mono("m••••@brightlane.co", ink), pill("verified", green, "#e7f6ec")) +
      row(mono("s••••@fieldnote.com", ink), pill("finding…", muted, "#f1eee7")),
  },
  "connect-mailbox": {
    tint: "#fbf6ea",
    glow: "#fde9a8",
    card:
      `<div class="title">${mono("MAILBOXES")}</div>` +
      row(`<b>you@yourcompany.com</b><br>${mono("Gmail · sends from your inbox")}`, OK) +
      row(`<b>Outlook</b><br>${mono("Microsoft 365 · one click")}`, pill("+ connect", ink, "#fff6d6")),
  },
  "start-sequence": {
    tint: "#f7f5ef",
    glow: "#ffe2c2",
    card:
      `<div class="title">${mono("SEQUENCE · 3 STEPS")}</div>` +
      row(`${mono("DAY 0")} <b>Intro</b>`, bar(90)) +
      row(`${mono("DAY 3")} <b>Follow-up</b>`, bar(70)) +
      row(`${mono("DAY 7")} <b>Last note</b>`, bar(50)),
  },
  "approval-waiting": {
    tint: "#fbf6ea",
    glow: "#fde9a8",
    card:
      `<div class="title">${mono("WAITING FOR YOUR OK")} ${pill("3", ink, "#fff6d6")}</div>` +
      `<div class="mail"><b>Quick question about Northwind</b>${bar(300)}${bar(240)}${bar(180)}</div>` +
      `<div class="actions"><span class="btn">Approve</span><span class="btn ghost">Edit</span></div>`,
  },
  "first-emails-approved": {
    tint: "#f6f8ef",
    glow: "#dff3b8",
    card:
      `<div class="title">${mono("SENDING")} ${pill("live", green, "#e7f6ec")}</div>` +
      row(`<b>Northwind</b> ${mono("· step 1")}`, pill("✓ sent", green, "#e7f6ec")) +
      row(`<b>Brightlane</b> ${mono("· step 1")}`, pill("✓ sent", green, "#e7f6ec")) +
      row(`<b>Fieldnote</b> ${mono("· step 1")}`, pill("today 15:00", muted, "#f1eee7")),
  },
  "mailbox-disconnected": {
    tint: "#faf3f1",
    glow: "#f8d3cc",
    card:
      `<div class="title">${mono("MAILBOXES")}</div>` +
      row(`<b>you@yourcompany.com</b><br>${mono("sign-in failed · sending paused")}`, pill("● disconnected", red, "#fdecec")) +
      `<div class="actions"><span class="btn">Reconnect</span></div>`,
  },
  "credits-low": {
    tint: "#fbf6ea",
    glow: "#fde9a8",
    card:
      `<div class="title">${mono("CREDITS")}</div>` +
      `<div class="big">38 <span class="unit">left</span></div>` +
      `<div class="meter"><div style="width:12%"></div></div>` +
      row(mono("search & enrichment stop at 0"), mono("sending is free", green)),
  },
};

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=JetBrains+Mono:wght@500;600&display=block');
*{box-sizing:border-box;margin:0}
body{width:1280px;height:480px;overflow:hidden;font-family:Inter,sans-serif;color:${ink}}
.stage{position:relative;width:1280px;height:480px;overflow:hidden}
.dots{position:absolute;inset:0;background-image:radial-gradient(${line} 1.6px,transparent 1.6px);background-size:28px 28px;opacity:.9}
.glow{position:absolute;left:250px;top:40px;width:560px;height:560px;border-radius:50%}
.card{position:absolute;left:170px;top:92px;width:600px;background:#fff;border:1.5px solid ${line};border-radius:16px;padding:26px 30px;box-shadow:0 24px 48px -24px rgba(22,22,26,.25);transform:rotate(-2deg)}
.title{display:flex;align-items:center;gap:12px;margin-bottom:14px}
.mono{font-family:'JetBrains Mono',monospace;font-size:17px;font-weight:600;letter-spacing:.08em}
.row{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:13px 0;border-top:1.5px solid ${line};font-size:22px;line-height:1.35}
.row b{font-weight:600}
.row .mono{font-size:16px;letter-spacing:.02em}
.pill{display:inline-block;padding:6px 12px;border-radius:999px;font-family:'JetBrains Mono',monospace;font-size:16px;font-weight:600;white-space:nowrap}
.bar{height:12px;border-radius:6px;background:#ece7dc;margin:10px 0 0}
.row .bar{margin:0}
.mail{border-top:1.5px solid ${line};padding-top:14px;font-size:22px}
.actions{display:flex;gap:12px;margin-top:20px}
.btn{background:${ink};color:#a8f326;font-weight:600;font-size:18px;padding:12px 22px}
.btn.ghost{background:#fff;color:${ink};border:1.5px solid ${line}}
.big{font-size:64px;font-weight:700;letter-spacing:-.02em}
.unit{font-size:24px;color:${muted};font-weight:600}
.meter{height:16px;border-radius:8px;background:#f1eee7;margin:12px 0 18px;overflow:hidden}
.meter div{height:100%;background:${saffron}}
.mascot{position:absolute;right:120px;bottom:-60px;height:520px}
.mascot svg{height:520px;width:auto}
.wordmark{position:absolute;left:48px;top:36px}
`;

function page(b: Banner): string {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="stage" style="background:${b.tint}"><div class="dots"></div><div class="glow" style="background:${b.glow}"></div><div class="card">${b.card}</div><div class="mascot">${MASCOT}</div><div class="wordmark">${mono("MEERKO", ink)}</div></div></body></html>`;
}

function shoot(html: string, out: string, [w, h]: [number, number]) {
  const dir = mkdtempSync(join(tmpdir(), "meerko-banner-"));
  const file = join(dir, "page.html");
  writeFileSync(file, html);
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", "--default-background-color=00000000", "--virtual-time-budget=4000", `--window-size=${w},${h}`, `--screenshot=${out}`, `file://${file}`], { stdio: "ignore" });
}

const heroes = join(PUBLIC, "email", "heroes");
mkdirSync(heroes, { recursive: true });
for (const [name, banner] of Object.entries(BANNERS)) {
  shoot(page(banner), join(heroes, `${name}.png`), [1280, 480]);
  console.log(`email/heroes/${name}.png`);
}
// The signature mark: the meerkat's face on a round sand disc, transparent corners so it stays round where
// border-radius doesn't work (Outlook).
shoot(
  `<!doctype html><html><head><style>*{margin:0}html,body{background:transparent}div{width:96px;height:96px;border-radius:50%;background:#f4ebdd;display:flex;align-items:center;justify-content:center;overflow:hidden}svg{width:72px;height:auto;margin-top:14px}</style></head><body><div>${ICON}</div></body></html>`,
  join(PUBLIC, "email", "signature.png"),
  [96, 96],
);
console.log("email/signature.png");
