import Image from "next/image";
import css from "./figures.module.css";
import { InView } from "./in-view";

// The figures of the feature rows: Meerko's isometric drawings cut into layers (public/landing/fig-*.webp, on a clear
// background), so their parts can move; fig-1 is 728×688, the others 1408×768.

function Frame({ children, width, ratio }: { children: React.ReactNode; width: string; ratio: string }) {
  return (
    <InView className={`${css.figure} absolute inset-0 overflow-hidden`}>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width, aspectRatio: ratio }}>
        {children}
      </div>
    </InView>
  );
}

function Layer({ file, className }: { file: string; className?: string }) {
  return <Image src={`/landing/fig-${file}.webp`} alt="" fill sizes="(min-width: 1024px) 1000px, 170vw" className={className} />;
}

// Each slab with its right-hand corner in the drawing, where its callout line starts.
const slabs = [
  { file: "ai", y: 183, name: "Your AI", text: "Claude, ChatGPT" },
  { file: "meerko", y: 344, name: "Meerko", text: "Finds, verifies, tracks" },
  { file: "mailbox", y: 500, name: "Your mailbox", text: "Gmail, Outlook" },
];

/** Your AI, Meerko and your mailbox as a stack: a glow passes down through them once. */
export function StackFigure() {
  return (
    <InView className={`${css.figure} absolute inset-0`}>
      <div className="absolute top-1/2 left-0 aspect-[728/688] w-[74%] -translate-y-1/2">
        {slabs
          .map(({ file }, step) => (
            <div key={file} className={`${css.float} absolute inset-0`} style={{ "--step": step } as React.CSSProperties}>
              <Image src={`/landing/fig-1-${file}.webp`} alt="" fill sizes="480px" />
              <span className={`${css.glow} absolute inset-0 bg-(--accent) mix-blend-screen`} style={{ maskImage: `url(/landing/fig-1-${file}.webp)`, maskSize: "100% 100%" }} />
            </div>
          ))
          .reverse()}
        <svg aria-hidden viewBox="0 0 728 688" fill="none" className="absolute inset-0 size-full overflow-visible stroke-[#16161a]/45">
          {slabs.map(({ y }) => (
            <path key={y} d={`M605 ${y}H735`} pathLength={1} strokeWidth={1.5} className={css.line} />
          ))}
        </svg>
        <ul>
          {slabs.map(({ file, y, name, text }) => (
            <li key={file} className="absolute left-[102%] flex -translate-y-1/2 flex-col whitespace-nowrap" style={{ top: `${(y / 688) * 100}%` }}>
              <span className="font-mono text-[11px] tracking-[0.3px] uppercase sm:text-[12px]">{name}</span>
              <span className="text-[13px] text-black/60 max-sm:hidden">{text}</span>
            </li>
          ))}
        </ul>
      </div>
    </InView>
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
