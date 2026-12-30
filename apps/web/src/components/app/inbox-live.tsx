"use client";

import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { View } from "@/lib/inbox-views";
import { pageWorkspace } from "./act";

const CHECK_MS = 15_000;

/**
 * Keeps an open Inbox up to date. It asks whether anything changed and refreshes only then, so a check that fails
 * leaves the page, and the answer being written, alone. So does one made after another tab switched workspace.
 */
export function InboxLive({ view, stamp }: { view: View; stamp: string }) {
  const router = useRouter();

  useEffect(() => {
    let stopped = false;
    const check = async () => {
      if (document.hidden) return;
      const res = await fetch(`/app/inbox/latest?${new URLSearchParams({ view, workspace: pageWorkspace().id })}`, { cache: "no-store", redirect: "error" }).catch(() => null);
      const latest = res?.ok ? ((await res.json().catch(() => null)) as { stamp: string } | null) : null;
      if (!stopped && latest && latest.stamp !== stamp) router.refresh();
    };
    const id = setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router, view, stamp]);

  return null;
}

/** Under the list, while there are older conversations. */
export function LoadOlder({ href }: { href: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex justify-center px-4 py-3.5">
      <Button size="sm" loading={pending} onClick={() => start(() => router.replace(href, { scroll: false }))}>
        {pending ? "Loading…" : "Load older conversations"}
      </Button>
    </div>
  );
}
