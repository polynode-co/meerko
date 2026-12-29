"use client";

import { Pause, Play } from "lucide-react";
import { useState, useTransition } from "react";
import { setSequenceRunning } from "@/app/app/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogFoot } from "@/components/ui/dialog";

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
      {error && (
        <span role="alert" className="max-w-xs text-[13px] text-kit-danger">
          {error}
        </span>
      )}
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
        <Dialog title={`${verb}?`} onClose={() => setAsking(false)} width={440}>
          <DialogBody>Emails go to real people from your mailbox, within the send window.</DialogBody>
          <DialogFoot>
            <Button variant="ghost" onClick={() => setAsking(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setAsking(false);
                toggle();
              }}
            >
              {verb}
            </Button>
          </DialogFoot>
        </Dialog>
      )}
    </div>
  );
}
