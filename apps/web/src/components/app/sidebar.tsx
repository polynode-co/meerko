"use client";

import { ArrowRight, Bot, Inbox, LayoutDashboard, Menu, PanelLeftClose, PanelLeftOpen, Plug, Plus, Send, Settings, Sparkles, Table2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Workspace } from "@meerko/sdk";
import { AccountMenu } from "@/components/app/account-menu";
import { WorkspaceAvatar, WorkspaceSwitcher } from "@/components/app/workspace-switcher";
import { buttonClass, focusRing } from "@/components/ui/button";
import { CountBadge } from "@/components/ui/chip";
import { Drawer } from "@/components/ui/dialog";
import { Glow } from "@/components/ui/glow";
import { Dot, Ticks } from "@/components/ui/marks";
import { Tooltip } from "@/components/ui/tooltip";
import { sidebarCookie } from "@/lib/sidebar-state";

type NavItem = { href: string; label: string; icon: LucideIcon; exact?: boolean; inbox?: boolean };
const nav: { section?: string; items: NavItem[] }[] = [
  {
    items: [
      { href: "/app", label: "Overview", icon: LayoutDashboard, exact: true },
      { href: "/app/inbox", label: "Inbox", icon: Inbox, inbox: true },
    ],
  },
  {
    section: "Outbound",
    items: [
      { href: "/app/leads", label: "Leads", icon: Table2 },
      { href: "/app/sequences", label: "Sequences", icon: Send },
      { href: "/app/autopilot", label: "Autopilot", icon: Bot },
    ],
  },
  {
    section: "Workspace",
    items: [
      { href: "/app/settings", label: "Connections", icon: Plug },
      { href: "/app/workspace", label: "Settings", icon: Settings },
    ],
  },
];

export interface SidebarProps {
  workspace: string;
  workspaces: (Workspace & { current: boolean })[];
  /** Null when signed in with an API key (self-hosting). */
  userEmail: string | null;
  mailboxNeedsReconnect: boolean;
  inboxCount: number;
  /** The balance is only for the phone's top bar. */
  credits: { enabled: boolean; balance: number | null };
}

/** The sidebar's widths, its hairline included. The glow's cubes line up with that hairline. */
const WIDE = 240;
const RAIL = 65;

/** A row's words: on the rail only a screen reader gets them, and a Tooltip shows them. */
const words = (collapsed: boolean) => (collapsed ? "sr-only" : "min-w-0 flex-1 truncate");

/**
 * Everything in the sidebar, on a wide screen and in the phone's drawer. `onNavigate` runs on a click on any link.
 * `collapsed` leaves only the icons, each in the same place as in the open sidebar. `onToggle` adds the button for it.
 */
