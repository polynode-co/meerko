"use client";

import { Mail } from "lucide-react";
import posthog from "posthog-js";
import { useState } from "react";
import { ConnectForm } from "@/components/app/mailbox-connect";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Toast } from "@/components/ui/toast";

type Options = { oauth: boolean; outlook: boolean };

/**
 * On top of every page of the app while the workspace has leads and no mailbox to email them from (#358). `connect`
 * is what the Connect mailbox dialog offers on this server, or null when there's nothing to ask for.
 *
 * A page that asks for the mailbox itself puts `data-asks-mailbox` on that part, and the strip hides (CSS, so it
 * never flashes): the layout around the page can't know what the page shows.
 *
 * Analytics: `mailbox_strip_clicked`. Connecting through Settings sends no such event.
 */
export function MailboxStrip({ connect }: { connect: Options | null }) {
  // Kept apart from `connect`, which goes away as soon as a mailbox is connected: the dialog still has its outcome to say.
  const [open, setOpen] = useState<Options | null>(null);
  const [done, setDone] = useState<string>();

  return (
    <>
      {connect && (
        <div data-mailbox-strip className="mx-auto w-full max-w-[1280px] px-4 pt-4 group-has-data-asks-mailbox/main:hidden sm:px-8 lg:pt-1">
          <Notice
            icon={Mail}
            title="Connect your mailbox"
            action={
              <Button
                variant="filled"
                size="sm"
                onClick={() => {
                  if (posthog.__loaded) posthog.capture("mailbox_strip_clicked");
                  setDone(undefined);
                  setOpen(connect);
                }}
              >
                Connect mailbox
              </Button>
            }
          >
            Meerko emails your leads from your own inbox, so nothing can be sent until you connect it.
          </Notice>
        </div>
      )}
      {open && <ConnectForm {...open} onCancel={() => setOpen(null)} onDone={(message) => (setOpen(null), setDone(message))} />}
      {done && (
        <Toast seconds={10} onClose={() => setDone(undefined)}>
          {done}
        </Toast>
      )}
    </>
  );
}
