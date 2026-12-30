"use client";

import { Mail, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import type { Mailbox } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { BrandLogo } from "@/components/ui/brand";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog, DialogBody, DialogFoot } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { mailLogo } from "@/lib/connection-logos";

const { disconnectMailbox } = actions;

/** Removes a mailbox after a confirmation dialog. Refused while it's a sequence's only sender. */
export function DisconnectMailbox({ mailbox, limit }: { mailbox: Pick<Mailbox, "id" | "email" | "provider" | "servers">; /** Shown beside the address, e.g. "40/day". */ limit?: string }) {
  const { id: mailboxId, email } = mailbox;
  const logo = mailLogo(mailbox, email);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const close = () => (setConfirming(false), setError(undefined));

  return (
    <>
      <IconButton label={`Disconnect ${email}`} icon={<Trash2 />} onClick={() => setConfirming(true)} />
      {confirming && (
        <Dialog title={`Disconnect ${email}?`} onClose={close} width={480}>
          <DialogBody>
            <p>Meerko stops sending from it and checking it for replies.</p>
            <div className="flex items-center gap-3 rounded-kit border border-kit-line bg-kit-head px-3 py-2.5 text-[14px]">
              {logo.brand ? <BrandLogo {...logo} brand={logo.brand} /> : <Mail aria-hidden className="size-4 shrink-0" />}
              <span className="min-w-0 flex-1 truncate font-medium text-kit-text">{email}</span>
              {limit && <span className="text-[13px]">{limit}</span>}
            </div>
            {error && <Notice tone="error">{error}</Notice>}
          </DialogBody>
          <DialogFoot>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            {!error && (
              <Button
                variant="danger"
                loading={pending}
                onClick={() =>
                  start(async () => {
                    const res = await disconnectMailbox(mailboxId);
                    if (!res.ok) setError(res.error);
                  })
                }
              >
                {pending ? "Disconnecting…" : "Disconnect"}
              </Button>
            )}
          </DialogFoot>
        </Dialog>
      )}
    </>
  );
}
