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
 * A raised arm, drawn from the shoulder: upper arm to the elbow, forearm to the paw, in the forelimb's own colour and
 * ending in its paw. The mascot's own forelimb is a short blob made for resting at the chest; rotated far it floats.
 */
interface Reach {
  elbow: [number, number];
  paw: [number, number];
}

/** Where a drawn arm leaves the body: the side of the chest, under the head. */
const SHOULDER_JOINT = { left: [147, 148], right: [204, 148] } as const;
const ARM_FILL = "#D88E40";
const ARM_LIGHT = "#E9A250";
const PAW_FILL = "#3A261C";
const CLAW = "#1E120D";

function drawnArm(side: "left" | "right", { elbow, paw }: Reach): string {
  const [sx, sy] = SHOULDER_JOINT[side];
  const [ex, ey] = elbow;
  const [px, py] = paw;
  // The paw points along the forearm, toes at the far end.
  const angle = (Math.atan2(py - ey, px - ex) * 180) / Math.PI;
  const d = `M${sx} ${sy} Q${ex} ${ey} ${px} ${py}`;
  return (
    `<path d="${d}" fill="none" stroke="${ARM_FILL}" stroke-width="19" stroke-linecap="round"/>` +
    `<path d="${d}" fill="none" stroke="${ARM_LIGHT}" stroke-width="6" stroke-linecap="round" opacity=".55" transform="translate(${side === "left" ? -2 : 2} -2)"/>` +
    `<g transform="translate(${px} ${py}) rotate(${angle})">` +
    `<ellipse cx="3" cy="0" rx="10" ry="8" fill="${PAW_FILL}"/>` +
    `<path d="M8 -4 l4 0 M9 0 l4 0 M8 4 l4 0" stroke="${CLAW}" stroke-width="1.6" stroke-linecap="round"/>` +
    `</g>`
  );
}

interface Pose {
  /**
   * Each arm: a rotation in degrees of the mascot's own forelimb (0 is the paws together at the chest; negative turns
   * the left one out, positive the right; keep it small, it only looks right near the chest), or a {@link Reach} for
   * a raised arm.
   */
  left?: number | Reach;
  right?: number | Reach;
  mouth?: keyof typeof MOUTHS;
  /** Drawn behind the arms, so the paws hold it. Mascot coordinates (about 150×320, feet at y≈338). */
  prop?: (paws: { left: [number, number]; right: [number, number] }) => string;
  /** Drawn on top of everything: sparkles, a sweat drop. */
  over?: string;
}

