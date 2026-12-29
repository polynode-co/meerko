import type { Metadata } from "next";
import { PostHogIdentify } from "@/components/analytics/posthog-identify";
import { Sidebar } from "@/components/app/sidebar";
import { TopBar } from "@/components/app/top-bar";
import { Glow } from "@/components/ui/glow";
import { needYouCount } from "@/lib/inbox";
import { load } from "@/lib/meerko";

export const metadata: Metadata = { title: "Meerko", robots: { index: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [me, mailboxes, replies, credits, workspaces] = await load((c) =>
    Promise.all([c.me(), c.listMailboxes(), c.listReplies({ needsYou: true, limit: 100 }), c.getCredits(), c.listWorkspaces()]),
  );
  const mailbox = mailboxes[0] ?? null;

  return (
    // `light`: the kit's colours (globals.css). One glow runs behind the sidebar and the page, a cube edge on their line.
    <div className="light relative isolate flex min-h-dvh flex-col bg-white font-sans text-kit-text lg:flex-row">
      <Glow edgeAt={240} />
      <Sidebar
        workspace={me.workspace.name}
        workspaces={workspaces}
        userEmail={me.user?.email ?? null}
        mailboxNeedsReconnect={mailbox?.status === "error"}
        inboxCount={needYouCount(replies)}
        credits={credits}
      />
      <PostHogIdentify user={me.user} workspace={me.workspace} />
      {/* data-ph-mask: leads, replies and drafts are prospects' data, so session replays show them as masked text. */}
      <main data-ph-mask className="min-w-0 flex-1">
        <TopBar />
        {children}
      </main>
    </div>
  );
}
