"use client";

import { ArrowRight } from "lucide-react";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { FirstPrompts } from "@/components/app/first-prompts";
import { Button } from "@/components/ui/button";
import { StepHeading } from "@/components/ui/heading";
import type { AgentChoice } from "@/lib/onboarding-flow";
import { actions } from "@/components/app/act";

const { decide, switchAccount } = actions;

/**
 * How long the prompts stay up before the browser goes back to the app by itself. The app only finishes connecting
 * once the browser is back, and some give up waiting, so nobody is held here: this must stay well under the
 * authorization code's 10 minutes (CODE_TTL_MS in packages/core/src/oauth.ts).
 */
const RETURN_AFTER_S = 20;

/**
 * Allow or Cancel, and what follows Allow: what to ask the AI first, then back to it. `children` is the request being
 * decided, replaced once it's allowed. Without `prompts` (the Meerko CLI, which isn't an AI) Allow goes straight back.
 */
export function Decision({ request, name, client, prompts, children }: { request: string; name: string; client: AgentChoice; prompts: string[] | null; children: ReactNode }) {
  const [allowed, act, pending] = useActionState(decide, null);
  if (allowed && "to" in allowed && prompts) return <Allowed to={allowed.to} name={name} client={client} prompts={prompts} />;
  return (
    <>
      {children}
      <form action={act} className="grid grid-cols-2 items-center gap-2">
        <input type="hidden" name="request" value={request} />
        {prompts && <input type="hidden" name="prompts" value="1" />}
        <Button type="submit" name="decision" value="allow" disabled={pending} variant="primary" marked full trailing={<ArrowRight aria-hidden />}>
          Allow access
        </Button>
        <Button type="submit" name="decision" value="deny" disabled={pending} full>
          Cancel
        </Button>
      </form>
      <p className="text-[14px] leading-[1.55] text-kit-muted">
        Only allow apps you started connecting yourself. Disconnect any time in{" "}
        <a href="/app/settings#agent" className="font-medium text-kit-text underline underline-offset-4">
          Connections → Your agent
        </a>
        .
      </p>
    </>
  );
}

/** "Not you?": signs in again as someone else. */
export function SwitchAccount({ email, request }: { email: string; request: string }) {
  return (
    <form action={switchAccount} className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[14px] text-kit-muted">
      <span className="min-w-0 break-words">Signed in as {email}</span>
      <span aria-hidden>·</span>
      <input type="hidden" name="request" value={request} />
      <button className="font-medium text-kit-text underline-offset-4 hover:underline">Not you?</button>
    </form>
  );
}

function Allowed({ to, name, client, prompts }: { to: string; name: string; client: AgentChoice; prompts: string[] }) {
  const [left, setLeft] = useState(RETURN_AFTER_S);
  const [paused, setPaused] = useState(false);
  const counting = !paused && left > 0;

  // `to` carries the one-time code, so it's never put in a link's href, where analytics could record it.
  const back = () => {
    setPaused(true);
    window.location.assign(to);
  };

  useEffect(() => {
    if (!counting) return;
    const id = setTimeout(() => {
      setLeft(left - 1);
      if (left === 1) window.location.assign(to);
    }, 1000);
    return () => clearTimeout(id);
  }, [counting, left, to]);

  return (
    <>
      <div role="status">
        <StepHeading small title="Access allowed. One step left" sub={`Copy a prompt, then go back to ${name} to finish connecting and paste it there.`} />
      </div>
      <FirstPrompts name={name} client={client} prompts={prompts} location="oauth_consent" />
      <Button variant="primary" marked full onClick={back} trailing={<ArrowRight aria-hidden />}>
        <span className="truncate">Back to {name}</span>
      </Button>
      <noscript>
        <a href={to}>Back to {name}</a>
      </noscript>
      <p className="text-[14px] leading-[1.55] text-kit-muted">
        {counting ? (
          <>
            Going back by itself in {left} s.{" "}
            <button type="button" onClick={() => setPaused(true)} className="font-medium text-kit-text underline underline-offset-4">
              Stay here
            </button>
          </>
        ) : (
          <>{name} is connected once you&apos;re back in it. If it didn&apos;t open, press the button again.</>
        )}
      </p>
    </>
  );
}
