"use client";

import { Bot, Inbox, LayoutDashboard, LogOut, Menu, Plug, Plus, Send, Settings, Sparkles, Table2 } from "lucide-react";
import Link from "next/link";
import posthog from "posthog-js";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "@/app/app/actions";
import type { Workspace } from "@meerko/sdk";
import { WorkspaceAvatar, WorkspaceSwitcher } from "@/components/app/workspace-switcher";
import { buttonClass, focusRing } from "@/components/ui/button";
import { capsLabel } from "@/components/ui/card";
import { CountBadge } from "@/components/ui/chip";
import { Drawer } from "@/components/ui/dialog";
import { Glow } from "@/components/ui/glow";
import { CreditsMeter } from "@/components/ui/meters";

/**
 * Forget the signed-in person, keep the visitor's cookie answer. reset() also clears the stored answer, which drops
 * an accepted visitor back to cookieless and makes the banner ask again (seen on Antwork with the same posthog-js);
 * signing out isn't a cookie answer, so it goes straight back. reset() clears `app_user_id` with the other super
 * properties. The internal-browser flag lives outside PostHog (lib/internal-visitor.ts) and stays.
 */
function signOutOfPostHog() {
  if (!posthog.__loaded) return;
  const consent = posthog.get_explicit_consent_status();
  posthog.reset();
  if (consent === "granted") posthog.opt_in_capturing({ captureEventName: false });
  else if (consent === "denied") posthog.opt_out_capturing();
}

