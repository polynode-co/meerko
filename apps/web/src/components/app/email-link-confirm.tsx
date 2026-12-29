"use client";

import { LogIn } from "lucide-react";
import { useActionState } from "react";
import { redeemEmailLink } from "@/app/login/actions";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

/** The one button on the sign-in link's page; any device works, not only the one that asked for the link. */
export function EmailLinkConfirm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(redeemEmailLink, null);
  const error = state && "error" in state ? state.error : null;
  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="token" value={token} />
      {error && (
        <Notice
          tone="error"
          action={
            <a href="/login" className="underline-offset-4 hover:underline">
              Back to sign in
            </a>
          }
        >
          {error}
        </Notice>
      )}
      <Button type="submit" variant="primary" marked full loading={pending} icon={<LogIn aria-hidden />}>
        {pending ? "Signing in…" : "Sign in to Meerko"}
      </Button>
    </form>
  );
}
