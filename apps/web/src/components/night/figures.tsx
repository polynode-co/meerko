import Image from "next/image";
import css from "./figures.module.css";
import { InView } from "./in-view";

// The three isometric figures of the blueprint grid. FIG.1 is one drawing cut into layers (public/landing/fig-1-*.webp,
// all 728×688), so its slabs can float on their own; the coordinates below are pixels of that drawing. FIG.2 and FIG.3
// are cut the same way (fig-2-*.webp and fig-3-*.webp, 1408×768), with what each part hides painted in underneath.

function FigLabel({ n }: { n: number }) {
  return <span className="absolute top-3 left-3 z-10 rounded-[3px] border border-ns-line bg-ns-card px-[7px] py-[3px] font-mono text-[12px] leading-[1.4] text-ns-dim">FIG.{n}</span>;
}

const layers = [
  { file: "ai", name: "Your AI", text: "Claude or ChatGPT" },
  { file: "meerko", name: "Meerko", text: "Finds, verifies, drafts" },
  { file: "mailbox", name: "Your mailbox", text: "Gmail or Outlook" },
];
// The right-hand corner of each slab, where the path and the callout lines meet it.
const corners = [183, 344, 500];

/** FIG.1: your AI, Meerko and your mailbox as a stack. The callouts sit beside it on wide screens and below it on a phone. */
export function StackFigure() {
  return (
    <InView className="relative flex min-h-[400px] flex-col items-center justify-center gap-7 overflow-hidden px-5 pt-14 pb-7 lg:block lg:p-0">
      <FigLabel n={1} />
      <div className="relative w-full max-w-[380px] lg:absolute lg:top-1/2 lg:right-[178px] lg:w-[380px] lg:-translate-y-1/2">
        <Image src="/landing/fig-1-base.webp" alt="" width={728} height={688} sizes="380px" className="block h-auto w-full [mask-image:radial-gradient(closest-side,#000_82%,transparent)]" />
        {/* Bottom slab first, so each one sits on top of the one it covers. */}
        {layers
          .map(({ file }, step) => (
            <div key={file} className={`${css.float} absolute inset-0`} style={{ "--step": step } as React.CSSProperties}>
              <Image src={`/landing/fig-1-${file}.webp`} alt="" fill sizes="380px" />
              <span
                className={`${css.glow} absolute inset-0 bg-ws-acc mix-blend-screen`}
                style={{ maskImage: `url(/landing/fig-1-${file}.webp)`, maskSize: "100% 100%" }}
              />
            </div>
          ))
          .reverse()}
        <svg aria-hidden viewBox="0 0 728 688" fill="none" className="absolute inset-0 size-full">
          <path d="M605 191V337M605 352V492" pathLength={1} strokeWidth={2.5} className={`${css.line} stroke-ws-acc/70`} />
          {corners.map((y) => (
            <path key={y} d={`M605 ${y}H667`} pathLength={1} strokeWidth={2} className={`${css.line} hidden stroke-ws-acc/70 lg:block`} />
          ))}
        </svg>
      </div>
      <ol className="flex w-full max-w-[380px] flex-col gap-2.5 lg:absolute lg:top-1/2 lg:right-3.5 lg:mt-[-111px] lg:w-[196px] lg:gap-[27px]">
        {layers.map(({ file, name, text }) => (
          <li key={file} className="flex h-[56px] flex-col justify-center rounded-[4px] border border-ns-line bg-ns-card px-2.5">
            <span className="font-mono text-[12px] leading-[1.5] tracking-[0.6px] text-ws-acc uppercase">{name}</span>
            <span className="text-[14px] leading-[1.5] text-ns-muted">{text}</span>
          </li>
        ))}
      </ol>
    </InView>
  );
}

/** One layer of a picture figure, the size of the whole drawing, so the layers line up by themselves. */
function Layer({ file, className }: { file: string; className?: string }) {
  return <Image src={`/landing/fig-${file}.webp`} alt="" fill sizes="(min-width: 1024px) 750px, 100vw" className={className} />;
}

/** The cell of a layered drawing (1408×768). The drawing covers the cell from its centre, as `object-cover` would. */
function LayeredFigure({ n, className = "", children }: { n: 2 | 3; className?: string; children: React.ReactNode }) {
  return (
    <InView className={`${css.figure} relative overflow-hidden ${className}`}>
      <FigLabel n={n} />
      <div className="absolute inset-0 [container-type:size]">
        <div className="absolute top-1/2 left-1/2 aspect-[1408/768] w-[max(100cqw,calc(100cqh*1408/768))] -translate-x-1/2 -translate-y-1/2">{children}</div>
      </div>
    </InView>
  );
}

/** FIG.2: the envelope settles into your tray, then its tick glows once. */
export function MailboxFigure({ className }: { className?: string }) {
  return (
    <LayeredFigure n={2} className={className}>
      <Layer file="2-base" />
      <div className={`${css.settle} absolute inset-0`}>
        <div className={`${css.lift} absolute inset-0`}>
          <div className={`${css.float} absolute inset-0`}>
            <Layer file="2-envelope" />
            <Layer file="2-tick" className={css.flash} />
          </div>
        </div>
      </div>
    </LayeredFigure>
  );
}

/** FIG.3: the switch eases over to stop and glows once; the cards float beside it. */
export function SwitchFigure({ className }: { className?: string }) {
  return (
    <LayeredFigure n={3} className={className}>
      <Layer file="3-base" />
      <div className={`${css.lift} absolute inset-0`}>
        <div className={`${css.float} absolute inset-0`}>
          <Layer file="3-cards" />
        </div>
      </div>
      <div className={`${css.flash} absolute inset-0`}>
        <div className={`${css.throw} absolute inset-0`}>
          <Layer file="3-lever" className={css.tip} />
        </div>
      </div>
      {/* The front of the collar, over the lever's foot. */}
      <Layer file="3-collar" />
    </LayeredFigure>
  );
}
