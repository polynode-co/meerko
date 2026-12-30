import { useId } from "react";
import css from "./glow.module.css";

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

/**
 * The cube pattern, filling a `relative` box. `edgeAt` (a CSS length up to 500px) puts a vertical cube edge on
 * that x, to line up with something; when it changes, the pattern slides there with it, or jumps there if `still`.
 */
export function Cubes({ id, className = "", faint = false, edgeAt, still }: { id: string; className?: string; faint?: boolean; edgeAt?: string; still?: boolean }) {
  const stroke = faint ? "#000" : "#fff";
  const transform = faint ? "scale(0.45)" : undefined;
  // Four cubes wider than the box and moved left, so the edge four cubes in lands on `edgeAt`.
  const slide = edgeAt === undefined ? undefined : { width: `calc(100% + ${4 * W}px)`, transform: `translateX(calc(${edgeAt} - ${4 * W}px))` };
  return (
    <svg aria-hidden style={slide} className={`pointer-events-none absolute inset-0 size-full ${slide && !still ? "transition-transform duration-150 ease-out motion-reduce:transition-none" : ""} ${className}`}>
      <defs>
        <pattern id={id} width={W} height={S * 3} patternUnits="userSpaceOnUse" patternTransform={transform}>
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

const heights = {
  /** App screens and onboarding. */
  app: "h-[340px] lg:h-[400px]",
  /** The centred sign-in pages and public page tops. */
  hero: "h-[420px] lg:h-[560px]",
};

/**
 * The cube glow behind the top of a page: the first child of a `relative isolate` box, with nothing between them.
 * It takes no space and no clicks. `edgeAt` puts a cube edge on that x (the app's sidebar line), without its
 * animation while `still`.
 */
export function Glow({ size = "app", edgeAt, still, className = "" }: { size?: keyof typeof heights; edgeAt?: string; still?: boolean; className?: string }) {
  const id = useId();
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden ${css.glow} ${heights[size]} ${className}`}>
      <Cubes id={`cubes-${id}`} edgeAt={edgeAt} still={still} />
    </div>
  );
}
