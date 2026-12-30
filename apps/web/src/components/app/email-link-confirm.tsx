"use client";

import { LogIn } from "lucide-react";
import { useActionState } from "react";
import { redeemEmailLink } from "@/app/login/actions";
import { orLost } from "@/components/app/act";
import { ActionNotice } from "@/components/app/action-notice";
import { Button, focusRing } from "@/components/ui/button";
import { Callout } from "@/components/ui/notice";

const redeem = orLost(redeemEmailLink);

/** The one button on the sign-in link's page; any device works, not only the one that asked for the link. */
export function EmailLinkConfirm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(redeem, null);
  const error = state && "error" in state ? state.error : null;
  return (
    <form action={action} className="flex flex-col gap-5">
      <ActionNotice />
      <input type="hidden" name="token" value={token} />
      {error && (
        <Callout tone="error" title={error}>
          <a href="/login" className={`rounded-sm font-medium text-kit-text underline-offset-4 hover:underline ${focusRing}`}>
            Back to sign in
          </a>
        </Callout>
      )}
      <Button type="submit" variant="primary" marked full loading={pending} icon={<LogIn aria-hidden />}>
        {pending ? "Signing in…" : "Sign in to Meerko"}
      </Button>
    </form>
  );
}
