import Image from "next/image";
import css from "./figures.module.css";
import { InView } from "./in-view";

// The figures of the three outcome cards, as small looping scenes: people are checked and the ones who fit get a face and a
// place on the shelf, emails wait for a yes or go by themselves until someone answers, and money piles up next to the same one
// person. One isometric style on a 545×491 sheet, drawn here; the faces in public/landing are generated, of nobody real.
// What moves is a layer of its own (`Sprite`), so its CSS only touches transform and opacity. The drawn positions are
// the still picture people see with reduced motion; figures.module.css has the timelines.

type Vars = Record<`--${string}`, string | number>;
const vars = (v: Vars) => v as React.CSSProperties;
/** Sheet units as a CSS length. */
const u = (n: number) => `calc(var(--u) * ${+n.toFixed(2)})`;
const shift = (x: number, y: number): Vars => ({ "--x": u(x), "--y": u(y) });
const seconds = (n: number) => `${+n.toFixed(2)}s`;

const dots = "bg-[radial-gradient(#d4d4d4_1.2px,transparent_1.3px)] bg-[length:10px_10px] [mask-image:radial-gradient(closest-side,#000_35%,transparent)]";
const wide = "@max-[420px]:hidden";
const narrow = "hidden @max-[420px]:inline";

function Figure({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <InView className="@container absolute inset-0 overflow-hidden">
      <span aria-hidden className={`absolute inset-[4%] ${dots}`} />
      <div role="img" aria-label={label} className={css.sheet}>
        {children}
      </div>
    </InView>
  );
}

/** What stands still, drawn over the whole sheet. */
function Scene({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 545 491" className="absolute inset-0 size-full overflow-visible">
      {children}
    </svg>
  );
}

/** A small drawing of its own at (x, y) on the sheet. `box` is its area around that point, which is also its pivot. */
function Sprite({ x, y, box: [left, top, w, h], className, style, children }: { x: number; y: number; box: [number, number, number, number]; className?: string; style?: Vars; children: React.ReactNode }) {
  return (
    <svg
      viewBox={`${left} ${top} ${w} ${h}`}
      className={`absolute overflow-visible ${className ?? ""}`}
      style={{ left: u(x + left), top: u(y + top), width: u(w), height: u(h), transformOrigin: `${u(-left)} ${u(-top)}`, ...style }}
    >
      {children}
    </svg>
  );
}

// ---- isometric pieces: x runs down to the right, y down to the left, z up

