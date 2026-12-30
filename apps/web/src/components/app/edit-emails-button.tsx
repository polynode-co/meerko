"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { actions } from "@/components/app/act";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Outcome } from "@/components/ui/notice";

const { setSequenceRunning } = actions;

/** Opens the sequence's emails to change them. One that is sending has to be paused first, so it offers to. */
export function EditEmailsButton({ sequenceId, running }: { sequenceId: string; running: boolean }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const href = `/app/sequences/${sequenceId}/edit`;
  if (!running) {
    return (
      <ButtonLink href={href} size="sm" icon={<Pencil aria-hidden />}>
        Edit emails
      </ButtonLink>
    );
  }
  return (
    <>
      {error && <Outcome>{error}</Outcome>}
      <Button size="sm" icon={<Pencil aria-hidden />} loading={pending} onClick={() => setAsking(true)}>
        {pending ? "Pausing…" : "Edit emails"}
      </Button>
      {asking && (
        <ConfirmDialog
          title="Pause sending first?"
          confirm="Pause and edit"
          variant="primary"
          onClose={() => setAsking(false)}
          onConfirm={() =>
            start(async () => {
              const res = await setSequenceRunning(sequenceId, false);
              if (res.ok) router.push(href);
              else setError(res.error);
            })
          }
        >
          This sequence is sending, and its emails can only change while it’s paused. Nothing goes out until you resume it.
        </ConfirmDialog>
      )}
    </>
  );
}
