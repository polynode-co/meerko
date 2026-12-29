import Image from "next/image";
import css from "./home.module.css";

// The small repeated pieces of the home page: corner ticks, section rules and heads, badges, buttons and the cube pattern.

const corners = {
  tl: "top-0 left-0 border-t border-l",
  tr: "top-0 right-0 border-t border-r",
  bl: "bottom-0 left-0 border-b border-l",
  br: "right-0 bottom-0 border-r border-b",
};

/** Corner ticks for a `relative` box. `pair` draws only the top left and bottom right ones. */
export function Ticks({ pair = false, className = "border-[#0a0a0a]/65" }: { pair?: boolean; className?: string }) {
  return (pair ? (["tl", "br"] as const) : (["tl", "tr", "bl", "br"] as const)).map((c) => (
    <span key={c} aria-hidden className={`pointer-events-none absolute z-[1] size-[7px] ${corners[c]} ${className}`} />
  ));
}

/**
 * Lucía M., the made-up lead in the page's example emails. The portrait is generated and shows no real person. The pale
 * circle holds its place while it loads; `className` sets the size.
 */
export function LuciaPhoto({ className }: { className: string }) {
  return (
    <span aria-hidden className={`shrink-0 overflow-hidden rounded-full bg-(--accent-soft) ${className}`}>
      <Image src="/landing/demo-lucia.webp" alt="" width={132} height={132} unoptimized loading="eager" className="size-full object-cover" />
    </span>
  );
}

/** The hairline that opens a section, with a small plus in the middle. */
export function Rule() {
  return (
    <div aria-hidden className="relative h-px w-full bg-[#eaeaea]/65">
      <span className="absolute top-[-4px] left-1/2 h-[9px] w-px bg-[#1e1e1e]" />
      <span className="absolute top-0 left-1/2 h-px w-[9px] -translate-x-1/2 bg-[#1e1e1e]" />
    </div>
  );
}

export const h2 = "text-[30px] leading-[1.17] tracking-[-1.6px] [word-spacing:2px] text-[#111] sm:text-[36px] sm:tracking-[-2.1px]";
export const sub = `${css.inter} text-[16px] leading-[1.63] tracking-[-0.4px] text-black/60`;
export const body = "text-[17px] leading-[1.18] tracking-[-0.1px]";
export const h3 = "text-[24px] leading-[1.25] tracking-[-0.7px]";
/** Every section's outer box: a rule on top, 24px between its blocks. */
export const section = "flex flex-col items-center gap-6 px-5 py-16 sm:px-10 lg:py-[100px]";

export function Dot({ size = 12 }: { size?: 10 | 12 }) {
  return <span aria-hidden className={`shrink-0 rounded-full border-black bg-white ${size === 12 ? "size-3 border-4" : "size-2.5 border-[3px]"}`} />;
}

/** A section's heading in its bracketed box. */
export function Head({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <div className="w-full max-w-[1400px] lg:px-20">
      <div className="relative flex flex-col gap-3 p-5">
        <Ticks />
        <div className="flex items-start gap-3 [&>span]:mt-[12px] sm:[&>span]:mt-[15px]">
          <Dot />
          <h2 id={id} className={h2}>
            {title}
          </h2>
        </div>
        <p className={sub}>{children}</p>
      </div>
    </div>
  );
}

/** "1/4" or "01" on the accent's tint. */
export function Badge({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex h-[38px] w-fit items-center gap-2.5 rounded-[10px] bg-(--accent-soft) pr-3.5 pl-2.5 text-[17px] tracking-[-0.1px] text-(--accent-ink) [&_svg]:size-5 [&_svg]:text-(--accent-line)">
      {icon}
      {children}
    </span>
  );
}

/** "PRO", "REPLIES": a small label between two ticks. */
export function Tag({ children, as: As = "span" }: { children: React.ReactNode; as?: "span" | "h3" }) {
  return (
    <As className="relative inline-flex h-11 w-fit items-center gap-2.5 py-3 pr-3.5 pl-2.5 text-[17px] leading-[1.18] tracking-[-0.1px] uppercase">
      <Ticks pair />
      <Dot size={10} />
      {children}
    </As>
  );
}

export const blackButton =
  "inline-flex h-[46px] items-center justify-center rounded-[12px] bg-[#141414] pr-[23px] pl-4 text-[14px] leading-[1.57] tracking-[-0.1px] whitespace-nowrap text-[#fafafa] transition hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-line)";

// Isometric cubes, side 72: the faces are white at two strengths, so whatever glow is behind them shows as facets.
const S = 72;
const W = Math.round(S * Math.sqrt(3));
const centres: [number, number][] = [
  [0, 0],
  [W, 0],
  [W / 2, S * 1.5],
  [0, S * 3],
  [W, S * 3],
];

export function Cubes({ id, className = "", faint = false }: { id: string; className?: string; faint?: boolean }) {
  const stroke = faint ? "#000" : "#fff";
  return (
    <svg aria-hidden className={`pointer-events-none absolute inset-0 size-full ${className}`}>
      <defs>
        <pattern id={id} width={W} height={S * 3} patternUnits="userSpaceOnUse" patternTransform={faint ? "scale(0.45)" : undefined}>
          {centres.map(([x, y]) => {
            const [l, r, t, b, h] = [x - W / 2, x + W / 2, y - S, y + S, S / 2];
            return (
              <g key={`${x} ${y}`} stroke={stroke} strokeOpacity={faint ? 0.035 : 0.35} strokeWidth={faint ? 2 : 1} fill={faint ? "none" : "#fff"}>
                <path d={`M${x} ${t}L${r} ${y - h}L${x} ${y}L${l} ${y - h}Z`} fillOpacity={0.26} />
                <path d={`M${l} ${y - h}L${x} ${y}V${b}L${l} ${y + h}Z`} fillOpacity={0.1} />
                <path d={`M${r} ${y - h}L${x} ${y}V${b}L${r} ${y + h}Z`} fillOpacity={0} />
              </g>
            );
          })}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