const COS = Math.cos(Math.PI / 6);
const at = (x: number, y: number, z = 0) => [(x - y) * COS, (x + y) / 2 - z] as const;
const points = (...p: (readonly [number, number])[]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

const ink = { top: "#2b2c30", left: "#1c1d20", right: "#232428", edge: "#d6d6d6" };
const gold = { top: "var(--accent)", left: "color-mix(in oklab, var(--accent) 74%, black)", right: "color-mix(in oklab, var(--accent) 86%, black)", edge: "#1c1d20" };
const paper = { top: "#fff", left: "#e4e4e4", right: "#f1f1f1", edge: "#1c1d20" };
const knob = { top: "#fff", left: "#d9d9d9", right: "#e8e8e8", edge: "#1c1d20" };

interface Place {
  x?: number;
  y?: number;
  z?: number;
  w: number;
  d: number;
}

const flat = ({ x = 0, y = 0, z = 0, w, d }: Place) => points(at(x, y, z), at(x + w, y, z), at(x + w, y + d, z), at(x, y + d, z));

/** A block with its near faces; children are drawn flat on its top, from its far corner. */
function Block({ x = 0, y = 0, z = 0, w, d, h, tone = ink, children }: Place & { h: number; tone?: typeof ink; children?: React.ReactNode }) {
  const top = z + h;
  const [ox, oy] = at(x, y, top);
  return (
    <g strokeWidth={1.4} strokeLinejoin="round" stroke={tone.edge}>
      <polygon points={points(at(x, y + d, top), at(x + w, y + d, top), at(x + w, y + d, z), at(x, y + d, z))} fill={tone.left} />
      <polygon points={points(at(x + w, y, top), at(x + w, y + d, top), at(x + w, y + d, z), at(x + w, y, z))} fill={tone.right} />
      <polygon points={flat({ x, y, z: top, w, d })} fill={tone.top} />
      <g transform={`matrix(${COS} 0.5 ${-COS} 0.5 ${ox} ${oy})`}>{children}</g>
    </g>
  );
}

const Dashes = ({ d, accent }: { d: string; accent?: boolean }) => <path d={d} fill="none" stroke={accent ? "var(--accent-line)" : "#8a8a8a"} strokeWidth={1.6} strokeDasharray="6 6" />;
const Tick = ({ x = 0, y = 0 }: { x?: number; y?: number }) => (
  <g transform={`translate(${x} ${y})`} stroke="#1c1d20" strokeLinecap="round" strokeLinejoin="round">
    <circle r={16} fill="var(--accent)" strokeWidth={1.6} />
    <path d="M-6.5 0.5l4.5 4.5 8.5-9" fill="none" strokeWidth={3.2} />
  </g>
);

// ---- people

type Name = "amara" | "tomas" | "mei" | "ravi" | "ingrid" | "diego" | "leila" | "kofi" | "nora";

/** A round picture standing on the ground, facing you: `r` is its radius and (x, y) its centre. */
function Standing({ x, y, r = 46, className, style, children }: { x: number; y: number; r?: number; className?: string; style?: Vars; children: React.ReactNode }) {
  return (
    <div className={`absolute ${className ?? ""}`} style={{ left: u(x - r), top: u(y - r), width: u(2 * r), height: u(2 * r), ...style }}>
      <svg viewBox="-46 -46 92 92" className="absolute inset-0 size-full overflow-visible">
        <path d="M-27 55v6a27 14 0 0 0 54 0v-6" fill={ink.left} stroke={ink.edge} strokeWidth={1.4} />
        <ellipse cy={55} rx={27} ry={14} fill={ink.top} stroke={ink.edge} strokeWidth={1.4} />
      </svg>
      <span className={`${css.disc} bg-[#ececec]`} />
      {children}
    </div>
  );
}

const Face = ({ who, className = "", style }: { who: Name; className?: string; style?: Vars }) => (
  <Image src={`/landing/face-${who}.webp`} alt="" width={208} height={208} unoptimized loading="lazy" className={`${css.disc} object-cover ${className}`} style={style} />
);

function Person({ who, lit, ...place }: { who: Name; x: number; y: number; r?: number; lit?: boolean; className?: string }) {
  return (
    <Standing {...place}>
      <span className={`${css.disc} ${css.lit} bg-(--accent)`} style={lit ? { opacity: 1 } : undefined} />
      <Face who={who} />
      <span className={`${css.disc} ${css.rim}`} />
    </Standing>
  );
}

// ---- 1/3

// Everybody comes in as a grey silhouette, one every 2.5 s, and only the ones who fit, every other one, get a face.
// Each of the four good places in the 20 s loop has two faces that take turns, so eight people come by.
// In the still picture: three on the shelf, one being checked, one waiting and one on the way out.
const good: { who: [Name, Name]; still: Vars }[] = [
  { who: ["ravi", "mei"], still: { ...shift(235, -92), "--fit": 1 } },
  { who: ["ingrid", "nora"], still: { ...shift(135, -150), "--fit": 1 } },
  { who: ["tomas", "diego"], still: { ...shift(35, -208), "--fit": 1 } },
  { who: ["amara", "leila"], still: { "--checked": 1, "--half": "150deg" } },
];
const poor: Vars[] = [{ ...shift(125, 72.2), "--gone": 1 }, shift(-125, -72.2), { "--hide": 0 }, { "--hide": 0 }];

/** A plain head and shoulders. The outlines differ a little and say nothing about who it is. */
const outlines = [
  { head: [15, 18], shoulders: 32 },
  { head: [16, 17.5], shoulders: 34 },
  { head: [14.5, 18.5], shoulders: 30 },
  { head: [15.5, 17], shoulders: 31 },
] as const;

function Silhouette({ outline }: { outline: number }) {
  const { head, shoulders: s } = outlines[outline % outlines.length]!;
  return (
    <svg viewBox="-46 -46 92 92" className={`${css.disc} ${css.grey} overflow-hidden`} fill="#9b9b9b">
      <ellipse cy={-9} rx={head[0]} ry={head[1]} />
      <path d={`M${-s} 48C${-s} 24 -17 16 0 16S${s} 24 ${s} 48Z`} />
    </svg>
  );
}

/** The ring that fills up around someone as they are checked: each half is a half circle turning into view. */
function FitRing() {
  return (
    <span className={css.ring}>
      <span className={css.track} />
      <span className={`${css.half} left-1/2`}>
        <span className={`${css.arc} ${css.first}`} />
      </span>
      <span className={`${css.half} left-0`}>
        <span className={`${css.arc} ${css.second}`} />
      </span>
      <span className={css.edge} />
    </span>
  );
}

/** Silhouettes come in on a belt and each is checked. The ones who fit turn into a person and go up to the shelf. */
export function ScoresFigure() {
  const shelf = "translate(234.7 115.1)";
  return (
    <Figure label="Example: grey silhouettes come in one by one and each is checked. When the yellow ring fills up all the way, the silhouette turns into a person, who takes a place on the shelf. The others stay grey silhouettes and leave.">
      <Scene>
        <g transform={shelf}>
          <Block w={346} d={80} h={16} />
          {[0, 1, 2].map((i) => (
            <polygon key={i} points={flat({ x: 27.7 + i * 115.5, y: 10, z: 16, w: 60, d: 60 })} fill="none" stroke="var(--accent-line)" strokeWidth={1.4} strokeDasharray="4 4" />
          ))}
        </g>
        <g transform="translate(247 349.5)">
          <Block x={-420} w={1120} d={74} h={12} />
        </g>
      </Scene>
      <Sprite x={247} y={337.5} box={[-420, -240, 1000, 600]} className={css.tread}>
        {Array.from({ length: 34 }, (_, i) => {
          const x = -420 + i * 36.08;
          const [[x1, y1], [x2, y2]] = [at(x, 6), at(x, 68)];
          return <path key={i} d={`M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`} stroke="#55575c" strokeWidth={1.6} />;
        })}
      </Sprite>
      <Scene>
        <g transform="translate(247 349.5)">
          <polygon points={flat({ x: -37, z: 12, w: 74, d: 74 })} fill="var(--accent)" fillOpacity={0.9} stroke="#1c1d20" strokeWidth={1.4} />
        </g>
      </Scene>
      {poor.map((still, i) => (
        <Standing key={i} x={215} y={300} className={`${css.lead} ${css.poor}`} style={{ "--at": seconds(-12.5 - i * 5), ...still }}>
          <Silhouette outline={i + 2} />
          <span className={`${css.disc} ${css.rim}`} />
          <FitRing />
        </Standing>
      ))}
      {good.map(({ who, still }, i) => {
        const start = -10 - i * 5;
        return (
          <Standing key={i} x={215} y={300} className={`${css.lead} ${css.good}`} style={{ "--at": seconds(start), ...still }}>
            <span className={css.burst} />
            <Silhouette outline={i} />
            <span className={`${css.disc} ${css.lit} bg-(--accent)`} />
            <span className={`${css.disc} ${css.appears}`}>
              <Face who={who[0]} className={css.turn} style={{ "--at": seconds(start) }} />
              <Face who={who[1]} className={`${css.turn} ${css.next}`} style={{ "--at": seconds(start - 20) }} />
            </span>
            <span className={`${css.disc} ${css.rim}`} />
            <FitRing />
            <Sprite x={82} y={12} box={[-18, -18, 36, 36]} className={css.fits}>
              <Tick />
            </Sprite>
          </Standing>
        );
      })}
    </Figure>
  );
}

// ---- 2/3

const answerers = [
  { who: "mei", x: 412, y: 354 },
  { who: "kofi", x: 322, y: 409 },
  { who: "leila", x: 490, y: 282 },
] as const;
/** Where an email waits: its centre, at the gate. */
const stop = { x: 118, y: 262 };

function Email({ to, at: start, manual, followUp, still }: { to: number; at: number; manual?: boolean; followUp?: boolean; still?: Vars }) {
  const { x, y } = answerers[to]!;
  const time = { "--at": seconds(start) };
  return (
    <>
      <Sprite {...stop} box={[-52, -35, 104, 70]} className={`${css.email} ${manual ? css.asks : css.goes}`} style={{ ...time, "--to-x": u(x - stop.x), "--to-y": u(y - stop.y), ...(still ?? { "--hide": 0 }) }}>
        <path d="M-50 -27v60h100l5 -5v-60" fill="#1c1d20" />
        <rect x={-50} y={-33} width={100} height={62} rx={3} fill={followUp ? "#fff3cf" : "#fff"} stroke="#1c1d20" strokeWidth={1.6} />
        <path d="M-49 -32L0 1 49 -32" fill="none" stroke="#1c1d20" strokeWidth={1.6} strokeLinejoin="round" />
        <text y={22} textAnchor="middle" fontSize={21} fill="#1c1d20">
          {followUp ? "Follow-up" : "Email"}
        </text>
        {manual && (
          <g className={css.yes}>
            <Tick x={44} y={-32} />
          </g>
        )}
      </Sprite>
      <span className={`${css.ping} ${manual ? css.asked : ""}`} style={{ ...time, left: u(x - 46), top: u(y - 46), width: u(92), height: u(92) }} />
    </>
  );
}

/** An answer on its way back, small, from one of the people. */
function Answer({ from, at: start }: { from: number; at: number }) {
  const { x, y } = answerers[from]!;
  return (
    <Sprite x={x - 30} y={y - 62} box={[-32, -24, 64, 48]} className={css.answer} style={{ "--at": seconds(start), "--to-x": u(172 - x), "--to-y": u(486 - y) }}>
      <path d="M-28 -22h56v34h-34l-12 10v-10h-10z" fill="#fff" stroke="#1c1d20" strokeWidth={1.6} strokeLinejoin="round" />
      <path d="M-18 -11h36M-18 0h22" stroke="#85878c" strokeWidth={3} strokeLinecap="round" />
    </Sprite>
  );
}

/** Emails wait at a gate for a yes. On autopilot the gate stays open and they flow, until someone wants to talk. */
export function AutopilotFigure() {
  return (
    <Figure label="Example: with the switch on “I approve each one”, an email waits at a gate until it gets a tick. On “Autopilot”, emails and follow-ups go out by themselves. People answer, and one answer stands out: “Thursday works”, marked as interested.">
      <Scene>
        <Dashes d="M207 150V268" />
        <g transform="translate(118 300)">
          <g transform={`translate(${28 * COS} -14)`}>
            <Block x={-330} z={-10} w={446} d={56} h={10} />
          </g>
          <Dashes d="M-250 -144.3L95 54.9" />
        </g>
        <g transform="translate(207 318)">
          <Block x={-8} y={-8} w={16} d={16} h={44} />
        </g>
        <rect x={22} y={377} width={240} height={90} rx={12} fill="var(--accent)" fillOpacity={0.14} stroke="var(--accent-line)" strokeWidth={1.4} strokeDasharray="5 5" />
      </Scene>
      <div className={css.switch}>
        <Scene>
          <g transform="translate(287.85 77.1) scale(0.96)">
            <Block w={48} d={112} h={12} />
          </g>
        </Scene>
        <Sprite x={287.85} y={77.1} box={[-95, -30, 95, 100]} className={css.knob}>
          <g transform="scale(0.96)">
            <Block x={6} y={62} z={12} w={36} d={44} h={12} tone={knob} />
          </g>
        </Sprite>
      </div>
      <Sprite x={36} y={128} box={[0, -80, 190, 90]} className={css.manual}>
        <text fontSize={17.3} className={wide}>
          I approve each one
        </text>
        <text x={182} y={-38} fontSize={26.8} textAnchor="end" className={narrow}>
          I approve
          <tspan x={182} dy={30.6}>
            each one
          </tspan>
        </text>
      </Sprite>
      <Sprite x={343.5} y={99} box={[0, -45, 160, 55]} className={css.auto}>
        <text fontSize={17.3} className={wide}>
          Autopilot
        </text>
        <text x={31.5} y={-16.5} fontSize={26.8} className={narrow}>
          Autopilot
        </text>
      </Sprite>
      {answerers.map((person, i) => (
        <Person key={person.who} {...person} className={i ? undefined : css.talks} />
      ))}
      <Sprite x={207} y={280} box={[-64, -8, 72, 48]} className={css.gate}>
        <path d="M0 0L-55 31.8" stroke="#1c1d20" strokeWidth={13} strokeLinecap="round" />
        <path d="M0 0L-55 31.8" stroke="var(--accent)" strokeWidth={9.5} strokeLinecap="round" />
        <path d="M0 0L-55 31.8" stroke="#1c1d20" strokeWidth={9.5} strokeDasharray="10 12" strokeDashoffset={-9} />
        <circle r={6} fill="#fff" stroke="#1c1d20" strokeWidth={1.6} />
      </Sprite>
      <Email to={0} at={0} manual still={{}} />
      <Email to={1} at={2.4} manual />
      {Array.from({ length: 9 }, (_, i) => (
        <Email key={i} to={(i + 2) % 3} at={5.6 + i * 0.85} followUp={i % 2 === 1} />
      ))}
      <Answer from={1} at={8} />
      <Answer from={2} at={9.4} />
      <Sprite x={142} y={422} box={[-122, -47, 244, 100]} className={css.wins} style={{ "--from-x": u(382 - 142), "--from-y": u(290 - 422) }}>
        <rect x={-120} y={-38} width={240} height={90} rx={12} fill="#1c1d20" />
        <rect x={-120} y={-45} width={240} height={90} rx={12} fill="var(--accent)" stroke="#1c1d20" strokeWidth={1.8} />
        <text y={-12} textAnchor="middle" fontSize={29} fill="#1c1d20">
          Thursday works
        </text>
        <rect x={-62} y={1} width={124} height={34} rx={17} fill="#1c1d20" />
        <text y={25} textAnchor="middle" fontSize={21.5} fill="#fff">
          Interested
        </text>
      </Sprite>
    </Figure>
  );
}

// ---- 3/3

/** The four weeks' places run up to the right, 92 across and 53 up. */
const place = (week: number) => ({ x: 84 + week * 92, y: 372 - week * 53 });
const COIN = 15;
const NOTE = 18;

const Dollar = ({ size }: { size: number }) => (
  <text transform={`matrix(${COS} 0.5 ${-COS} 0.5 0 0)`} y={size * 0.35} fontSize={size} fontWeight={600} textAnchor="middle" fill="#1c1d20">
    $
  </text>
);

function Coin() {
  return (
    <g stroke="#1c1d20" strokeWidth={1.4}>
      <path d={`M-35 ${-COIN}V0a35 20.2 0 0 0 70 0v${-COIN}`} fill={gold.left} />
      <path d="M-21 3v13M-8 6.5v13M8 6.5v13M21 3v13" strokeOpacity={0.45} />
      <g transform={`translate(0 ${-COIN})`}>
        <ellipse rx={35} ry={20.2} fill={gold.top} />
        <ellipse rx={27} ry={15.6} fill="none" strokeOpacity={0.55} />
        <Dollar size={27} />
      </g>
    </g>
  );
}

function Notes() {
  return (
    <>
      <Block x={-25} y={-38} w={50} d={76} h={NOTE} tone={paper}>
        <path d="M0 30h50v16H0z" fill="var(--accent)" stroke="#1c1d20" strokeWidth={1.2} />
        <rect x={5} y={5} width={40} height={66} fill="none" stroke="#85878c" strokeWidth={1.2} />
      </Block>
      <path d={points(at(-25, 38, NOTE / 2), at(25, 38, NOTE / 2), at(25, -38, NOTE / 2)).replace(/^/, "M").replaceAll(" ", "L")} fill="none" stroke="#a9a9a9" strokeWidth={1.2} />
      <g transform={`translate(0 ${-NOTE})`}>
        <ellipse rx={17} ry={9.8} fill="#fff" stroke="#1c1d20" strokeWidth={1.2} />
        <Dollar size={18} />
      </g>
    </>
  );
}

// What each week adds, and when its first piece drops, in seconds after the board is in place.
const weeks = [
  { pieces: 2, from: 0 },
  { pieces: 3, from: 0.4, notes: true },
  { pieces: 7, from: 1.9 },
  { pieces: 9, from: 4.4, notes: true },
];

/** Four weeks of money. Two of them take turns: one fills up while the other is out of sight. */
function Board({ start }: { start: number }) {
  return (
    <div className={`absolute inset-0 ${css.board}`} style={vars({ "--at": seconds(start), ...(start < -5 && { "--hide": 0 }) })}>
      <Scene>
        <g transform="translate(45.9 364)">
          <Block y={-370} w={88} d={422} h={14} />
          {weeks.map((_, week) => (
            <polygon key={week} points={flat({ x: 9, y: -35 - week * 106.2, z: 14, w: 70, d: 70 })} fill="none" stroke="#85878c" strokeWidth={1.4} strokeDasharray="4 4" />
          ))}
        </g>
      </Scene>
      {weeks
        .map(({ pieces, from, notes }, week) =>
          Array.from({ length: pieces }, (_, level) => {
            const { x, y } = place(week);
            return (
              <Sprite
                key={`${week}-${level}`}
                x={x}
                y={y}
                box={notes ? [-56, -50, 112, 84] : [-37, -37, 74, 60]}
                className={week ? css.drop : undefined}
                style={{ "--at": seconds(start + 1.3 + from + level * 0.3) }}
              >
                <g transform={`translate(0 ${-level * (notes ? NOTE : COIN)})`}>{notes ? <Notes /> : <Coin />}</g>
              </Sprite>
            );
          }),
        )
        // The nearest week last, in front.
        .reverse()}
    </div>
  );
}

/** Money piles up week after week, next to a team that stays one person. */
export function GrowthFigure() {
  return (
    <Figure label="Example: coins and banknotes pile up higher week after week, while the team next to them stays the same one person.">
      <Board start={-1.3} />
      <Board start={-11.8} />
      <Person who="nora" x={446} y={352} r={58} lit className={css.same} />
      <Scene>
        <g fontSize={17.3} className={wide}>
          <text x={36} y={64}>
            Revenue, week by week
          </text>
          <text x={532} y={468} textAnchor="end">
            Your team, the same size
          </text>
        </g>
        <g fontSize={26.8} className={narrow}>
          <text x={19.5} y={51.5}>
            Revenue,
            <tspan x={19.5} dy={32.6}>
              week by week
            </tspan>
          </text>
          <text x={446} y={470} textAnchor="middle">
            Your team
          </text>
        </g>
      </Scene>
    </Figure>
  );
}
