/**
 * Draws the lifecycle emails' banners: one 1280×480 JPEG per email (shown at 600 wide), in the site's light look: the
 * header's yellow glow with its cubes, fading down into the white email; white cards on a hairline with corner marks;
 * the home page's invented people. The meerkat is posed for each email's step, and each scene is composed differently
 * (beside the card, between two tiles, looking over the top of one) so the set is a family and not one picture.
 *
 *   pnpm --filter @meerko/api email-banners [name…]
 *
 * Writes `apps/web/public/email/heroes/<name>-light.jpg`, which the web app serves at meerko.ai/email/heroes/ (`heroUrl`
 * in shell.ts). The `<name>.png` files beside them are the first design's: emails already sent load them, so they stay.
 * Needs Google Chrome (headless) and the network, for the site's fonts. The pictures are committed: run this only to
 * change a banner.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CHROME } from "./chrome.ts";

const PUBLIC = fileURLToPath(new URL("../../../web/public/", import.meta.url));
// The kit's colours (apps/web globals.css). Yellow is the only accent; red only marks what is broken.
const ink = "#0a0a0a";
const line = "#0a0a0a1f";
const muted = "#55524c";
const accent = "#f4b400";
const accentInk = "#8a6100";
const accentSoft = "#fff6d6";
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

/** The posed meerkat. `only` draws one half of it, so a card can sit between the body and the paws. */
function mascot(pose: Pose, only?: "body" | "paws"): string {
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
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 0 320 345" overflow="visible">` +
    (only === "paws" ? "" : body + MOUTHS[pose.mouth ?? "smile"] + prop) +
    (only === "body" ? "" : arm("left", left) + arm("right", right) + (pose.over ?? "")) +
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
    ? `<circle cx="${cx + w / 2 - 9}" cy="${cy - h / 2 + 9}" r="7" fill="${accent}" stroke="${dark}" stroke-width="2"/><text x="${cx + w / 2 - 9}" y="${cy - h / 2 + 12.5}" font-family="Inter,sans-serif" font-weight="700" font-size="10" text-anchor="middle" fill="${dark}">@</text>`
    : "") +
  `</g>`;

const plane = (x: number, y: number, s = 1, rot = -18) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M-26 0 L26 -14 L4 16 L-2 4 Z" fill="#fff" stroke="${dark}" stroke-width="3" stroke-linejoin="round"/><path d="M-2 4 L26 -14" stroke="${dark}" stroke-width="2.5"/></g>`;

const plug = ([x, y]: [number, number], cable: string) =>
  `<path d="${cable}" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>` +
  `<rect x="${x - 11}" y="${y - 16}" width="22" height="26" rx="5" fill="${ink}"/>` +
  `<rect x="${x - 11}" y="${y - 6}" width="22" height="5" fill="${accent}"/>` +
  `<rect x="${x - 7}" y="${y - 28}" width="4" height="13" rx="1.5" fill="#9b9488"/><rect x="${x + 3}" y="${y - 28}" width="4" height="13" rx="1.5" fill="#9b9488"/>`;

const sparkle = (x: number, y: number, s = 1, c = accent) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -10 L2.5 -2.5 L10 0 L2.5 2.5 L0 10 L-2.5 2.5 L-10 0 L-2.5 -2.5 Z" fill="${c}"/>`;

const confetti = [
  [20, 70, accent, 20],
  [62, 22, ink, -30],
  [292, 40, accent, 40],
  [318, 120, ink, -10],
  [30, 150, "#fadf94", 60],
  [262, 12, "#d39c00", 15],
  [14, 230, accent, -45],
  [322, 205, "#fadf94", 30],
]
  .map(([x, y, c, r]) => `<rect x="${x}" y="${y}" width="10" height="6" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`)
  .join("");

const sweat = `<path d="M232 60 q-7 11 0 15 q7 -4 0 -15 Z" fill="#fff" stroke="${dark}" stroke-width="2"/>`;

/** The spark at each end of a cable that came apart. */
const spark = (x: number, y: number) => `<path d="M${x} ${y} l5 -9 l5 9 M${x - 8} ${y + 10} l-7 4 M${x + 18} ${y + 10} l7 4" stroke="${red}" stroke-width="3" fill="none" stroke-linecap="round"/>`;

