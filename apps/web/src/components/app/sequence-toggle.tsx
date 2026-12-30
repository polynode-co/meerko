"use client";

import { Pause, Play } from "lucide-react";
import { useState, useTransition } from "react";
import { actions } from "@/components/app/act";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Outcome } from "@/components/ui/notice";

const { setSequenceRunning } = actions;

/** Start (or resume) and pause. Starting sends real emails, so it asks for confirmation. */
export function SequenceToggle({ id, status }: { id: string; status: "draft" | "active" | "paused" }) {
  const [pending, start] = useTransition();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = status === "active";
  const verb = status === "draft" ? "Start sending" : "Resume sending";
  const toggle = () =>
    start(async () => {
      const res = await setSequenceRunning(id, !running);
      setError(res.ok ? null : res.error);
    });
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-2 max-sm:flex-1">
      {error && <Outcome className="max-w-xs">{error}</Outcome>}
      {running ? (
        <Button icon={<Pause aria-hidden />} loading={pending} onClick={toggle}>
          {pending ? "Saving…" : "Pause sending"}
        </Button>
      ) : (
        <span className="w-full sm:w-auto">
          <Button variant="primary" icon={<Play aria-hidden />} marked full loading={pending} onClick={() => setAsking(true)}>
            {pending ? "Saving…" : verb}
          </Button>
        </span>
      )}
      {asking && (
        <ConfirmDialog title={`${verb}?`} confirm={verb} variant="primary" onClose={() => setAsking(false)} onConfirm={toggle}>
          Emails go to real people from your mailbox, within the send window.
        </ConfirmDialog>
      )}
    </div>
  );
}
