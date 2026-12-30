import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { MeerkoApiError } from "@meerko/sdk";
import { PostHogIdentify } from "@/components/analytics/posthog-identify";
import { ActionNotice } from "@/components/app/action-notice";
import { PageWorkspace } from "@/components/app/page-workspace";
import { load, mcpUrl, safeNext, SESSION_COOKIE } from "@/lib/meerko";
import { FLOW, type FlowStep } from "@/lib/onboarding-flow";
import { snapshot } from "./actions";
import { OnboardingFlow } from "./flow";

export const metadata: Metadata = { title: "Welcome — Meerko", robots: { index: false } };

/**
 * The full-page onboarding, right after a web sign-up (the auth callback and the email-link action send new people
 * here, unless they're on their way back to an AI client's consent page: see lib/onboarding-routing.ts). Anyone can
 * come back to it from the Overview's Get started card; `?step=` opens a page directly, which is how Google's and
 * Microsoft's sign-in bring the browser back to the mailbox page.
 */
export default async function OnboardingPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const here = `/onboarding${q.step ? `?step=${encodeURIComponent(q.step)}` : ""}`;
  if (!(await cookies()).get(SESSION_COOKIE)?.value) redirect(`/login?next=${encodeURIComponent(here)}`);

  let snap;
  try {
    snap = await snapshot();
  } catch (err) {
    if (err instanceof MeerkoApiError && err.status === 401) redirect(`/login?expired=1&next=${encodeURIComponent(here)}`);
    throw err;
  }
  const [me, connect] = await load((c) => Promise.all([c.me(), c.mailboxConnectOptions()]));
  const step = (FLOW as readonly string[]).includes(q.step ?? "") ? (q.step as FlowStep) : null;
  const mailboxError = q.gmail_error ? { provider: q.provider === "outlook" ? ("outlook" as const) : ("gmail" as const), message: q.gmail_error.slice(0, 300) } : null;

  return (
    <PageWorkspace id={me.workspace.id} name={me.workspace.name}>
      <PostHogIdentify user={me.user} workspace={me.workspace} />
      <OnboardingFlow
        userKey={me.user?.id ?? me.workspace.id}
        initial={snap}
        initialStep={step}
        next={safeNext(q.next) ?? "/app"}
        mailboxError={mailboxError}
        mailboxConnected={q.gmail_connected ?? null}
        connect={{ oauth: connect.oauth, outlook: connect.outlook }}
        urls={{ mcp: mcpUrl() }}
      />
      <ActionNotice />
    </PageWorkspace>
  );
}