const POSES = {
  // Hello: the mascot's own resting pose, paws folded at its chest, with an open smile and sparkles.
  welcome: { mouth: "open", over: sparkle(92, 52) + sparkle(266, 30, 0.7) },
  // Holding a plug in both paws, its prongs up: its cable runs off to the card on the left.
  "connect-ai": { prop: () => plug([176, HOLD_BOTTOM - 14], `M176 ${HOLD_BOTTOM - 4} C 176 300, 40 330, -60 262`), over: sparkle(258, 92, 0.8) },
  // On the lookout: a magnifying glass held by its handle in both paws, the lens on its chest below the chin.
  "find-leads": {
    prop: () =>
      `<line x1="176" y1="${HOLD_BOTTOM + 4}" x2="176" y2="152" stroke="${dark}" stroke-width="6" stroke-linecap="round"/>` +
      `<circle cx="176" cy="136" r="17" fill="#fff" fill-opacity=".92" stroke="${dark}" stroke-width="4.5"/>` +
      `<path d="M167 131 q3 -7 10 -7" fill="none" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>`,
    over: sparkle(96, 120, 0.7),
  },
  // An envelope with an @, held at its chest with the paws on its lower corners.
  "find-emails": { prop: () => envelope(176, HOLD_BOTTOM - 19, 60, 38), over: sparkle(256, 118, 0.7) },
  // Standing beside its postbox, flag up and a letter in the slot.
  "connect-mailbox": {
    prop: () =>
      `<rect x="44" y="230" width="10" height="108" fill="${dark}"/>` +
      `<path d="M22 238 V196 a27 27 0 0 1 54 0 V238 Z" fill="${accent}" stroke="${dark}" stroke-width="3.5"/>` +
      `<rect x="34" y="200" width="30" height="5" rx="2" fill="${dark}"/>` +
      `<rect x="78" y="176" width="5" height="34" fill="${dark}"/><rect x="83" y="176" width="20" height="12" fill="#fff" stroke="${dark}" stroke-width="2.5"/>` +
      envelope(49, 188, 30, 20, false),
  },
  // A paper plane held at its chest, nose up and ready to go; the ones before it are over the cards.
  "start-sequence": { mouth: "open", prop: () => plane(180, HOLD_BOTTOM - 14, 1.15, -22) },
  // Looking over the top of the email that waits, its paws on the edge.
  "approval-waiting": {},
  // Celebrating in its resting pose, paws folded at its chest: an open smile, confetti and paper planes. The first
  // emails went out.
  "first-emails-approved": { mouth: "open", over: confetti + plane(300, 165, 0.7, -25) + plane(48, 105, 0.6, -15) },
  // An almost empty coin jar at its feet, one coin left, and a worried look.
  "credits-low": {
    mouth: "worried",
    over:
      `<path d="M236 276 h64 v9 h-5 v44 a9 9 0 0 1 -9 9 h-36 a9 9 0 0 1 -9 -9 v-44 h-5 Z" fill="#fff" fill-opacity=".9" stroke="${dark}" stroke-width="3"/>` +
      `<rect x="244" y="268" width="48" height="10" rx="3" fill="${accent}" stroke="${dark}" stroke-width="2.5"/>` +
      `<ellipse cx="268" cy="330" rx="11" ry="4.5" fill="${accent}" stroke="${dark}" stroke-width="2"/>` +
      sweat,
  },
  // Its cable came out of the card: the two ends on the ground with sparks between, and a worried look.
  "mailbox-disconnected": {
    mouth: "worried",
    over:
      `<path d="M-96 226 C -98 300, -76 332, -40 328" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>` +
      `<rect x="-42" y="317" width="20" height="22" rx="5" fill="${ink}"/>` +
      spark(-10, 298) +
      `<path d="M122 330 C 104 334, 84 330, 72 328" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>` +
      `<g transform="rotate(-90 62 328)">${plug([62, 328], "")}</g>` +
      sweat,
  },
  // A bank card held up in its paws, a red cross badge beside it, and a worried look: the renewal didn't go through.
  "payment-failed": {
    mouth: "worried",
    prop: () =>
      `<rect x="142" y="${HOLD_BOTTOM - 42}" width="68" height="44" rx="6" fill="#fff" stroke="${dark}" stroke-width="3"/>` +
      `<rect x="142" y="${HOLD_BOTTOM - 32}" width="68" height="8" fill="${dark}"/>` +
      `<rect x="150" y="${HOLD_BOTTOM - 16}" width="24" height="5" rx="2" fill="${accent}"/><rect x="180" y="${HOLD_BOTTOM - 16}" width="16" height="5" rx="2" fill="#d9d5cc"/>`,
    over: `<circle cx="222" cy="136" r="12" fill="#fff" stroke="${red}" stroke-width="2.5"/><path d="M217.5 131.5 l9 9 M226.5 131.5 l-9 9" stroke="${red}" stroke-width="3" stroke-linecap="round"/>` + sweat,
  },
} satisfies Record<string, Pose>;
type BannerName = keyof typeof POSES;

