"use client";

import { BookOpen, ChevronsUpDown, CreditCard, KeyRound, LogOut } from "lucide-react";
import posthog from "posthog-js";
import { useTransition } from "react";
import { actions } from "@/components/app/act";
import { Menu, MenuDivider, MenuItem } from "@/components/ui/menu";
import { forgetSequenceDrafts } from "@/lib/sequence-draft";

const { logout } = actions;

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

/** The sidebar's last row: who is signed in, opening into a menu with their plan, the docs and signing out. */
export function AccountMenu({
  email,
  plan,
  collapsed = false,
  onNavigate,
}: {
  /** Null when signed in with an API key (self-hosting). */
  email: string | null;
  /** Whether this install has credits. */
  plan: boolean;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const [leaving, start] = useTransition();
  const who = email ?? "API key";
  const signOut = () => {
    // Before the action, so whoever signs in next on this browser isn't merged into this person.
    signOutOfPostHog();
    forgetSequenceDrafts();
    start(() => logout());
  };
  return (
    <Menu
      label={`Account: ${who}`}
      menuLabel="Account"
      title={collapsed ? undefined : who}
      tip={collapsed && who}
      busy={leaving}
      side={collapsed ? "right" : "top"}
      align={collapsed ? "end" : "start"}
      width="w-60"
      look={`group flex h-10 w-full items-center gap-2.5 rounded-kit-sm pl-1 text-left transition-colors hover:bg-kit-nav-hover aria-expanded:bg-kit-nav-hover aria-busy:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-kit-ink ${collapsed ? "" : "pr-1.5"}`}
      trigger={
        <>
          <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full border border-kit-line-strong bg-white text-[13px] font-semibold text-kit-text">
            {email ? email.charAt(0).toUpperCase() : <KeyRound className="size-3.5" />}
          </span>
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1 truncate text-[13px] text-kit-text">{who}</span>
              <ChevronsUpDown aria-hidden className="-ml-1 size-3.5 shrink-0 text-kit-muted group-hover:text-kit-text" />
            </>
          )}
        </>
      }
    >
      <span role="presentation" className="px-3 pt-1.5 pb-2 text-[13px] leading-[1.4] break-words text-kit-muted">
        {email ?? "Signed in with an API key"}
      </span>
      {plan && (
        <MenuItem icon={<CreditCard aria-hidden />} href="/app/settings#billing" onClick={onNavigate}>
          Plan &amp; credits
        </MenuItem>
      )}
      <MenuItem icon={<BookOpen aria-hidden />} href="/docs" onClick={onNavigate}>
        Docs
      </MenuItem>
      <MenuDivider />
      <MenuItem icon={<LogOut aria-hidden />} onClick={signOut}>
        Sign out
      </MenuItem>
    </Menu>
  );
}
