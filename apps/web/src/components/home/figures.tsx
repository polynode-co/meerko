import css from "./figures.module.css";
import { InView } from "./in-view";

// The figures of the three outcome cards: leads with their fit score, emails that wait for a yes or go out by
// themselves until someone answers, and more conversations with the same one person. Drawn here in one isometric
// style, on a 545×491 sheet. In a narrow box (`@max-[420px]`) the labels are larger and make room for each other.

const dots = "bg-[radial-gradient(#d4d4d4_1.2px,transparent_1.3px)] bg-[length:10px_10px] [mask-image:radial-gradient(closest-side,#000_35%,transparent)]";
const wide = "@max-[420px]:hidden";
const narrow = "hidden @max-[420px]:inline";

function Figure({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <InView className="@container absolute inset-0 overflow-hidden">
      <span aria-hidden className={`absolute inset-[4%] ${dots}`} />
      <svg role="img" aria-label={label} viewBox="0 0 545 491" className="absolute top-1/2 left-1/2 aspect-[545/491] w-full -translate-x-1/2 -translate-y-1/2">
        {children}
      </svg>
    </InView>
  );
}

// ---- isometric pieces: x runs down to the right, y down to the left, z up

const COS = Math.cos(Math.PI / 6);
const at = (x: number, y: number, z = 0) => [(x - y) * COS, (x + y) / 2 - z] as const;
const points = (...p: (readonly [number, number])[]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

const ink = { top: "#2b2c30", left: "#1c1d20", right: "#232428", edge: "#d6d6d6" };
const gold = { top: "var(--accent)", left: "color-mix(in oklab, var(--accent) 74%, black)", right: "color-mix(in oklab, var(--accent) 86%, black)", edge: "#1c1d20" };
const grey = { top: "#f1f1f1", left: "#dfdfdf", right: "#e8e8e8", edge: "#bdbdbd" };
const paper = { ...grey, top: "#fff" };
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

/** Words lying on a block's top. */
function Flat({ size, fill = "#1c1d20", ...text }: { x: number; y: number; size: number; fill?: string; textAnchor?: "middle"; className?: string; children: React.ReactNode }) {
  return <text fontSize={size} fill={fill} stroke="none" {...text} />;
}

const Dashes = ({ d }: { d: string }) => <path d={d} fill="none" stroke="#8a8a8a" strokeWidth={1.6} strokeDasharray="6 6" />;
const written = (lines: number[]) => lines.map((w, i) => <path key={i} d={`M14 ${56 + i * 15}h${w}`} stroke="#85878c" strokeWidth={3} strokeLinecap="round" />);
const late = (i: number) => ({ "--late": i }) as React.CSSProperties;

// ---- 1/3

const leads = [
  { score: 94, name: 92, role: 66 },
  { score: 88, name: 74, role: 88 },
  { score: 81, name: 100, role: 58 },
];

function LeadCard({ name, role, tone = ink, ...place }: { y: number; z: number; name: number; role: number; tone?: typeof ink }) {
  const mark = tone === ink ? "#d6d6d6" : "#bdbdbd";
  return (
    <Block x={12} w={248} d={50} h={9} tone={tone} {...place}>
      <circle cx={27} cy={25} r={12} fill="none" stroke={mark} />
      <circle cx={27} cy={21.5} r={4} fill={mark} stroke="none" />
      <path d="M20 32a7 6 0 0 1 14 0Z" fill={mark} stroke="none" />
      <path d={`M54 19h${name}`} stroke={tone === ink ? "#ececec" : "#c4c4c4"} strokeWidth={4} strokeLinecap="round" />
      <path d={`M54 32h${role}`} stroke={tone === ink ? "#85878c" : "#d6d6d6"} strokeWidth={3} strokeLinecap="round" />
    </Block>
  );
}

function Score({ value, tone = gold, ...place }: { value: number; y: number; z: number; tone?: typeof ink }) {
  return (
    <Block x={190} w={62} d={42} h={8} tone={tone} {...place}>
      {[
        { y: 30.5, size: 27, className: wide },
        { y: 32, size: 31.6, className: narrow },
      ].map((text) => (
        <Flat key={text.size} x={31} textAnchor="middle" fill={tone === gold ? undefined : "#6e6e6e"} {...text}>
          {value}
        </Flat>
      ))}
    </Block>
  );
}

/** Three leads on the shelf, each with a high score, and one that scored low, left outside the line. */
export function ScoresFigure() {
  return (
    <Figure label="Example: three leads with fit scores of 94, 88 and 81. A fourth lead, with a score of 36, stays outside the list.">
      <g transform="translate(287.85 104) scale(0.998)">
        <Block w={272} d={186} h={18} />
        {leads.map(({ score, ...lead }, i) => (
          <g key={score}>
            <LeadCard y={12 + i * 56} z={26} {...lead} />
            <polygon points={flat({ x: 195, y: 19 + i * 56, z: 35, w: 52, d: 35 })} fill="none" stroke="#85878c" strokeWidth={1.4} strokeDasharray="4 4" />
          </g>
        ))}
        {leads.map(({ score }, i) => (
          <g key={score} className={css.land} style={late(i)}>
            <Score value={score} y={16 + i * 56} z={35} />
          </g>
        ))}
      </g>
      <Dashes d="M89 204.8l262.8 151.7" />
      <g transform="translate(287.85 104) scale(0.998)">
        <LeadCard y={240} z={0} name={80} role={62} tone={grey} />
        <g className={css.fade} style={late(3.5)}>
          <Score value={36} y={244} z={9} tone={paper} />
        </g>
      </g>
    </Figure>
  );
}

// ---- 2/3

/** From a first email to an answer. `large` has bigger words, on longer cards. */
function Way({ large = false }: { large?: boolean }) {
  const more = large ? 18 : 0;
  const words = { size: large ? 24 : 18, y: large ? 30.5 : 27, fill: "#fff" };
  return (
    <>
      <Block w={96} d={108} h={9}>
        <Flat x={14} {...words}>
          Email
        </Flat>
        {written([60, 67, 46])}
      </Block>
      <Dashes d="M36.4 71l20.8 12" />
      <Block x={120} w={104 + more} d={108} h={9}>
        <Flat x={large ? 8 : 12} {...words}>
          Follow-up
        </Flat>
        {written(large ? [76, 85, 59] : [65, 73, 50])}
      </Block>
      <polygon points={flat({ x: 248 + more, w: 178 + more, d: 108 })} fill="var(--accent)" fillOpacity={0.22} stroke="var(--accent-line)" strokeWidth={1.4} strokeDasharray="4 4" />
      <Block x={248 + more} z={20} w={178 + more} d={108} h={14} tone={gold}>
        <Flat x={(178 + more) / 2} y={44} size={large ? 25 : 22} textAnchor="middle">
          Thursday works
        </Flat>
        <rect x={39.5} y={62} width={99 + more} height={large ? 34 : 30} rx={6} fill="#1c1d20" stroke="none" />
        <Flat x={(178 + more) / 2} y={large ? 86.4 : 83} size={large ? 21 : 17} textAnchor="middle" fill="#fff">
          Interested
        </Flat>
      </Block>
    </>
  );
}

/** The switch between approving each email and autopilot, over the way from a first email to an answer. */
export function AutopilotFigure() {
  return (
    <Figure label="Example: a switch set to “I approve each one”, with “Autopilot” as the other choice. An email and a follow-up lead to the answer “Thursday works”, marked as interested.">
      <Dashes d="M210.2 145.8l-54.7 31.5" />
      <g className="@max-[420px]:[translate:33.5px_-17px]">
        <g transform="translate(287.85 77.1) scale(0.96)">
          <Block w={48} d={112} h={12} />
          <g className={css.knob}>
            <Block x={6} y={62} z={12} w={36} d={44} h={12} tone={knob} />
          </g>
        </g>
      </g>
      <g fontSize={17.3} className={wide}>
        <text x={36} y={128} className={css.manual}>
          I approve each one
        </text>
        <text x={343.5} y={99} className={css.auto}>
          Autopilot
        </text>
      </g>
      <g fontSize={26.8} className={narrow}>
        <text x={218} y={90} textAnchor="end" className={css.manual}>
          I approve
          <tspan x={218} dy={30.6}>
            each one
          </tspan>
        </text>
        <text x={375} y={82.5} className={css.auto}>
          Autopilot
        </text>
      </g>
      <g transform="translate(113.2 152.9) scale(1.0167)">
        <g className={wide}>
          <Way />
        </g>
        <g className={narrow}>
          <Way large />
        </g>
      </g>
    </Figure>
  );
}

// ---- 3/3

const weeks = [1, 2, 3, 4];

function Conversation({ week, level, top }: { week: number; level: number; top: boolean }) {
  return (
    <Block x={15 + week * 66} y={16} z={14 + level * 36} w={46} d={46} h={36} tone={gold}>
      {top && <path d="M12 12h22v16h-12l-6 6v-6h-4z" fill="none" strokeWidth={2.4} />}
    </Block>
  );
}

/** One more conversation every week, next to a team that stays one person. */
export function GrowthFigure() {
  return (
    <Figure label="Example: conversations grow from one to four, week by week, while the team stays the same size, one person.">
      <g className="@max-[420px]:[translate:-11.5px_13.4px]">
        <g transform="translate(234.1 182.65) scale(1.0743)">
          <Block w={274} d={78} h={14} />
          {weeks.map((count, week) =>
            Array.from({ length: count }, (_, level) => {
              const cube = <Conversation key={level} week={week} level={level} top={level === count - 1} />;
              if (level < 3) return cube;
              // The last one arrives in its dashed place. Until then the cube under it is the top one.
              return (
                <g key={level}>
                  <g className={css.before}>
                    <Conversation week={week} level={level - 1} top />
                  </g>
                  <polygon points={flat({ x: 15 + week * 66, y: 16, z: 14 + count * 36, w: 46, d: 46 })} fill="none" stroke="var(--accent-line)" strokeWidth={1.4} strokeDasharray="4 4" className={css.before} />
                  <g className={css.land} style={late(1)}>
                    {cube}
                  </g>
                </g>
              );
            }),
          )}
        </g>
        <Dashes d="M153.2 317.5l178.6 103.2" />
        <g transform="translate(234.1 182.65) scale(1.0743)">
          <Block y={128} w={82} d={82} h={14}>
            <circle cx={41} cy={41} r={24} fill="none" stroke="#ececec" strokeWidth={2} />
            <circle cx={41} cy={34} r={8} fill="#ececec" stroke="none" />
            <path d="M27 55a14 12 0 0 1 28 0Z" fill="#ececec" stroke="none" />
          </Block>
        </g>
      </g>
      <g fontSize={17.3} className={wide}>
        <text x={42} y={76}>
          Conversations, week by week
        </text>
        <text x={42} y={431}>
          Your team, the same size
        </text>
      </g>
      <g fontSize={26.8} className={narrow}>
        <text x={19.5} y={61.5}>
          Conversations,
          <tspan x={19.5} dy={32.6}>
            week by week
          </tspan>
        </text>
        <text x={29} y={439}>
          Your team
        </text>
      </g>
    </Figure>
  );
}