// --- The pieces of a scene, in banner pixels (1280×480, shown at 600: 28px here reads as 13) ---

const asset = (path: string) => `file://${join(PUBLIC, path)}`;
const at = (x: number, y: number, w?: number) => `left:${x}px;top:${y}px;${w ? `width:${w}px;` : ""}`;
const ticks = `<i class="t tl"></i><i class="t tr"></i><i class="t bl"></i><i class="t br"></i>`;
const card = (x: number, y: number, w: number, inner: string, extra = "") => `<div class="card" style="${at(x, y, w)}${extra}">${ticks}${inner}</div>`;
/** The meerkat, `height` tall, its body centred on `x` and its feet at `bottom`. */
const meerkat = (name: BannerName, x: number, height = 440, bottom = 470, only?: "body" | "paws") =>
  `<div class="meerkat" style="height:${height}px;left:${x - height * (166 / 345)}px;top:${bottom - height * (338 / 345)}px">${mascot(POSES[name], only)}</div>`;

const label = (s: string) => `<div class="label"><i class="ring"></i>${s}</div>`;
const logo = (path: string, size = 40) => `<img src="${asset(path)}" style="width:${size}px;height:${size}px;object-fit:contain">`;
const CHECK = `<svg viewBox="0 0 24 24" class="check"><circle cx="12" cy="12" r="12" fill="${accent}"/><path d="M7 12.5l3.4 3.4L17 9" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const done = (s: string) => `<span class="done">${CHECK}${s}</span>`;
const quiet = (s: string) => `<span class="quiet">${s}</span>`;
/** Something broken: the word in ink, only the mark in red. */
const broken = (s: string) => `<span class="broken"><i></i>${s}</span>`;
const row = (left: string, right = "") => `<div class="row"><div class="left">${left}</div>${right}</div>`;
const two = (title: string, sub: string) => `<span class="two"><b>${title}</b><span>${sub}</span></span>`;
/** The home page's button: a yellow tile with an arrow, then the label. */
const cta = (s: string) => `<span class="cta"><i><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="${ink}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg></i>${s}</span>`;
/** The app's fit ring (components/ui/meters.tsx). */
const fit = (score: number) => {
  const round = 2 * Math.PI * 25;
  return `<svg viewBox="0 0 56 56" class="fit"><circle cx="28" cy="28" r="25" fill="#fff" stroke="#ece9e2" stroke-width="5"/><circle cx="28" cy="28" r="25" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(score / 100) * round} ${round}" transform="rotate(-90 28 28)"/><text x="28" y="35" text-anchor="middle">${score}</text></svg>`;
};
const flying = (x: number, y: number, s: number, rot: number) => `<svg style="position:absolute;left:${x}px;top:${y}px;overflow:visible" width="1" height="1">${plane(0, 0, s, rot)}</svg>`;
const tile = (x: number, y: number, path: string, rot: number, size = 124) => `<div class="card tile" style="${at(x, y, size)}height:${size}px;transform:rotate(${rot}deg)">${ticks}${logo(path, Math.round(size * 0.48))}</div>`;
const dashes = (d: string) => `<svg class="dashes" viewBox="0 0 1280 480"><path d="${d}" fill="none" stroke="#d39c00" stroke-width="2.5" stroke-dasharray="9 9"/></svg>`;

interface Scene {
  /** Where the glow is strongest, in percent from the left. */
  glow: [number, number];
  draw: string;
}

