"use client";

import { useState, useTransition } from "react";
import { actions } from "@/components/app/act";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogFoot } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";

const { resumeMailbox } = actions;

/** Lifts the hold Meerko put on a mailbox (too many bounces or spam rejections), after a confirmation dialog. */
export function ResumeMailbox({ mailboxId, email }: { mailboxId: string; email: string }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const close = () => (setConfirming(false), setError(undefined));

  return (
    <>
      <Button size="sm" variant="filled" onClick={() => setConfirming(true)}>
        Resume sending
      </Button>
      {confirming && (
        <Dialog title={`Resume ${email}?`} onClose={close} width={480}>
          <DialogBody>
            <p>Fix what caused the hold first, or it will be held again.</p>
            {error && <Notice tone="error">{error}</Notice>}
          </DialogBody>
          <DialogFoot>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            {!error && (
              <Button
                variant="primary"
                loading={pending}
                onClick={() =>
                  start(async () => {
                    const res = await resumeMailbox(mailboxId);
                    if (!res.ok) setError(res.error);
                  })
                }
              >
                {pending ? "Resuming…" : "Resume sending"}
              </Button>
            )}
          </DialogFoot>
        </Dialog>
      )}
    </>
  );
}
