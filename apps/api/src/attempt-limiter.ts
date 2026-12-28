/** Allows `max` calls per key in any `windowMs`. Per instance, which is enough to stop guessing. */
export function attemptLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  const recentHits = (key: string, now: number) => (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  return {
    max,
    allow(key: string, now = Date.now()) {
      const recent = recentHits(key, now);
      const ok = recent.length < max;
      if (ok) recent.push(now);
      hits.set(key, recent);
      return ok;
    },
    /**
     * When a refused key can call again: in `minutes`, `calls` more. Calls made together free up together, so a burst
     * is told how many it gets back at once, not one.
     */
    next(key: string, now = Date.now()) {
      const recent = recentHits(key, now);
      if (recent.length < max) return { minutes: 0, calls: max - recent.length };
      const minutes = Math.max(1, Math.ceil((recent[0]! + windowMs - now) / 60_000));
      return { minutes, calls: recent.filter((t) => t + windowMs <= now + minutes * 60_000).length };
    },
  };
}

/** The refusal for too many website reads: what the limit is, how many reads come back and when, and what to do until then. */
export function websiteLimitMessage(max: number, next: { minutes: number; calls: number }) {
  const sites = next.calls === 1 ? "1 more website" : `${next.calls} more websites`;
  const minutes = next.minutes === 1 ? "1 minute" : `${next.minutes} minutes`;
  return `This workspace has used its ${max} website reads for the hour, so 0 are left now. It can read ${sites} in ${minutes}; retrying sooner is refused. Until then, work from what the leads' rows already say (description, industry, location).`;
}