/** The people are the home page's (apps/web components/home/hero-demo.tsx): made up, at invented companies. */
const SCENES: Record<BannerName, Scene> = {
  // The user's AI on one side, their mailbox on the other, Meerko in between.
  welcome: {
    glow: [50, 8],
    draw:
      dashes("M330 236 H520 M760 236 H950") +
      tile(120, 118, "logos/agents/claude.svg", -6) +
      tile(224, 200, "logos/agents/openai.svg", 5) +
      `<div class="caption" style="${at(104, 368, 260)}">Your AI</div>` +
      tile(932, 118, "logos/integrations/gmail.png", -5) +
      tile(1036, 200, "logos/integrations/outlook.png", 6) +
      `<div class="caption" style="${at(916, 368, 260)}">Your mailbox</div>` +
      meerkat("welcome", 640, 448),
  },
  "connect-ai": {
    glow: [74, 20],
    draw:
      card(80, 66, 620, label("Your AI") + row(logo("logos/agents/claude.svg") + "<b>Claude</b>", done("connected")) + row(logo("logos/agents/openai.svg") + "<b>ChatGPT</b>", done("connected")) + row(logo("logos/agents/cursor.svg") + "<b>Cursor</b>", done("connected"))) +
      meerkat("connect-ai", 1000, 448),
  },
  "find-leads": {
    glow: [20, 88],
    draw:
      meerkat("find-leads", 226, 448) +
      card(440, 52, 760, label("20 people found") + row(two("Lucía M.", "Head of Growth, Quondero"), fit(94)) + row(two("Pau R.", "Growth Lead, Vencuota"), fit(88)) + row(two("Ana L.", "VP Growth, Fandrulo"), fit(81))),
  },
  "find-emails": {
    glow: [84, 34],
    draw:
      `<div class="fade">${meerkat("find-emails", 1036, 700, 716)}</div>` +
      card(80, 74, 730, label("Work emails") + row(two("Lucía M.", "Quondero"), done("verified")) + row(two("Pau R.", "Vencuota"), done("verified")) + row(two("Irene P.", "Tasunquia"), quiet("no email, no charge"))),
  },
  "connect-mailbox": {
    glow: [30, 70],
    draw:
      meerkat("connect-mailbox", 288, 448) +
      card(512, 88, 688, label("Mailboxes") + row(logo("logos/integrations/gmail.png", 44) + two("you@yourcompany.com", "Gmail"), done("connected")) + row(logo("logos/integrations/outlook.png", 44) + two("Outlook", "Microsoft 365"), `<span class="outline">Connect</span>`)),
  },
  // One card per email, climbing towards the meerkat with the plane.
  "start-sequence": {
    glow: [62, 98],
    draw:
      dashes("M192 200 V164 H350 M474 138 V102 H632") +
      (
        [
          [64, 196, 1, "sent first", [150, 176, 120]],
          [346, 134, 2, "3 days later", [168, 140, 96]],
          [628, 72, 3, "7 days later", [156, 112]],
        ] as const
      )
        .map(([x, y, n, when, bars]) => card(x, y, 256, `<div class="email"><b>Email ${n}</b><span>${when}</span></div>${bars.map((w) => `<i class="bar" style="width:${w}px"></i>`).join("")}`))
        .join("") +
      meerkat("start-sequence", 1078, 440) +
      flying(928, 92, 1.1, -14),
  },
  "approval-waiting": {
    glow: [50, 14],
    draw:
      // Nothing of the body shows under the card.
      `<div class="behind">${meerkat("approval-waiting", 640, 470, 470, "body")}</div>` +
      card(
        190,
        250,
        900,
        `<div class="person"><img class="face" src="${asset("landing/demo-lucia.webp")}">${two("Lucía M.", "Head of Growth, Quondero")}<span class="quiet">Email 1 of 3</span></div>` +
          row(two("Waiting for you", "Nothing sent yet"), `<span class="approve">Approve</span>`),
        "padding:20px 32px 14px;",
      ) +
      meerkat("approval-waiting", 640, 470, 470, "paws"),
  },
  // Three small cards on their way out, not one list.
  "first-emails-approved": {
    glow: [24, 66],
    draw:
      meerkat("first-emails-approved", 262, 448) +
      (
        [
          [520, 56, "Lucía M.", "Quondero", done("sent")],
          [590, 188, "Pau R.", "Vencuota", done("sent")],
          [660, 320, "Ana L.", "Fandrulo", quiet("goes out next")],
        ] as const
      )
        .map(([x, y, name, company, state]) => card(x, y, 540, `<div class="slip">${two(name, company)}${state}</div>`, "padding:20px 28px;"))
        .join(""),
  },
  "mailbox-disconnected": {
    glow: [80, 12],
    draw:
      card(80, 80, 640, label("Mailboxes") + row(logo("logos/integrations/gmail.png", 44) + two("you@yourcompany.com", "Nothing sends from it")) + `<div class="foot">${broken("needs reconnecting")}<span class="outline">Reconnect</span></div>`) +
      meerkat("mailbox-disconnected", 1050, 448),
  },
  // No number: the email's own text says how many are left.
  "credits-low": {
    glow: [16, 60],
    draw:
      meerkat("credits-low", 236, 448) +
      card(500, 84, 700, label("Credits") + `<div class="big">Running low</div><div class="meter"><i></i></div>` + row("Finding leads and emails", quiet("uses credits")) + row("Sending", quiet("uses none"))),
  },
  "payment-failed": {
    glow: [70, 100],
    draw:
      `<div class="fade">${meerkat("payment-failed", 1026, 700, 716)}</div>` +
      card(80, 96, 680, label("Plan") + `<div class="plan"><span class="big">Pro</span>${broken("past due")}</div>` + row(two("Payment failed", "Update your card to keep Pro"), cta("Update card"))),
  },
};

