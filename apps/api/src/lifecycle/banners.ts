/**
 * Draws the lifecycle emails' banners: one 1280×480 PNG per email (shown at 600 wide), in the workspace's look —
 * light paper, hairline cards, mono labels, saffron and lime — with the meerkat beside a card that shows the step,
 * posed doing that email's step (waving, plugging in its AI, on the lookout, holding an email, at its postbox…).
 *
 *   pnpm --filter @meerko/api email-banners
 *
 * Writes `apps/web/public/email/heroes/*.png`, which the web app serves at meerko.ai/email/heroes/. Needs Google Chrome (headless) and the network, for the Inter and JetBrains Mono web fonts.
 * The PNGs are committed: run this only to change a banner.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PUBLIC = fileURLToPath(new URL("../../../web/public/", import.meta.url));
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const ink = "#16161a";
const line = "#e6e1d6";
const muted = "#5f5b53";
const dim = "#8c857d";
const saffron = "#f4b400";
const green = "#15803d";
const red = "#b91c1c";

/**
 * The mascot (`meerko-mascot.svg`, the vector of the brand's `meerko-mascot.png`) is 33 separate shapes, so it can be
 * posed: each forearm and its paw rotate together around the shoulder, the mouth can be swapped, and a prop sits in
 * its paws. Indices below are the shapes' order in that file.
 */
const MASCOT_INNER = readFileSync(join(PUBLIC, "meerko-mascot.svg"), "utf8")
  .replace(/^<svg[^>]*>/, "")
  .replace(/<\/svg>\s*$/, "");
/**
 * Every drawn element in paint order: the 33 shapes (nested `<svg>`) and, between them, the `<ellipse>`s that draw
 * the eyes (white, iris, highlight) and the nostrils. Missing those leaves the eye patches plain black.
 */
const ELEMENTS = MASCOT_INNER.match(/<svg [^>]*>.*?<\/svg>|<ellipse[^>]*\/>/gs)!;
if (MASCOT_INNER.replace(/<svg [^>]*>.*?<\/svg>|<ellipse[^>]*\/>/gs, "").trim()) {
  throw new Error("meerko-mascot.svg has an element the banner script doesn't draw; add it to ELEMENTS");
}
/** The shapes alone, numbered as below. */
const PARTS = ELEMENTS.filter((e) => e.startsWith("<svg"));
const LEFT_ARM = [18, 15, 16, 17]; // forearm, paw, two claw lines (the viewer's left)
const RIGHT_ARM = [22, 19, 20, 21];
const MOUTH = 14;
const SHOULDER = { left: [134, 170], right: [217, 170] } as const;
/** Where each paw rests with the arm down. */
const PAW = { left: [165, 180], right: [186, 180] } as const;

const dark = "#3f2a20";

/** Where a paw ends up with its arm rotated by `deg` (SVG rotate, clockwise). */
function pawAt(side: "left" | "right", deg: number): [number, number] {
  const [px, py] = SHOULDER[side];
  const [x, y] = PAW[side];
  const r = (deg * Math.PI) / 180;
  return [px + (x - px) * Math.cos(r) - (y - py) * Math.sin(r), py + (x - px) * Math.sin(r) + (y - py) * Math.cos(r)];
}

const MOUTHS = {
  smile: PARTS[MOUTH]!,
  open: `<path d="M163 84 Q175.5 104 188 84 Z" fill="#2a1912"/><path d="M168 92 Q175.5 101 183 92 Q175.5 96 168 92 Z" fill="#e2725b"/>`,
  worried: `<path d="M165 90 Q175.5 82 186 90" fill="none" stroke="#2a1912" stroke-width="2.6" stroke-linecap="round"/>`,
};

/**
 * One arm: the mascot's own short forelimb, never stretched or redrawn (a long drawn arm reads as a tube, not as this
 * meerkat). `turn` rotates it at the shoulder (0 is the paw at the chest; negative turns the left one up and out,
 * positive the right) and `lift` raises the whole forelimb a little, for a paw held up at chest height. Both are kept
 * small so the paw stays attached to the body.
 */
interface Arm {
  turn?: number;
  lift?: [number, number];
}
const MAX_TURN = 60;
const MAX_LIFT = 24;

interface Pose {
  left?: Arm;
  right?: Arm;
  mouth?: keyof typeof MOUTHS;
  /** Drawn behind the arms, so the paws hold it. Mascot coordinates (about 150×320, feet at y≈338). */
  prop?: (paws: { left: [number, number]; right: [number, number] }) => string;
  /** Drawn on top of everything: sparkles, a sweat drop. */
  over?: string;
}