function mascot(pose: Pose): string {
  const left = pose.left ?? 0;
  const right = pose.right ?? 0;
  const arm = (side: "left" | "right", how: number | Reach) =>
    typeof how === "number"
      ? `<g transform="rotate(${how} ${SHOULDER[side][0]} ${SHOULDER[side][1]})">${(side === "left" ? LEFT_ARM : RIGHT_ARM).map((i) => PARTS[i]).join("")}</g>`
      : drawnArm(side, how);
  const paw = (side: "left" | "right", how: number | Reach): [number, number] => (typeof how === "number" ? pawAt(side, how) : how.paw);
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

const magnifier = ([x, y]: [number, number]) =>
  `<line x1="${x}" y1="${y}" x2="${x + 22}" y2="${y - 26}" stroke="${dark}" stroke-width="6" stroke-linecap="round"/>` +
  `<circle cx="${x + 34}" cy="${y - 40}" r="18" fill="#dff3ff" fill-opacity=".85" stroke="${dark}" stroke-width="5"/>` +
  `<path d="M${x + 26} ${y - 48} q6 -5 13 -2" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`;

const envelope = (cx: number, cy: number, w = 54, h = 36, at = true) =>
  `<g><rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="4" fill="#fff" stroke="${dark}" stroke-width="3"/>` +
  `<path d="M${cx - w / 2 + 2} ${cy - h / 2 + 2} L${cx} ${cy + 3} L${cx + w / 2 - 2} ${cy - h / 2 + 2}" fill="none" stroke="${dark}" stroke-width="3" stroke-linejoin="round"/>` +
  (at ? `<circle cx="${cx + w / 2 - 4}" cy="${cy - h / 2 + 2}" r="10" fill="${saffron}" stroke="${dark}" stroke-width="2.5"/><text x="${cx + w / 2 - 4}" y="${cy - h / 2 + 6.5}" font-family="Inter,sans-serif" font-weight="700" font-size="13" text-anchor="middle" fill="${dark}">@</text>` : "") +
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
  // Waving hello, the other paw at its chest.
  welcome: { left: { elbow: [110, 150], paw: [104, 102] }, mouth: "open", over: sparkle(60, 70) + sparkle(290, 110, 0.7) },
  // Holding a plug up in both paws: its cable runs off to the card on the left.
  "connect-ai": {
    left: -12,
    right: 12,
    prop: () => plug([176, 162], `M176 172 C 176 290, 60 300, 10 250`),
    over: sparkle(110, 120, 0.8, "#a8f326"),
  },
  // On the lookout, a magnifying glass raised beside its face.
  "find-leads": {
    right: { elbow: [238, 168], paw: [238, 122] },
    prop: ({ right }) => magnifier([right[0] - 2, right[1] + 4]),
    over: sparkle(300, 40, 0.7, "#a8f326"),
  },
  // An envelope with an @, held out in both paws.
  "find-emails": { left: -35, right: 35, prop: () => envelope(176, 160, 84, 56), over: sparkle(240, 110, 0.8) },
  // Leaning on a postbox with the flag up.
  "connect-mailbox": {
    left: { elbow: [118, 172], paw: [100, 184] },
    prop: () =>
      `<rect x="44" y="230" width="10" height="108" fill="${dark}"/>` +
      `<path d="M22 238 V196 a27 27 0 0 1 54 0 V238 Z" fill="${saffron}" stroke="${dark}" stroke-width="3.5"/>` +
      `<rect x="34" y="200" width="30" height="5" rx="2" fill="${dark}"/>` +
      `<rect x="78" y="176" width="5" height="34" fill="${dark}"/><rect x="83" y="176" width="20" height="12" fill="#a8f326" stroke="${dark}" stroke-width="2.5"/>` +
      envelope(49, 188, 30, 20, false),
  },
  // Throwing a paper plane, two more already flying.
  "start-sequence": {
    right: { elbow: [244, 156], paw: [250, 106] },
    mouth: "open",
    prop: ({ right }) => plane(right[0] + 16, right[1] - 8, 1.1),
    over: plane(70, 80, 0.7, -10) + plane(30, 150, 0.55, -25),
  },
  // Holding an email up for review, a big check beside it.
  "approval-waiting": {
    left: -30,
    right: 30,
    prop: () =>
      `<rect x="146" y="128" width="60" height="70" rx="4" fill="#fff" stroke="${dark}" stroke-width="3"/>` +
      `<rect x="154" y="140" width="44" height="5" rx="2" fill="#d9d2c4"/><rect x="154" y="152" width="36" height="5" rx="2" fill="#d9d2c4"/><rect x="154" y="164" width="40" height="5" rx="2" fill="#d9d2c4"/>`,
    over: `<circle cx="270" cy="110" r="24" fill="${saffron}" stroke="${dark}" stroke-width="3"/><path d="M259 110 l8 8 l14 -16" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  // Both paws up: the first emails went out.
  "first-emails-approved": {
    left: { elbow: [110, 144], paw: [102, 94] },
    right: { elbow: [241, 144], paw: [249, 94] },
    mouth: "open",
    over: confetti + plane(275, 160, 0.7, -25) + plane(55, 110, 0.6, -15) + sparkle(250, 80) + sparkle(90, 40, 0.7),
  },
  // An almost empty jar with one coin left, and a worried look.
  "credits-low": {
    left: -25,
    right: 25,
    mouth: "worried",
    prop: () =>
      `<path d="M148 146 h56 v8 h-4 v44 a8 8 0 0 1 -8 8 h-32 a8 8 0 0 1 -8 -8 v-44 h-4 Z" fill="#e8f4fb" fill-opacity=".9" stroke="${dark}" stroke-width="3"/>` +
      `<ellipse cx="176" cy="198" rx="10" ry="4" fill="${saffron}" stroke="${dark}" stroke-width="2"/>`,
    over: sweat,
  },
  // Holding the two ends of a cable that came apart.
  "mailbox-disconnected": {
    left: { elbow: [126, 190], paw: [136, 162] },
    right: { elbow: [225, 190], paw: [215, 162] },
    mouth: "worried",
    prop: ({ left, right }) =>
      plug([left[0] - 4, left[1] - 6], `M${left[0] - 4} ${left[1] + 8} C ${left[0] - 30} 260, 60 290, 10 270`) +
      `<path d="M${right[0] + 4} ${right[1] + 8} C ${right[0] + 30} 260, 290 290, 330 270" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>` +
      `<rect x="${right[0] - 7}" y="${right[1] - 14}" width="22" height="24" rx="5" fill="${ink}"/><rect x="${right[0] - 3}" y="${right[1] - 10}" width="4" height="9" fill="#555"/><rect x="${right[0] + 7}" y="${right[1] - 10}" width="4" height="9" fill="#555"/>`,
    over: sweat + `<path d="M171 120 l4 -8 l4 8 M168 128 l-6 4 M182 128 l6 4" stroke="${red}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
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