// The header's glow and cubes (apps/web components/ui/glow.tsx and home.module.css), at this size.
const S = 72;
const W = Math.round(S * Math.sqrt(3));
const CUBES = [[0, 0], [W, 0], [W / 2, S * 1.5], [0, S * 3], [W, S * 3]]
  .map(([x, y]) => {
    const [l, r, t, b, h] = [x! - W / 2, x! + W / 2, y! - S, y! + S, S / 2];
    return (
      `<g stroke="#fff" stroke-opacity=".5" stroke-width="1.5" fill="#fff"><path d="M${x} ${t}L${r} ${y! - h}L${x} ${y}L${l} ${y! - h}Z" fill-opacity=".28"/>` +
      `<path d="M${l} ${y! - h}L${x} ${y}V${b}L${l} ${y! + h}Z" fill-opacity=".11"/><path d="M${r} ${y! - h}L${x} ${y}V${b}L${r} ${y! + h}Z" fill-opacity="0"/></g>`
    );
  })
  .join("");

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Fustat:wght@400;500;600&family=Inter:wght@400;500;600&display=block');
*{box-sizing:border-box;margin:0}
body{width:1280px;height:480px;overflow:hidden;background:#fff;font-family:Fustat,Inter,sans-serif;color:${ink}}
i{font-style:normal;display:block}
.stage{position:relative;width:1280px;height:480px;overflow:hidden}
.ground{position:absolute;inset:0;mask-image:linear-gradient(to bottom,#000,rgb(0 0 0/.93) 10%,rgb(0 0 0/.8) 22%,rgb(0 0 0/.62) 36%,rgb(0 0 0/.43) 50%,rgb(0 0 0/.25) 64%,rgb(0 0 0/.1) 80%,rgb(0 0 0/.03) 90%,transparent 98%)}
.ground svg{position:absolute;inset:0;width:100%;height:100%}
.card{position:absolute;background:#fff;border:1.5px solid ${line};padding:26px 32px 12px;box-shadow:0 18px 50px -18px rgb(0 0 0/.2)}
.t{position:absolute;width:14px;height:14px;border:0 solid #0a0a0aa6}
.tl{left:-2px;top:-2px;border-width:2.5px 0 0 2.5px}.tr{right:-2px;top:-2px;border-width:2.5px 2.5px 0 0}
.bl{left:-2px;bottom:-2px;border-width:0 0 2.5px 2.5px}.br{right:-2px;bottom:-2px;border-width:0 2.5px 2.5px 0}
.label{display:flex;align-items:center;gap:14px;padding-bottom:18px;font-family:'DM Mono',monospace;font-size:23px;line-height:1;letter-spacing:.06em;text-transform:uppercase;color:${muted}}
.ring{width:19px;height:19px;border:6px solid #000;border-radius:50%;background:#fff}
.row{display:flex;align-items:center;justify-content:space-between;gap:20px;min-height:84px;border-top:1.5px solid ${line};font-size:29px;letter-spacing:-.02em}
.left{display:flex;align-items:center;gap:18px}
b{font-weight:500}
.two{display:flex;flex-direction:column;gap:7px;font-size:29px;line-height:1;letter-spacing:-.02em}
.two span{font-size:23px;letter-spacing:-.01em;color:${muted}}
.done,.quiet{display:flex;align-items:center;gap:11px;font-size:26px;letter-spacing:-.01em;white-space:nowrap}
.quiet{color:${muted}}
.check{width:32px;height:32px}
.broken{display:flex;align-items:center;gap:13px;font-size:27px;letter-spacing:-.01em;white-space:nowrap}
.broken i{width:15px;height:15px;background:${red}}
.fit{width:60px;height:60px}.fit text{font-family:'DM Mono',monospace;font-size:20px;fill:${ink}}
.outline{border:1.5px solid #d9d5cc;border-radius:14px;padding:13px 22px;font-size:25px;line-height:1;background:#fff}
.approve{border-radius:99px;border:2px solid #d39c00;background:${accentSoft};padding:16px 34px;font-size:27px;line-height:1}
.cta{display:flex;align-items:center;gap:16px;background:#f5f4f3;padding:7px 24px 7px 7px;font-size:26px}
.cta i{display:grid;place-items:center;width:52px;height:52px;background:${accent}}.cta svg{width:30px}
.tile{display:grid;place-items:center;padding:0}
.caption{position:absolute;text-align:center;font-family:'DM Mono',monospace;font-size:24px;letter-spacing:.06em;text-transform:uppercase;color:${accentInk}}
.email{display:flex;flex-direction:column;gap:10px;font-size:30px;line-height:1;letter-spacing:-.02em;padding-bottom:20px}
.email span{font-size:24px;letter-spacing:-.01em;color:${muted}}
.bar{height:9px;background:#ece9e2;margin-bottom:13px}
.person{display:flex;align-items:center;gap:18px;padding-bottom:18px}.person .quiet{margin-left:auto}
.face{width:62px;height:62px;border-radius:50%;background:${accentSoft}}
.slip{display:flex;align-items:center;justify-content:space-between}
.foot{display:flex;align-items:center;justify-content:space-between;border-top:1.5px solid ${line};padding:18px 0 10px}
.big{font-size:50px;line-height:1;font-weight:500;letter-spacing:-.04em}
.plan{display:flex;align-items:center;justify-content:space-between;padding-bottom:24px}
.meter{height:14px;background:#f1efe9;margin:22px 0 22px}.meter i{height:100%;width:9%;background:${accent}}
.credits .row{min-height:64px}
.meerkat{position:absolute}.meerkat svg{height:100%;width:auto;display:block}
.fade{position:absolute;inset:0;mask-image:linear-gradient(to bottom,#000 76%,transparent 99%)}
.behind{position:absolute;left:0;top:0;width:100%;height:300px;overflow:hidden}
.dashes{position:absolute;inset:0}
`;

function page(name: BannerName): string {
  const { glow, draw } = SCENES[name];
  const [a, b] = glow;
  const ground =
    `radial-gradient(46% 120% at ${a}% 0%,#efa400e0,transparent),radial-gradient(38% 120% at ${b}% 0%,#fadf94cc,transparent),radial-gradient(34% 110% at 100% 0%,#f4b40080,transparent),#fbe7ad`;
  return (
    `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="stage ${name === "credits-low" ? "credits" : ""}">` +
    `<div class="ground" style="background:${ground}"><svg><defs><pattern id="cubes" width="${W}" height="${S * 3}" patternUnits="userSpaceOnUse">${CUBES}</pattern></defs><rect width="100%" height="100%" fill="url(#cubes)"/></svg></div>` +
    `${draw}</div></body></html>`
  );
}

/** Chrome picks the format from the file's extension. JPEG, because a PNG of the glow's gradient is four times as heavy. */
function shoot(html: string, out: string) {
  const file = join(mkdtempSync(join(tmpdir(), "meerko-banner-")), "page.html");
  writeFileSync(file, html);
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--force-device-scale-factor=1", "--virtual-time-budget=6000", "--window-size=1280,480", `--screenshot=${out}`, `file://${file}`], { stdio: "ignore" });
}

const heroes = join(PUBLIC, "email", "heroes");
mkdirSync(heroes, { recursive: true });
const wanted = process.argv.slice(2);
for (const name of Object.keys(SCENES) as BannerName[]) {
  if (wanted.length && !wanted.includes(name)) continue;
  const out = join(heroes, `${name}-light.jpg`);
  shoot(page(name), out);
  console.log(`email/heroes/${name}-light.jpg  ${Math.round(statSync(out).size / 1024)} KB`);
}