function mascot(pose: Pose): string {
  const left = pose.left ?? {};
  const right = pose.right ?? {};
  for (const a of [left, right]) {
    const [dx, dy] = a.lift ?? [0, 0];
    if (Math.abs(a.turn ?? 0) > MAX_TURN || Math.hypot(dx, dy) > MAX_LIFT) throw new Error("arm posed too far: keep the forelimb at the chest");
  }
  const arm = (side: "left" | "right", { turn = 0, lift: [dx, dy] = [0, 0] }: Arm) =>
    `<g transform="translate(${dx} ${dy}) rotate(${turn} ${SHOULDER[side][0]} ${SHOULDER[side][1]})">${(side === "left" ? LEFT_ARM : RIGHT_ARM).map((i) => PARTS[i]).join("")}</g>`;
  const paw = (side: "left" | "right", { turn = 0, lift: [dx, dy] = [0, 0] }: Arm): [number, number] => {
    const [x, y] = pawAt(side, turn);
    return [x + dx, y + dy];
  };
  // Everything but the posed arms and the swappable mouth, in the file's paint order (eyes included).
  const posed = new Set([...LEFT_ARM, ...RIGHT_ARM, MOUTH].map((i) => PARTS[i]));
  const body = ELEMENTS.filter((e) => !posed.has(e)).join("");
  const prop = pose.prop?.({ left: paw("left", left), right: paw("right", right) }) ?? "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 0 320 345">` +
    body +
    MOUTHS[pose.mouth ?? "smile"] +
    prop +
    arm("left", left) +
    arm("right", right) +
    (pose.over ?? "") +
    `</svg>`
  );
}

// --- Props, in mascot coordinates ---


/**
 * Where a prop held in both paws sits: its lower edge just inside the tops of the paws (y≈167–192), so the paws grip
 * its bottom edge and the rest of it shows above them. Held props are wider than the two paws together (x≈155–196),
 * so their corners show either side.
 */
const HOLD_BOTTOM = 179;

const envelope = (cx: number, cy: number, w = 54, h = 36, at = true) =>
  `<g><rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="4" fill="#fff" stroke="${dark}" stroke-width="3"/>` +
  `<path d="M${cx - w / 2 + 2} ${cy - h / 2 + 2} L${cx} ${cy + 3} L${cx + w / 2 - 2} ${cy - h / 2 + 2}" fill="none" stroke="${dark}" stroke-width="3" stroke-linejoin="round"/>` +
  // The @ badge sits inside the envelope's top-right corner, never past its edge.
  (at
    ? `<circle cx="${cx + w / 2 - 9}" cy="${cy - h / 2 + 9}" r="7" fill="${saffron}" stroke="${dark}" stroke-width="2"/><text x="${cx + w / 2 - 9}" y="${cy - h / 2 + 12.5}" font-family="Inter,sans-serif" font-weight="700" font-size="10" text-anchor="middle" fill="${dark}">@</text>`
    : "") +
  `</g>`;

const plane = (x: number, y: number, s = 1, rot = -18) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M-26 0 L26 -14 L4 16 L-2 4 Z" fill="#fff" stroke="${dark}" stroke-width="3" stroke-linejoin="round"/><path d="M-2 4 L26 -14" stroke="${dark}" stroke-width="2.5"/></g>`;

const plug = ([x, y]: [number, number], cable: string) =>
  `<path d="${cable}" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>` +
  `<rect x="${x - 11}" y="${y - 16}" width="22" height="26" rx="5" fill="${ink}"/>` +
  `<rect x="${x - 11}" y="${y - 6}" width="22" height="5" fill="#a8f326"/>` +
  `<rect x="${x - 7}" y="${y - 28}" width="4" height="13" rx="1.5" fill="#9b9488"/><rect x="${x + 3}" y="${y - 28}" width="4" height="13" rx="1.5" fill="#9b9488"/>`;

const sparkle = (x: number, y: number, s = 1, c = saffron) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -10 L2.5 -2.5 L10 0 L2.5 2.5 L0 10 L-2.5 2.5 L-10 0 L-2.5 -2.5 Z" fill="${c}"/>`;

const confetti = [
  [40, 60, "#a8f326", 20],
  [70, 30, saffron, -30],
  [280, 50, "#f2a93b", 40],
  [300, 120, "#a8f326", -10],
  [50, 140, "#1d4ed8", 60],
  [260, 20, "#e2725b", 15],
  [30, 230, saffron, -45],
  [305, 200, "#e2725b", 30],
]
  .map(([x, y, c, r]) => `<rect x="${x}" y="${y}" width="9" height="5" rx="1" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`)
  .join("");

const sweat = `<path d="M232 60 q-7 11 0 15 q7 -4 0 -15 Z" fill="#8fc9f0" stroke="#4a8fc0" stroke-width="1.5"/>`;

const POSES: Record<string, Pose> = {
  // Hello: the mascot's own resting pose, paws folded at its chest, with an open smile and sparkles.
  welcome: { mouth: "open", over: sparkle(60, 70) + sparkle(290, 110, 0.7) + sparkle(270, 200, 0.5, "#a8f326") },
  // Holding a plug in both paws, its prongs up: its cable runs off to the card on the left.
  "connect-ai": {
    prop: () => plug([176, HOLD_BOTTOM - 14], `M176 ${HOLD_BOTTOM - 4} C 176 290, 60 300, 10 250`),
    over: sparkle(110, 120, 0.8, "#a8f326"),
  },
  // On the lookout: a magnifying glass held by its handle in both paws, the lens on its chest below the chin.
  "find-leads": {
    prop: () =>
      `<line x1="176" y1="${HOLD_BOTTOM + 4}" x2="176" y2="152" stroke="${dark}" stroke-width="6" stroke-linecap="round"/>` +
      `<circle cx="176" cy="136" r="17" fill="#dff3ff" fill-opacity=".9" stroke="${dark}" stroke-width="4.5"/>` +
      `<path d="M168 128 q5 -5 11 -3" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`,
    over: sparkle(260, 90, 0.8, "#a8f326") + sparkle(95, 140, 0.6),
  },
  // An envelope with an @, held at its chest with the paws on its lower corners.
  "find-emails": { prop: () => envelope(176, HOLD_BOTTOM - 19, 60, 38), over: sparkle(240, 110, 0.8) },
  // Standing beside its postbox, flag up and a letter in the slot.
  "connect-mailbox": {
    over: sparkle(110, 150, 0.7),
    prop: () =>
      `<rect x="44" y="230" width="10" height="108" fill="${dark}"/>` +
      `<path d="M22 238 V196 a27 27 0 0 1 54 0 V238 Z" fill="${saffron}" stroke="${dark}" stroke-width="3.5"/>` +
      `<rect x="34" y="200" width="30" height="5" rx="2" fill="${dark}"/>` +
      `<rect x="78" y="176" width="5" height="34" fill="${dark}"/><rect x="83" y="176" width="20" height="12" fill="#a8f326" stroke="${dark}" stroke-width="2.5"/>` +
      envelope(49, 188, 30, 20, false),
  },
  // A paper plane held at its chest, nose up and ready to go; two more already flying.
  "start-sequence": {
    mouth: "open",
    prop: () => plane(180, HOLD_BOTTOM - 14, 1.15, -22),
    over: plane(70, 80, 0.7, -10) + plane(30, 150, 0.55, -25),
  },
  // Holding a draft up for review, paws on its lower corners, a big check beside it.
  "approval-waiting": {
    prop: () =>
      `<rect x="149" y="${HOLD_BOTTOM - 54}" width="54" height="54" rx="3" fill="#fff" stroke="${dark}" stroke-width="3"/>` +
      `<rect x="156" y="${HOLD_BOTTOM - 45}" width="40" height="4" rx="2" fill="#d9d2c4"/><rect x="156" y="${HOLD_BOTTOM - 36}" width="32" height="4" rx="2" fill="#d9d2c4"/><rect x="156" y="${HOLD_BOTTOM - 27}" width="36" height="4" rx="2" fill="#d9d2c4"/>`,
    over: `<circle cx="270" cy="110" r="24" fill="${saffron}" stroke="${dark}" stroke-width="3"/><path d="M259 110 l8 8 l14 -16" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  // Celebrating in its resting pose, paws folded at its chest: an open smile, confetti and paper planes. The first
  // emails went out.
  "first-emails-approved": {
    mouth: "open",
    over: confetti + plane(275, 160, 0.7, -25) + plane(55, 110, 0.6, -15) + sparkle(250, 80) + sparkle(90, 40, 0.7),
  },
  // An almost empty coin jar at its feet, one coin left, and a worried look.
  "credits-low": {
    mouth: "worried",
    over:
      `<path d="M236 276 h64 v9 h-5 v44 a9 9 0 0 1 -9 9 h-36 a9 9 0 0 1 -9 -9 v-44 h-5 Z" fill="#e8f4fb" fill-opacity=".92" stroke="${dark}" stroke-width="3"/>` +
      `<rect x="244" y="268" width="48" height="10" rx="3" fill="${saffron}" stroke="${dark}" stroke-width="2.5"/>` +
      `<ellipse cx="268" cy="330" rx="11" ry="4.5" fill="${saffron}" stroke="${dark}" stroke-width="2"/>` +
      sweat,
  },
  // A cable that came apart, its two ends on the ground beside the mascot with a spark between, and a worried look.
  "mailbox-disconnected": {
    mouth: "worried",
    over:
      `<path d="M10 318 C 24 330, 34 330, 44 328" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>` +
      `<g transform="rotate(90 56 328)">${plug([56, 328], "")}</g>` +
      `<path d="M330 318 C 316 330, 306 330, 296 328" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>` +
      `<rect x="276" y="317" width="20" height="22" rx="5" fill="${ink}"/><rect x="280" y="322" width="7" height="4" fill="#555"/><rect x="280" y="330" width="7" height="4" fill="#555"/>` +
      `<path d="M78 296 l5 -9 l5 9 M70 306 l-7 4 M96 306 l7 4" stroke="${red}" stroke-width="3" fill="none" stroke-linecap="round"/>` +
      `<path d="M256 300 l5 -9 l5 9 M248 310 l-7 4 M274 310 l7 4" stroke="${red}" stroke-width="3" fill="none" stroke-linecap="round"/>` +
      sweat,
  },
  // A bank card held up in its paws, a red cross badge beside it, and a worried look: the renewal didn't go through.
  "payment-failed": {
    mouth: "worried",
    prop: () =>
      `<rect x="142" y="${HOLD_BOTTOM - 42}" width="68" height="44" rx="6" fill="#fff" stroke="${dark}" stroke-width="3"/>` +
      `<rect x="142" y="${HOLD_BOTTOM - 32}" width="68" height="8" fill="${dark}"/>` +
      `<rect x="150" y="${HOLD_BOTTOM - 16}" width="24" height="5" rx="2" fill="#d9d2c4"/><rect x="180" y="${HOLD_BOTTOM - 16}" width="16" height="5" rx="2" fill="#d9d2c4"/>`,
    over:
      `<circle cx="270" cy="110" r="24" fill="#fdecec" stroke="${red}" stroke-width="3"/><path d="M261 101 l18 18 M279 101 l-18 18" stroke="${red}" stroke-width="5" stroke-linecap="round"/>` +
      sweat,
  },
};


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
  "payment-failed": {
    tint: "#faf3f1",
    glow: "#f8d3cc",
    card:
      `<div class="title">${mono("BILLING")}</div>` +
      row(`<b>Meerko Pro</b><br>${mono("renewal · card declined")}`, pill("● payment failed", red, "#fdecec")) +
      row(mono("Stripe tries the card again"), mono("Pro stays on meanwhile", green)) +
      `<div class="actions"><span class="btn">Update card</span></div>`,
  },
};

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=JetBrains+Mono:wght@500;600&display=block');
*{box-sizing:border-box;margin:0}
body{width:1280px;height:480px;overflow:hidden;font-family:Inter,sans-serif;color:${ink}}
.stage{position:relative;width:1280px;height:480px;overflow:hidden}
.dots{position:absolute;inset:0;background-image:radial-gradient(${line} 1.6px,transparent 1.6px);background-size:28px 28px;opacity:.9}
.glow{position:absolute;left:170px;top:40px;width:560px;height:560px;border-radius:50%}
.card{position:absolute;left:110px;top:92px;width:580px;background:#fff;border:1.5px solid ${line};border-radius:16px;padding:26px 30px;box-shadow:0 24px 48px -24px rgba(22,22,26,.25);transform:rotate(-2deg)}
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
.mascot{position:absolute;right:16px;bottom:4px;height:460px}
.mascot svg{height:460px;width:auto}
.wordmark{position:absolute;left:48px;top:36px}
`;

function page(b: Banner, pose: Pose): string {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="stage" style="background:${b.tint}"><div class="dots"></div><div class="glow" style="background:${b.glow}"></div><div class="card">${b.card}</div><div class="mascot">${mascot(pose)}</div><div class="wordmark">${mono("MEERKO", ink)}</div></div></body></html>`;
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
  const pose = POSES[name];
  if (!pose) throw new Error(`no mascot pose for ${name}`);
  shoot(page(banner, pose), join(heroes, `${name}.png`), [1280, 480]);
  console.log(`email/heroes/${name}.png`);
}
