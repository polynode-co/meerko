import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ActionNotice } from "@/components/app/action-notice";
import { AroundWorkspace } from "@/components/app/page-workspace";
import { PostHogIdentify } from "@/components/analytics/posthog-identify";
import { Sidebar } from "@/components/app/sidebar";
import { TopBar } from "@/components/app/top-bar";
import { connectAgents, connectedAis } from "@/lib/connect-agents";
import { load, mcpUrl } from "@/lib/meerko";
import { isListedServer } from "@/lib/official-listings";
import { readSidebarSize, SIDEBAR_COOKIE } from "@/lib/sidebar-state";

export const metadata: Metadata = { title: "Meerko", robots: { index: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [me, mailboxes, needsYou, credits, workspaces, apps] = await load((c) =>
    Promise.all([c.me(), c.listMailboxes(), c.repliesPage({ needsYou: true, limit: 1 }), c.getCredits(), c.listWorkspaces(), c.listConnectedApps()]),
  );
  const mailbox = mailboxes[0] ?? null;
  const size = readSidebarSize((await cookies()).get(SIDEBAR_COOKIE)?.value);

  return (
    // `light`: the kit's colours (globals.css). The Sidebar draws the one glow behind itself and the page.
    <div className="light relative isolate flex min-h-dvh flex-col bg-white font-sans text-kit-text lg:flex-row">
      <Sidebar
        workspace={me.workspace.name}
        workspaces={workspaces}
        userEmail={me.user?.email ?? null}
        mailboxNeedsReconnect={mailbox?.status === "error"}
        inboxCount={needsYou.conversations}
        agents={connectAgents(isListedServer(mcpUrl()))}
        connected={connectedAis(apps)}
        credits={credits}
        initialSize={size}
      />
      <PostHogIdentify user={me.user} workspace={me.workspace} />
      {/* data-ph-mask: leads, replies and drafts are prospects' data, so session replays show them as masked text. */}
      <main data-ph-mask className="min-w-0 flex-1">
        <TopBar />
        <AroundWorkspace id={me.workspace.id}>{children}</AroundWorkspace>
      </main>
      <ActionNotice />
    </div>
  );
}
