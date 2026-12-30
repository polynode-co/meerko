"use client";

import { useState, useTransition } from "react";
import type { ApprovalMode, SendingMode } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { Outcome, rowSub, rows, rowTitle, Section } from "@/app/app/settings/parts";
import { Segmented } from "@/components/ui/tabs";

const { setSendingMode } = actions;

const CHOICES: { key: keyof SendingMode; label: string; approve: string; auto: string }[] = [
  { key: "sequence_emails", label: "Sequence emails", approve: "Approve each one", auto: "Send on schedule" },
  { key: "reply_drafts", label: "Answers to replies", approve: "Approve each draft", auto: "Send as soon as drafted" },
];

/** Whether a person approves every email first (the default) or Meerko sends on its own, chosen once at setup. */
export function SendingModeCard({ mode, canManage }: { mode: SendingMode; canManage: boolean }) {
  const [current, setCurrent] = useState(mode);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const choose = (key: keyof SendingMode, value: ApprovalMode) =>
    start(async () => {
      const res = await setSendingMode({ [key]: value });
      if (res.ok) setCurrent((m) => ({ ...m, [key]: value }));
      setError(res.ok ? undefined : res.error);
    });
  const modes = new Set(CHOICES.map((c) => current[c.key]));

  return (
    <Section
      id="sending-mode"
      title="Sending"
      note={
        modes.size > 1
          ? current.sequence_emails === "approve"
            ? "You approve sequence emails · answers send on their own"
            : "Sequence emails send on their own · you approve answers"
          : modes.has("approve")
            ? "You approve every email"
            : "Sends on its own"
      }
    >
      <div className={rows}>
        {CHOICES.map((c) => (
          <div key={c.key} className="flex flex-col justify-between gap-x-4 gap-y-2 @min-[540px]:flex-row @min-[540px]:items-center">
            <span className={rowTitle}>{c.label}</span>
            <Segmented
              stack
              name={c.key}
              label={c.label}
              disabled={!canManage || pending}
              value={current[c.key]}
              onChange={(v) => choose(c.key, v as ApprovalMode)}
              options={[
                { value: "approve", label: c.approve },
                { value: "auto", label: c.auto },
              ]}
            />
          </div>
        ))}
      </div>
      {!canManage && <p className={rowSub}>Sign in to the dashboard to change this.</p>}
      {error && <Outcome ok={false}>{error}</Outcome>}
    </Section>
  );
}
