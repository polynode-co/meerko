import { ArrowLeftRight, CornerDownLeft, Lock, RefreshCw, Reply, Search, Send, Terminal } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { MeerkoApiError, MeerkoClient, type OAuthClientLogo } from "@meerko/sdk";
import { firstPrompts } from "@meerko/sdk/first-prompts";
import { PostHogIdentify } from "@/components/analytics/posthog-identify";
import { AuthCentred } from "@/components/app/auth-shell";
import { LogoMark } from "@/components/ui/brand";
import { capsLabel, Card, cardTitle } from "@/components/ui/card";
import { StepHeading } from "@/components/ui/heading";
import { Notice } from "@/components/ui/notice";
import { apiUrl, SESSION_COOKIE } from "@/lib/meerko";
import { agentOf } from "@/lib/onboarding-flow";
import { switchAccount } from "./actions";
import { Decision } from "./decision";

export const metadata: Metadata = { title: "Connect an app — Meerko", robots: { index: false } };

// What an approved app can do, as enforced by the API: apps act on the workspace but never get a
// dashboard session, so they can't manage keys or apps.
const abilities = [
  { icon: Search, title: "Find and enrich leads", body: "Search people and companies, find emails, manage tables" },
  { icon: Send, title: "Run sequences", body: "Create and start sequences that send from your connected mailboxes" },
  { icon: Reply, title: "Work your replies", body: "Read replies, then draft and send answers" },
];

// Logos we ship for apps the API recognises (by where they return to).
const knownApps: Record<Exclude<Extract<OAuthClientLogo, { type: "known" }>["app"], "meerko_cli">, string> = {
  claude: "/logos/agents/claude.svg",
  openai: "/logos/agents/openai.svg",
  cursor: "/logos/agents/cursor.svg",
  gemini: "/logos/agents/gemini.svg",
  windsurf: "/logos/agents/windsurf.svg",
  muse: "/logos/agents/muse.svg",
};

const tile = "grid size-14 shrink-0 place-items-center rounded-kit border border-kit-line-strong bg-white";

// The app's own logo or favicon comes from the app: the API fetched and checked it, and hands it over as a data:
// URL. An <img> never runs anything in it.
function AppTile({ name, logo }: { name: string; logo: OAuthClientLogo }) {
  return (
    <span className={tile}>
      {logo?.type === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo.data_url} alt="" width={32} height={32} className="size-8 object-contain" />
      ) : logo?.type === "known" && logo.app !== "meerko_cli" ? (
        <Image src={knownApps[logo.app]} alt="" width={28} height={28} />
      ) : logo?.type === "known" ? (
        <Terminal aria-hidden className="size-6 text-kit-text" />
      ) : (
        <span className="font-head text-[22px] font-semibold text-kit-text">{name.slice(0, 1).toUpperCase()}</span>
      )}
    </span>
  );
}

function Page({ email, request, title = "Connect an app", children }: { email?: string | null; request?: string; title?: string; children: React.ReactNode }) {
  return (
    <AuthCentred
      width={520}
      below={
        email &&
        request && (
          <form action={switchAccount} className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[14px] text-kit-muted">
            <span className="min-w-0 break-words">Signed in as {email}</span>
            <span aria-hidden>·</span>
            <input type="hidden" name="request" value={request} />
            <button className="font-medium text-kit-text underline-offset-4 hover:underline">Not you?</button>
          </form>
        )
      }
      footer={
        <>
          <a href="/docs/claude-code">How connecting agents works</a>
          <a href="/docs">Docs</a>
        </>
      }
    >
      <Card>
        <div className={`border-b border-kit-line px-[18px] py-3.5 ${cardTitle}`}>{title}</div>
        <div className="flex flex-col gap-5 px-4 py-6 sm:px-6">{children}</div>
      </Card>
    </AuthCentred>
  );
}

function Problem({ title, body }: { title: string; body: React.ReactNode }) {
  return (
    <Page title="Meerko">
      <StepHeading small title={title} />
      <div className="text-[15px] leading-[1.6] break-words text-kit-muted [&_a]:font-medium [&_a]:text-kit-text [&_a]:underline [&_a]:underline-offset-4 [&_code]:text-[14px] [&_code]:text-kit-text">{body}</div>
    </Page>
  );
}

