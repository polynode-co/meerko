import Image from "next/image";
import css from "./figures.module.css";
import { InView } from "./in-view";

// The figures of the four feature rows. The first three are Meerko's isometric drawings cut into layers
// (public/landing/fig-*.webp, on a clear background), so their parts can move; fig-1 is 728×688, the others 1408×768.
// The fourth is drawn here.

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

function Layer({ file, className }: { file: string; className?: string }) {
  return <Image src={`/landing/fig-${file}.webp`} alt="" fill sizes="(min-width: 1024px) 1000px, 170vw" className={className} />;
}

/** Your AI, Meerko and your mailbox as a stack: a glow passes down through them once. */
export function StackFigure() {
  return (
    <Frame width="94%" ratio="728/688">
      {["mailbox", "meerko", "ai"].map((file, i) => (
        <div key={file} className={`${css.float} absolute inset-0`} style={{ "--step": 2 - i } as React.CSSProperties}>
          <Image src={`/landing/fig-1-${file}.webp`} alt="" fill sizes="540px" />
          <span className={`${css.glow} absolute inset-0 bg-(--accent) mix-blend-screen`} style={{ maskImage: `url(/landing/fig-1-${file}.webp)`, maskSize: "100% 100%" }} />
        </div>
      ))}
    </Frame>
  );
}

/** The envelope settles into your tray, then its tick glows once. */
export function MailboxFigure() {
  return (
    <Frame width="150%" ratio="1408/768">
      <Layer file="2-base" />
      <div className={`${css.settle} absolute inset-0`}>
        <div className={`${css.lift} absolute inset-0`}>
          <div className={`${css.float} absolute inset-0`}>
            <Layer file="2-envelope" />
            <Layer file="2-tick" className={css.flash} />
          </div>
        </div>
      </div>
    </Frame>
  );
}

/** The switch eases over to stop and glows once; the cards float beside it. */
export function SwitchFigure() {
  return (
    <Frame width="184%" ratio="1408/768">
      <div className={`${css.lift} absolute inset-0`}>
        <div className={`${css.float} absolute inset-0`}>
          <Layer file="3-cards" />
        </div>
      </div>
      <Layer file="3-base" />
      <div className={`${css.flash} absolute inset-0`}>
        <div className={`${css.throw} absolute inset-0`}>
          <Layer file="3-lever" className={css.tip} />
        </div>
      </div>
      {/* The front of the collar, over the lever's foot. */}
      <Layer file="3-collar" />
    </Frame>
  );
}

// Five leads across a three-email sequence. A lead's line ends at the email they answer: 1, 2 or never (3).
const leads = [3, 1, 3, 2, 1];
const days = ["Day 0", "Day 3", "Day 7"];

/** Who still gets the next email: a lead who answers drops out of the sequence. */
export function SequenceFigure() {
  return (
    <div className="absolute inset-0 grid grid-cols-3 grid-rows-[1fr_77px]">
      {days.map((d, i) => (
        <span key={d} className={`row-start-1 border-b border-[#e8e8e8] ${i < 2 ? "border-r" : ""}`} style={{ gridColumn: i + 1 }} />
      ))}
      {days.map((d) => (
        <span key={d} className="grid place-items-center text-[17px] tracking-[-0.1px]">
          {d}
        </span>
      ))}
      <svg role="img" aria-label="Example: five leads get the first email. Two answer it and drop out, one answers the second, and two get the third." viewBox="0 0 568 418" className="absolute inset-x-0 top-0 h-[calc(100%-77px)] w-full">
        {leads.map((sent, row) => {
          const y = (i: number) => 85 + row * 62 + (i % 2 ? (row - 2) * -9 : 0);
          const x = (i: number) => 95 + i * 189;
          const stops = sent < 3;
          return (
            <g key={row} className="fill-(--accent)">
              {Array.from({ length: sent - 1 }, (_, i) => (
                <path key={i} d={`M${x(i)} ${y(i)}L${x(i + 1)} ${y(i + 1)}`} strokeDasharray="4 4" className="stroke-(--accent-line)" />
              ))}
              {Array.from({ length: sent }, (_, i) => (
                <circle key={i} cx={x(i)} cy={y(i)} r={i === 0 ? 9 : 7} />
              ))}
              {stops && (
                <g transform={`translate(${x(sent - 1) + 26} ${y(sent - 1)})`}>
                  <path d="M-15 0H-1" className="stroke-(--accent-line)" />
                  <rect x={0} y={-12} width={52} height={24} rx={12} className="fill-white stroke-[#0a0a0a]/25 max-sm:hidden" />
                  <text x={6} y={4} className="fill-[#0a0a0a] text-[12px] max-sm:text-[22px]">
                    replied
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
