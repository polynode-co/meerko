/**
 * Where a brand-new account goes right after signing up (the Google callback and the email link), given where it
 * was heading (`next`, already checked by safeNext).
 *
 * - Web sign-ups land on the full-page onboarding (app/onboarding), and go on to `next` when they finish or skip.
 * - AI-first sign-ups are on their way back to an AI client: its authorization request waits on the consent page,
 *   and the client times out if they're held up. They go straight there; Meerko is already connected for them, and
 *   the Overview's Get started card offers the onboarding (with its AI step shown done) the first time they open the
 *   dashboard.
 */
export function afterSignUp(next: string | null): string {
  if (next?.startsWith("/oauth/")) return next;
  return next && next !== "/app" ? `/onboarding?next=${encodeURIComponent(next)}` : "/onboarding";
}
