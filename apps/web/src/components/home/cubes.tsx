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

export function Cubes({ id, className = "" }: { id: string; className?: string }) {
  return (
    <svg aria-hidden className={`pointer-events-none absolute inset-0 size-full ${className}`}>
      <defs>
        <pattern id={id} width={W} height={S * 3} patternUnits="userSpaceOnUse">
          {centres.map(([x, y]) => {
            const [l, r, t, b, h] = [x - W / 2, x + W / 2, y - S, y + S, S / 2];
            return (
              <g key={`${x} ${y}`} stroke="#fff" strokeOpacity={0.35} fill="#fff">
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