export function SidebarContent({
  workspace,
  workspaces,
  userEmail,
  mailboxNeedsReconnect,
  inboxCount,
  credits,
  at,
  collapsed = false,
  onToggle,
  onNavigate,
}: SidebarProps & { /** The page to mark, if not the open one (the kit sheet's samples). */ at?: string; collapsed?: boolean; onToggle?: () => void; onNavigate?: () => void }) {
  const open = usePathname();
  const path = at ?? open;
  const active = ({ href, exact }: NavItem) => (exact ? path === href : path === href || path.startsWith(href + "/"));
  const Panel = collapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <>
      <WorkspaceSwitcher
        workspace={workspace}
        workspaces={workspaces}
        canCreate={!!userEmail}
        warning={mailboxNeedsReconnect ? "Mailbox needs reconnecting" : null}
        collapsed={collapsed}
        onNavigate={onNavigate}
      />

      <nav
        aria-label="App"
        onClick={(e) => (e.target as HTMLElement).closest("a") && onNavigate?.()}
        className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-3.5 pt-1 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <Tooltip label={collapsed && "Connect your agent"}>
          <Link
            href="/docs/quick-start"
            className={`group relative mb-3 flex h-9 shrink-0 items-center gap-2.5 rounded-kit-sm border border-kit-line-strong bg-white pl-[3px] text-[14px] font-medium text-kit-text transition-colors hover:border-kit-text focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-kit-ink`}
          >
            <span aria-hidden className="grid size-7 shrink-0 place-items-center text-kit-accent-ink">
              <Sparkles className="size-4" />
            </span>
            <span className={words(collapsed)}>Connect your agent</span>
            {!collapsed && <ArrowRight aria-hidden className="mr-2.5 size-3.5 shrink-0 text-kit-muted transition-colors group-hover:text-kit-text" />}
          </Link>
        </Tooltip>

        {nav.map(({ section, items }) => (
          <div key={items[0].href} role={section && "group"} aria-label={section} className="shrink-0">
            {section && (
              <span aria-hidden className={`flex h-10 gap-2 pl-[13px] font-head text-[12px] tracking-[0.2px] whitespace-nowrap text-kit-text uppercase ${collapsed ? "items-center" : "items-end pb-1.5 [&>:first-child]:mb-1"}`}>
                {collapsed ? (
                  <span className="-ml-[9px] h-px w-7 bg-kit-line-strong" />
                ) : (
                  <>
                    <Dot size={10} />
                    {section}
                  </>
                )}
              </span>
            )}
            <ul>
              {items.map((item) => {
                const on = active(item);
                const count = item.inbox ? inboxCount : 0;
                const Icon = item.icon;
                return (
                  <li key={item.href} className={`border-t first:border-transparent ${collapsed ? "border-transparent" : "border-kit-line-soft"}`}>
                    <Tooltip label={collapsed && (count > 0 ? `${item.label} · ${count}` : item.label)}>
                      <Link
                        href={item.href}
                        aria-current={on ? "page" : undefined}
                        className={`group relative flex h-9 items-center gap-2.5 pl-1 text-[14px] text-kit-text transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-kit-ink ${on ? "bg-kit-soft font-semibold" : "hover:bg-kit-nav-hover"}`}
                      >
                        {on && <Ticks />}
                        <span aria-hidden className={`relative grid size-7 shrink-0 place-items-center transition-colors ${on ? "bg-kit-accent text-kit-ink" : "text-kit-muted group-hover:text-kit-text"}`}>
                          <Icon className="size-4" />
                          {collapsed && count > 0 && (
                            <span className={`absolute -top-1 ${count > 9 ? "-right-4" : "-right-2"} flex rounded-full ring-2 ring-white`}>
                              <CountBadge>{count > 99 ? "99+" : count}</CountBadge>
                            </span>
                          )}
                        </span>
                        <span className={words(collapsed)}>{item.label}</span>
                        {count > 0 && (
                          <span className={collapsed ? "sr-only" : "mr-2.5 flex"}>
                            <CountBadge>{count}</CountBadge>
                          </span>
                        )}
                      </Link>
                    </Tooltip>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="flex shrink-0 flex-col gap-1 border-t border-kit-line-soft px-3.5 py-2">
        {onToggle && (
          <Tooltip label={<ToggleHint label={toggleLabel} />}>
            <button
              type="button"
              onClick={onToggle}
              aria-label={toggleLabel}
              aria-keyshortcuts="Meta+B Control+B"
              className={`flex h-8 w-full items-center gap-2.5 rounded-kit-sm pl-1 text-left text-[13px] text-kit-muted transition-colors hover:bg-kit-nav-hover hover:text-kit-text ${focusRing}`}
            >
              <span aria-hidden className="grid size-7 shrink-0 place-items-center">
                <Panel className="size-4" />
              </span>
              {!collapsed && <span className="truncate">Collapse</span>}
            </button>
          </Tooltip>
        )}
        <AccountMenu email={userEmail} plan={credits.enabled} collapsed={collapsed} onNavigate={onNavigate} />
      </div>
    </>
  );
}

/** Only ever drawn in the browser, on hover or focus, so it can ask which keyboard this is. */
function ToggleHint({ label }: { label: string }) {
  return (
    <>
      {label} <span className="ml-1 font-label text-[12px] text-[#fafafa]/75">{/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘B" : "Ctrl B"}</span>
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

/** Somewhere Cmd/Ctrl + B belongs to the text being written. */
const TYPING = "input:not([type=checkbox], [type=radio], [type=button], [type=submit]), textarea, select, [contenteditable]:not([contenteditable=false])";

// The choice made on this page. Coming back to the app can bring an older copy of the layout from the browser's cache.
let chosen: boolean | undefined;

/** Whether the sidebar is collapsed: `initial` from the cookie, then the button or Cmd/Ctrl + B, saved for the next load. */
function useCollapsed(initial: boolean) {
  const [collapsed, setCollapsed] = useState(chosen ?? initial);
  const toggle = () => {
    chosen = !collapsed;
    setCollapsed(chosen);
    document.cookie = sidebarCookie(chosen);
  };
  const latest = useRef(toggle);
  useEffect(() => {
    latest.current = toggle;
  });
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "b" || e.metaKey === e.ctrlKey || e.shiftKey || e.altKey || e.repeat || e.defaultPrevented) return;
      // Nothing collapses on a phone, or behind a dialog.
      if ((e.target as Element).closest?.(TYPING) || !window.matchMedia("(min-width: 64rem)").matches || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      latest.current();
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, []);
  return [collapsed, toggle] as const;
}

/** The app's sidebar with the glow it shares with the page: they move together when it collapses. */
export function Sidebar({ initialCollapsed, ...props }: SidebarProps & { initialCollapsed: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [collapsed, toggle] = useCollapsed(initialCollapsed);
  const current = props.workspaces.find((w) => w.current)?.id;
  // Close the drawer after navigating, by a link or by the browser's back button, and after changing workspace.
  useEffect(() => setOpen(false), [path, current]);

  return (
    <>
      <Glow edgeAt={collapsed ? RAIL : WIDE} />
      <PhoneBar {...props} onMenu={() => setOpen(true)} />
      {open && (
        <Drawer label="Menu" onClose={() => setOpen(false)}>
          <Glow className="!h-[340px]" />
          <SidebarContent {...props} onNavigate={() => setOpen(false)} />
        </Drawer>
      )}
      <aside
        style={{ width: collapsed ? RAIL : WIDE }}
        className="sticky top-0 z-10 hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-kit-line-soft transition-[width] duration-150 ease-out motion-reduce:transition-none lg:flex"
      >
        <SidebarContent {...props} collapsed={collapsed} onToggle={toggle} />
      </aside>
    </>
  );
}