export default async function ConsentPage({ searchParams }: { searchParams: Promise<{ request?: string; error?: string }> }) {
  const { request, error } = await searchParams;
  if (!request) return <Problem title="Nothing to approve" body="Start connecting from your app (for example, Claude Code's /mcp menu)." />;

  const here = `/oauth/consent?request=${encodeURIComponent(request)}`;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) redirect(`/login?next=${encodeURIComponent(here)}`);

  const client = new MeerkoClient({ apiUrl: apiUrl(), apiKey: token });
  let info: Awaited<ReturnType<MeerkoClient["describeOAuthRequest"]>>;
  let user: Awaited<ReturnType<MeerkoClient["me"]>>["user"];
  let workspace: Awaited<ReturnType<MeerkoClient["me"]>>["workspace"];
  try {
    const [described, me] = await Promise.all([client.describeOAuthRequest(request), client.me()]);
    info = described;
    ({ user, workspace } = me);
  } catch (err) {
    if (!(err instanceof MeerkoApiError)) throw err;
    if (err.status === 401) redirect(`/login?expired=1&next=${encodeURIComponent(here)}`);
    if (err.status === 403) {
      return (
        <Problem
          title="Sign in to connect apps"
          body={
            <>
              You&apos;re logged in with an API key. Apps connect through a person&apos;s sign-in (Google or an email link). On a server without either, give your
              app the key in an <code className="font-label">Authorization: Bearer mk_…</code> header instead (
              <a href="/docs/claude-code#other-ways">
                how
              </a>
              ).
            </>
          }
        />
      );
    }
    return <Problem title="Can't connect this app" body={err.message} />;
  }

  // What to ask the AI first, shown once it's allowed. The CLI connects the same way, but there's no AI to ask.
  const isCli = info.client_logo?.type === "known" && info.client_logo.app === "meerko_cli";
  const prompts = isCli ? null : firstPrompts({ icp: await client.getIcp().catch(() => null) });

  return (
    <Page email={user?.email} request={request}>
      <PostHogIdentify user={user} workspace={workspace} />
      <div className="flex items-center gap-3">
        <span className={tile}>
          <LogoMark size={32} />
        </span>
        <ArrowLeftRight aria-hidden className="size-4 text-kit-muted" />
        <AppTile name={info.client_name} logo={info.client_logo ?? null} />
      </div>

      <Decision request={request} name={info.client_name} client={agentOf(info.client_name) ?? "other"} prompts={prompts}>
      <StepHeading small title={`${info.client_name} wants to use your Meerko workspace`} />

      <div className="flex items-center gap-3 rounded-kit border border-kit-line-strong px-3.5 py-2.5">
        <span className={capsLabel}>Workspace</span>
        <span className="min-w-0 flex-1 truncate text-right text-[15px] font-semibold text-kit-text">{info.workspace}</span>
        {user && <span className="rounded-kit-sm bg-kit-soft px-2 py-0.5 font-label text-[12px] text-kit-text">{user.role}</span>}
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      <div className="flex flex-col gap-3">
        <p className={`${capsLabel} break-words`}>{info.client_name} will be able to</p>
        {abilities.map(({ icon: Icon, title, body }) => (
          <div key={title} className="flex gap-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-kit-sm border border-kit-line bg-white">
              <Icon aria-hidden className="size-3.5 text-kit-accent-ink" />
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[15px] font-semibold text-kit-text">{title}</span>
              <span className="text-[14px] leading-[1.5] text-kit-muted">{body}</span>
            </span>
          </div>
        ))}
        <p className="flex items-center gap-3 border-t border-kit-line pt-3.5 text-[14px] leading-[1.5] text-kit-text">
          <Lock aria-hidden className="mx-1.5 size-4 shrink-0 text-kit-muted" /> It can&apos;t create API keys or connect other apps.
        </p>
      </div>

      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1.5 font-label text-[12px] text-kit-muted">
        <span className="flex min-w-0 items-center gap-1.5 break-all">
          <CornerDownLeft className="size-[13px] shrink-0" /> Returns to {info.redirect_to}
        </span>
        <span className="flex items-center gap-1.5">
          <RefreshCw className="size-[13px]" /> Renews while in use
        </span>
      </div>

      </Decision>
    </Page>
  );
}
