import { redirect } from "next/navigation";
import { safeNext } from "@/lib/meerko";

// The old questions page after sign-up. The full-page onboarding (app/onboarding) asks its questions now; links to
// this address (an older sign-up redirect, a bookmark) go there.
export default async function AboutYouPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  redirect(next && next !== "/app" ? `/onboarding?next=${encodeURIComponent(next)}` : "/onboarding");
}
