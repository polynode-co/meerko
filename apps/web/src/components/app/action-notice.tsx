"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { createPortal } from "react-dom";
import { Toast } from "@/components/ui/toast";
import { actions, noticeStore } from "./act";

const { returnToWorkspace } = actions;

const short = (name: string) => (name.length > 24 ? `${name.slice(0, 23).trimEnd()}…` : name);

/** Says why an action didn't go through: the connection was lost, Meerko was updated, or another tab moved to another workspace. Once per page. */
export function ActionNotice() {
  const notice = useSyncExternalStore(noticeStore.subscribe, noticeStore.get, () => null);
  const [outcome, setOutcome] = useState<{ ok: true; text: string } | { ok: false; text: string; open: string } | null>(null);
  const [returning, start] = useTransition();
  useEffect(() => {
    if (notice) setOutcome(null);
  }, [notice]);

  const close = () => (noticeStore.set(null), setOutcome(null));
  // It's about what the person was doing on that page.
  const pathname = usePathname();
  useEffect(() => close(), [pathname]);
  let toast = null;
  if (notice?.kind === "moved") {
    const { from, to } = notice;
    const back = () =>
      start(async () => {
        const res = await returnToWorkspace(from.id);
        // Lost on the way: that notice is up already.
        if (noticeStore.get()) return;
        setOutcome(res.ok ? { ok: true, text: `You're back in ${from.name}. You can save now.` } : { ok: false, text: `Couldn't go back to ${from.name}: ${res.error}`, open: to.name });
      });
    toast = (
      <Toast key="moved" tone="error" onClose={close} action={{ label: `Go back to ${short(from.name)}`, onClick: () => !returning && back() }}>
        Nothing was saved. This page is from {from.name}, but you moved to {to.name} in another tab.
      </Toast>
    );
  } else if (notice?.kind === "updated") {
    toast = (
      <Toast key="updated" tone="error" onClose={close} action={{ label: "Reload", onClick: () => window.location.reload() }}>
        Meerko was updated since you opened this page. Reload it to go on. If you wrote something here, copy it first.
      </Toast>
    );
  } else if (notice) {
    toast = (
      <Toast key="lost" tone="error" onClose={close}>
        The connection was lost. What you wrote is still here. {notice.offline ? "Check your connection and try again." : "Try again, but check first if you were sending or buying something: it may have gone through."}
      </Toast>
    );
  } else if (outcome) {
    toast = outcome.ok ? (
      <Toast key="back" onClose={close}>
        {outcome.text}
      </Toast>
    ) : (
      <Toast key="stay" tone="error" onClose={close} action={{ label: `Open ${short(outcome.open)}`, onClick: () => window.location.assign("/app") }}>
        {outcome.text}
      </Toast>
    );
  }
  if (!toast) return null;
  // Everything outside an open dialog is out of reach, so the notice goes inside it.
  const dialog = [...document.querySelectorAll("dialog[open]")].at(-1);
  return dialog ? createPortal(toast, dialog) : toast;
}
