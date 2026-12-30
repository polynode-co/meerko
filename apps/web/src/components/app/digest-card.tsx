"use client";

import { useState, useTransition } from "react";
import { actions } from "@/components/app/act";
import { Outcome, rowSub, rowTitle } from "@/app/app/settings/parts";
import { Toggle } from "@/components/ui/choice";

const { setDigest } = actions;

/**
 * The owner's daily email of replies waiting: on by default, turned off here or from the email's own link. Rendered as
 * a block inside the Notifications card.
 */
export function DigestCard({ enabled, lastSentAt }: { enabled: boolean; lastSentAt: string | null }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const toggle = () =>
    start(async () => {
      const res = await setDigest(!enabled);
      setError(res.ok ? undefined : res.error);
    });

  return (
    <div id="digest" className="flex scroll-mt-6 items-center gap-4 border-b border-kit-line px-[18px] py-3.5 last:border-0">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={rowTitle}>Daily digest</span>
        <span className={rowSub}>
          replies waiting, each morning{lastSentAt ? ` · last sent ${new Date(lastSentAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}
        </span>
        {error && <Outcome ok={false}>{error}</Outcome>}
      </span>
      <Toggle on={enabled} onClick={toggle} disabled={pending} label={enabled ? "Turn the daily digest off" : "Turn the daily digest on"}>
        {enabled ? "On" : "Off"}
      </Toggle>
    </div>
  );
}
