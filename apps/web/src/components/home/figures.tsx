import Image from "next/image";
import css from "./figures.module.css";
import { InView } from "./in-view";

// The figures of the four feature rows, each the result its row names: a finished list, emails ready to approve, replies
// in your tray, and leads who answered. Drawn here in one isometric style; only the tray is an image
// (public/landing/fig-2-base.webp, 1408×768 on a clear background).

const dots = "bg-[radial-gradient(#d4d4d4_1.2px,transparent_1.3px)] bg-[length:10px_10px] [mask-image:radial-gradient(closest-side,#000_35%,transparent)]";

function Frame({ children, width, ratio }: { children: React.ReactNode; width: string; ratio: string }) {
  return (
    <InView className={`${css.figure} absolute inset-0 overflow-hidden`}>
      <span aria-hidden className={`absolute inset-[4%] ${dots}`} />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width, aspectRatio: ratio }}>
        {children}
      </div>
    </InView>
  );
}

// ---- isometric pieces: x runs down to the right, y down to the left, z up

const COS = Math.cos(Math.PI / 6);
const at = (x: number, y: number, z = 0) => [(x - y) * COS, (x + y) / 2 - z] as const;
const points = (...p: (readonly [number, number])[]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

const ink = { top: "#2b2c30", left: "#1c1d20", right: "#232428", edge: "#d6d6d6" };
const gold = { top: "var(--accent)", left: "color-mix(in oklab, var(--accent) 74%, black)", right: "color-mix(in oklab, var(--accent) 86%, black)", edge: "#1c1d20" };

/** A block with its near faces; children are drawn flat on its top, from its far corner. */
function Block({ x = 0, y = 0, z = 0, w, d, h, tone = ink, children }: { x?: number; y?: number; z?: number; w: number; d: number; h: number; tone?: typeof ink; children?: React.ReactNode }) {
  const top = z + h;
  const [ox, oy] = at(x, y, top);
  return (
    <g strokeWidth={1.4} strokeLinejoin="round" stroke={tone.edge}>
      <polygon points={points(at(x, y + d, top), at(x + w, y + d, top), at(x + w, y + d, z), at(x, y + d, z))} fill={tone.left} />
      <polygon points={points(at(x + w, y, top), at(x + w, y + d, top), at(x + w, y + d, z), at(x + w, y, z))} fill={tone.right} />
      <polygon points={points(at(x, y, top), at(x + w, y, top), at(x + w, y + d, top), at(x, y + d, top))} fill={tone.top} />
      <g transform={`matrix(${COS} 0.5 ${-COS} 0.5 ${ox} ${oy})`}>{children}</g>
    </g>
  );
}

/** A yellow tile with a tick. */
function Tick({ size, ...place }: { x: number; y: number; z: number; size: number }) {
  return (
    <Block {...place} w={size} d={size} h={size / 5} tone={gold}>
      <path d={`M${size * 0.24} ${size * 0.52}L${size * 0.43} ${size * 0.7}L${size * 0.76} ${size * 0.32}`} fill="none" stroke="#1c1d20" strokeWidth={size / 11} strokeLinecap="round" />
    </Block>
  );
}

const written = (lines: number[], x: number, y: number, gap: number) => lines.map((w, i) => <path key={i} d={`M${x} ${y + i * gap}h${w}`} stroke="#85878c" strokeWidth={3} strokeLinecap="round" />);
const late = (i: number) => ({ "--late": i }) as React.CSSProperties;

const contacts = [
  [92, 66],
  [74, 88],
  [100, 58],
  [80, 74],
];

/** The finished list: a contact on every card, and a tick that lands on each in turn. */
export function ListFigure() {
  return (
    <Frame width="100%" ratio="568/495">
      <svg aria-hidden viewBox="0 0 568 495" className="absolute inset-0 size-full">
        <g transform="translate(271 106) scale(1.1)">
          <Block w={272} d={244} h={18} />
          <g className={css.float}>
            {contacts.map(([name, role], i) => (
              <g key={i}>
                <Block x={14} y={14 + i * 56} z={26} w={244} d={48} h={9}>
                  <circle cx={27} cy={24} r={12} fill="none" stroke="#d6d6d6" />
                  <circle cx={27} cy={20.5} r={4} fill="#d6d6d6" stroke="none" />
                  <path d="M20 31a7 6 0 0 1 14 0Z" fill="#d6d6d6" stroke="none" />
                  <path d={`M54 18h${name}`} stroke="#ececec" strokeWidth={4} strokeLinecap="round" />
                  <path d={`M54 31h${role}`} stroke="#85878c" strokeWidth={3} strokeLinecap="round" />
                </Block>
                <g className={css.land} style={late(i)}>
                  <Tick x={212} y={23 + i * 56} z={35} size={30} />
                </g>
              </g>
            ))}
          </g>
        </g>
      </svg>
    </Frame>
  );
}

const emails = [
  [84, 70, 88, 52],
  [76, 88, 64, 80],
  [88, 62, 82, 46],
];

/** Written emails in a row, each tagged ready; the middle one is lifted out and gets its tick. */
export function EmailsFigure() {
  return (
    <Frame width="100%" ratio="568/495">
      <svg aria-hidden viewBox="0 0 568 495" className="absolute inset-0 size-full">
        <g transform="translate(186 132) scale(1.03)">
          {emails.map((lines, i) => {
            const x = i * 134;
            const sheet = (
              <Block x={x} w={116} d={172} h={7}>
                <path d="M16 22h44" stroke="#ececec" strokeWidth={4} strokeLinecap="round" />
                <path d="M0 38h116" stroke="#5d5f64" strokeWidth={1.2} />
                {written(lines, 16, 58, 16)}
                <rect x={16} y={128} width={62} height={27} rx={5} fill="var(--accent)" stroke="none" />
                <text x={47} y={146.5} textAnchor="middle" fill="#1c1d20" stroke="none" fontSize={17}>
                  ready
                </text>
              </Block>
            );
            if (i !== 1) return <g key={i}>{sheet}</g>;
            return (
              <g key={i}>
                <polygon points={points(at(x, 0), at(x + 116, 0), at(x + 116, 172), at(x, 172))} fill="var(--accent)" fillOpacity={0.22} stroke="var(--accent-line)" strokeDasharray="4 4" />
                <g className={css.lift}>
                  <g className={css.float}>
                    <g transform="translate(0 -54)">
                      {sheet}
                      <g className={css.land} style={late(1)}>
                        <Tick x={x + 66} y={-14} z={9} size={56} />
                      </g>
                    </g>
                  </g>
                </g>
              </g>
            );
          })}
        </g>
      </svg>
    </Frame>
  );
}

/** Replies coming down into your tray, one in it already. */
export function RepliesFigure() {
  return (
    <Frame width="150%" ratio="1408/768">
      <Image src="/landing/fig-2-base.webp" alt="" fill sizes="(min-width: 1024px) 800px, 140vw" />
      <svg aria-hidden viewBox="0 0 1408 768" className="absolute inset-0 size-full">
        {[0, 1, 2].map((i) => (
          <g key={i} className={css.land} style={late(i)}>
            <g className={i ? css.float : undefined} style={{ "--step": i } as React.CSSProperties}>
              <g transform={`translate(${742 + i * 10} ${246 - i * 92}) scale(1.36)`}>
                <Block w={156} d={228} h={6}>
                  <path d="M0 0L84 114L0 228M156 0L72 98M156 228L72 130" fill="none" strokeWidth={1.2} />
                </Block>
                {i === 2 && (
                  <Block x={56} y={86} z={6} w={56} d={56} h={9} tone={gold}>
                    <path d="M25 15L14 26L25 37M14 26H34Q43 26 43 35V42" fill="none" stroke="#1c1d20" strokeWidth={4.5} strokeLinecap="round" />
                  </Block>
                )}
              </g>
            </g>
          </g>
        ))}
      </svg>
    </Frame>
  );
}

// Five leads across a three-email sequence. A lead's line ends at the email they answer: 1, 2 or never (3).
const leads = [3, 1, 3, 2, 1];
const days = ["Day 0", "Day 3", "Day 7"];

/** Who answered: their line ends in a yellow "replied", and the emails they no longer get are left as empty rings. */
export function SequenceFigure() {
  return (
    <InView className="absolute inset-0 grid grid-cols-3 grid-rows-[1fr_77px]">
      {days.map((d, i) => (
        <span key={d} className={`row-start-1 border-b border-[#e8e8e8] ${i < 2 ? "border-r" : ""}`} style={{ gridColumn: i + 1 }} />
      ))}
      {days.map((d) => (
        <span key={d} className="grid place-items-center text-[17px] tracking-[-0.1px]">
          {d}
        </span>
      ))}
      <svg role="img" aria-label="Example: five leads get the first email. Two answer it and get nothing more, one answers the second, and two get the third." viewBox="0 0 568 418" className="absolute inset-x-0 top-0 h-[calc(100%-77px)] w-full">
        {leads.map((sent, row) => {
          const y = (i: number) => 85 + row * 62 + (i % 2 ? (row - 2) * -9 : 0);
          const x = (i: number) => 95 + i * 189;
          const last = sent - 1;
          return (
            <g key={row}>
              {days.slice(1).map((_, i) => i < last && <path key={i} d={`M${x(i)} ${y(i)}L${x(i + 1)} ${y(i + 1)}`} strokeDasharray="4 4" className="stroke-[#b5b5b5]" />)}
              {days.map((_, i) => (
                <circle key={i} cx={x(i)} cy={y(i)} r={7} className={i > last ? "fill-white stroke-[#d9d9d9]" : "fill-[#2b2c30]"} strokeDasharray={i > last ? "3 3" : undefined} />
              ))}
              {sent < 3 && (
                <g className={css.answer} style={late(row === 1 ? 0 : row === 4 ? 1 : 2)}>
                  <path d={`M${x(last)} ${y(last)}h30`} strokeWidth={2} className="stroke-(--accent-line)" />
                  <circle cx={x(last)} cy={y(last)} r={9} className="fill-(--accent)" />
                  <rect x={x(last) + 24} y={y(last) - 19} width={92} height={38} rx={19} className="fill-(--accent)" />
                  <text x={x(last) + 70} y={y(last) + 6} textAnchor="middle" className="fill-[#0a0a0a] text-[19px]">
                    replied
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </InView>
  );
}
