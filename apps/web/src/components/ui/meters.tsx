/** The fit score's ring: yellow from 40, grey below, drawn as far round as the score. */
export function FitRing({ score, size = 32 }: { score: number; size?: number }) {
  const stroke = 3;
  const radius = (size - stroke) / 2;
  const round = 2 * Math.PI * radius;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center align-middle" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="#fff" stroke="var(--color-kit-line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={score >= 40 ? "var(--color-kit-accent)" : "var(--color-kit-dim)"}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(Math.min(100, Math.max(0, score)) / 100) * round} ${round}`}
        />
      </svg>
      <span className="absolute font-label text-[11px] text-kit-text tabular-nums">{score}</span>
    </span>
  );
}
