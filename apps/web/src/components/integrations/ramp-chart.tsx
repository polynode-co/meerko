/**
 * A new mailbox's ramp, drawn from packages/core/src/sending/ramp.ts: linear from 10 a day to the daily limit
 * (50 by default) over 21 days.
 */
export function RampChart({ start = 10, limit = 50, days = 21 }: { start?: number; limit?: number; days?: number }) {
  // One bar per day, linear from the first day's allowance to the limit (schematic; the caption carries the numbers).
  const at = (d: number) => start + ((limit - start) * d) / (days - 1);
  return (
    <figure className="flex flex-col gap-3">
      <div aria-hidden className="flex h-[100px] items-end gap-[3px] sm:h-[120px] sm:gap-1.5">
        {Array.from({ length: days }, (_, d) => (
          <span key={d} className={`flex-1 ${d === days - 1 ? "bg-(--accent)" : "bg-(--line-strong)"}`} style={{ height: `${(at(d) / limit) * 100}%` }} />
        ))}
      </div>
      <figcaption className="flex flex-col justify-between gap-1 text-[13px] leading-5 text-(--text-muted) sm:flex-row">
        <span>Day 1 · {start} emails</span>
        <span>After day {days} · {limit} emails (default limit)</span>
      </figcaption>
    </figure>
  );
}