const nav = [
  { href: "/app", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/app/inbox", label: "Inbox", icon: Inbox, badge: "inbox" as const },
  { section: "Outbound" },
  { href: "/app/leads", label: "Leads", icon: Table2 },
  { href: "/app/sequences", label: "Sequences", icon: Send },
  { href: "/app/autopilot", label: "Autopilot", icon: Bot },
  { section: "Workspace" },
  { href: "/app/settings", label: "Connections", icon: Plug },
  { href: "/app/workspace", label: "Settings", icon: Settings },
] as const;

export interface SidebarProps {
  workspace: string;
  workspaces: (Workspace & { current: boolean })[];
  /** Null when signed in with an API key (self-hosting). */
  userEmail: string | null;
  mailboxNeedsReconnect: boolean;
  inboxCount: number;
  credits: { enabled: boolean; balance: number | null };
}

/** Everything in the sidebar, on a wide screen and in the phone's drawer. `onNavigate` runs on a click on any link. */
export function SidebarContent({ workspace, workspaces, userEmail, mailboxNeedsReconnect, inboxCount, credits, onNavigate }: SidebarProps & { onNavigate?: () => void }) {
  const path = usePathname();
  const active = (href: string, exact?: boolean) => (exact ? path === href : path === href || path.startsWith(href + "/"));

  return (
    <>
      <WorkspaceSwitcher workspace={workspace} workspaces={workspaces} canCreate={!!userEmail} warning={mailboxNeedsReconnect ? "Mailbox needs reconnecting" : null} />

      <nav aria-label="App" onClick={(e) => (e.target as HTMLElement).closest("a") && onNavigate?.()} className="flex flex-1 flex-col gap-0.5 px-3 py-2.5">
        <Link
          href="/docs/quick-start"
          className={`mb-2 flex h-[34px] shrink-0 items-center gap-2 rounded-kit-sm border border-kit-line-soft px-2.5 text-[13px] text-kit-text transition-colors hover:border-kit-line-strong hover:bg-white/60 ${focusRing}`}
        >
          <Sparkles aria-hidden className="size-3.5 text-kit-accent-ink" />
          <span className="flex-1">Connect your agent</span>
          <span className="font-label text-[11px] text-kit-muted">MCP</span>
        </Link>
        {nav.map((n) => {
          if ("section" in n)
            return (
              <span key={n.section} className={`px-2.5 pt-3.5 pb-1 ${capsLabel}`}>
                {n.section}
              </span>
            );
          const on = active(n.href, "exact" in n ? n.exact : false);
          const badge = "badge" in n ? inboxCount : 0;
          const Icon = n.icon;
          return (
            <Link
              key={n.href}
              href={n.href}
              aria-current={on ? "page" : undefined}
              className={`flex h-[34px] shrink-0 items-center gap-2.5 rounded-kit-sm px-2.5 text-[14px] text-kit-text transition-colors ${focusRing} ${on ? "bg-kit-nav-active font-semibold" : "hover:bg-kit-nav-hover"}`}
            >
              <Icon aria-hidden className={`size-4 shrink-0 ${on ? "text-kit-accent-ink" : "text-kit-muted"}`} />
              <span className="flex-1">{n.label}</span>
              {badge > 0 && <CountBadge>{badge}</CountBadge>}
            </Link>
          );
        })}
      </nav>

      <div className="flex shrink-0 flex-col gap-2.5 p-3">
        <div onClick={onNavigate}>
          <CreditsMeter balance={credits.enabled ? (credits.balance ?? 0) : null} href="/app/workspace#billing" />
        </div>
        <div className="flex items-center justify-between gap-2 pl-1">
          <span className="truncate font-label text-[12px] text-kit-muted" title={userEmail ?? undefined}>
            {userEmail ?? "API key"}
          </span>
          {/* reset() so whoever signs in next on this browser isn't merged into this person. */}
          <form action={logout} onSubmit={signOutOfPostHog}>
            <button aria-label="Sign out" title="Sign out" className={`grid size-7 place-items-center rounded-kit-sm text-kit-muted transition-colors hover:bg-kit-soft hover:text-kit-text ${focusRing}`}>
              <LogOut aria-hidden className="size-[15px]" />
            </button>
          </form>
        </div>
      </div>
    </>
  );
}

/** Below `lg`: the menu button, the workspace, its credits and Find leads. The menu opens the sidebar as a drawer. */
function PhoneBar({ workspace, inboxCount, credits, onMenu }: SidebarProps & { onMenu: () => void }) {
  // Clear over the glow at the top of the page, white once content scrolls under it.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 4);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);
  return (
    <div className={`sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2.5 border-b px-4 transition-colors lg:hidden ${scrolled ? "border-kit-line bg-white" : "border-transparent"}`}>
      <button
        type="button"
        onClick={onMenu}
        aria-haspopup="dialog"
        aria-label={inboxCount > 0 ? `Open menu, ${inboxCount} in your inbox` : "Open menu"}
        className={`relative grid size-9 shrink-0 place-items-center rounded-kit border border-kit-line-soft text-kit-text ${focusRing}`}
      >
        <Menu aria-hidden className="size-[18px]" />
        {inboxCount > 0 && (
          <span className="absolute -top-2 -right-2 flex">
            <CountBadge>{inboxCount}</CountBadge>
          </span>
        )}
      </button>
      <Link href="/app" className={`flex min-w-0 flex-1 items-center gap-2 rounded-sm ${focusRing}`}>
        <WorkspaceAvatar name={workspace} size={24} />
        <span className="truncate text-[15px] font-semibold text-kit-text">{workspace}</span>
      </Link>
      {credits.enabled && (
        <Link href="/app/workspace#billing" className={`flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-kit-line bg-white px-2.5 text-[12px] text-kit-muted ${focusRing}`}>
          <span className="font-label font-medium text-kit-text">{(credits.balance ?? 0).toLocaleString("en")}</span> credits
        </Link>
      )}
      <Link href="/app/leads/find" aria-label="Find leads" title="Find leads" className={`${buttonClass("secondary")} !size-9 !px-0`}>
        <Plus aria-hidden />
      </Link>
    </div>
  );
}

export function Sidebar(props: SidebarProps) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  // Close the drawer after navigating, by a link or by the browser's back button.
  useEffect(() => setOpen(false), [path]);

  return (
    <>
      <PhoneBar {...props} onMenu={() => setOpen(true)} />
      {open && (
        <Drawer label="Menu" onClose={() => setOpen(false)}>
          <Glow className="!h-[340px]" />
          <SidebarContent {...props} onNavigate={() => setOpen(false)} />
        </Drawer>
      )}
      <aside className="sticky top-0 z-10 hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto border-r border-kit-line-soft lg:flex">
        <SidebarContent {...props} />
      </aside>
    </>
  );
}
