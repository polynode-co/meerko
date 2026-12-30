import { Plug } from "lucide-react";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { StatusChip, type Status } from "@/components/ui/chip";

/** The red box for a mailbox Meerko lost access to, or paused, with the way back as the screen's main action. */
export function MailboxAlert({ title, children, action, status = "needs reconnecting" }: { title?: ReactNode; children: ReactNode; action: string; status?: Status }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-3 rounded-kit-lg border border-kit-danger bg-kit-danger-soft px-4 py-3">
      {/* On its own tint the chip would disappear, so it's white here. */}
      <span className="[&>span]:bg-white">
        <StatusChip status={status} />
      </span>
      <div className="min-w-0 flex-1 basis-72 text-[14px] leading-5 break-words text-kit-text">
        {title && <p className="font-semibold">{title}</p>}
        <p>{children}</p>
      </div>
      <span className="w-full sm:w-auto">
        <ButtonLink href="/app/settings#mailboxes" variant="primary" icon={<Plug aria-hidden />} marked full>
          {action}
        </ButtonLink>
      </span>
    </div>
  );
}
