"use client";

import { ArrowRight } from "lucide-react";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { FirstPrompts } from "@/components/app/first-prompts";
import type { AgentChoice } from "@/lib/onboarding-flow";
import { decide } from "./actions";

/**
 * How long the prompts stay up before the browser goes back to the app by itself. The app only finishes connecting
 * once the browser is back, and some give up waiting, so nobody is held here: this must stay well under the
 * authorization code's 10 minutes (CODE_TTL_MS in packages/core/src/oauth.ts).
 */
const RETURN_AFTER_S = 20;

const primary =
  "flex h-12 flex-1 items-center justify-center gap-2 bg-lk-ink font-plex text-[13px] font-semibold tracking-[0.8px] text-lk-lime uppercase transition hover:brightness-125";

/**
 * Allow or Cancel, and what follows Allow: what to ask the AI first, then back to it. `children` is the request being
 * decided, replaced once it's allowed. Without `prompts` (the Meerko CLI, which isn't an AI) Allow goes straight back.
 */
export function Decision({ request, name, client, prompts, children }: { request: string; name: string; client: AgentChoice; prompts: string[] | null; children: ReactNode }) {
  const [allowed, act, pending] = useActionState(decide, null);
  if (allowed && prompts) return <Allowed to={allowed.to} name={name} client={client} prompts={prompts} />;
  return (
    <>
      {children}
      <form action={act} className="flex gap-2.5">
        <input type="hidden" name="request" value={request} />
        {prompts && <input type="hidden" name="prompts" value="1" />}
        <button name="decision" value="allow" disabled={pending} className={primary}>
          Allow access <ArrowRight className="size-4" />
        </button>
        <button
          name="decision"
          value="deny"
          disabled={pending}
          className="h-12 flex-1 font-plex text-[13px] tracking-[0.8px] text-lk-ink uppercase outline outline-[1.5px] -outline-offset-[1.5px] outline-lk-ink transition hover:bg-lk-ink/5"
        >
          Cancel
        </button>
      </form>
      <p className="text-[15px] leading-[1.55] text-lk-ink/70">
        Only allow apps you started connecting yourself. Disconnect any time in{" "}
        <a href="/app/settings" className="font-semibold text-lk-ink underline underline-offset-4">
          Connections → Connected apps
        </a>
        .
      </p>
    </>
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
      <div className="flex flex-col gap-2" role="status">
        <h1 className="text-[22px] leading-[1.25] font-semibold tracking-[-0.4px] text-lk-ink sm:text-[24px]">Access allowed. One step left</h1>
        <p className="text-[15px] leading-[1.55] text-lk-ink/80">Copy a prompt, then go back to {name} to finish connecting and paste it there.</p>
      </div>
      <FirstPrompts name={name} client={client} prompts={prompts} location="oauth_consent" />
      <button type="button" onClick={back} className={`${primary} min-h-12 flex-none px-4`}>
        Back to {name} <ArrowRight className="size-4" />
      </button>
      <noscript>
        <a href={to}>Back to {name}</a>
      </noscript>
      <p className="text-[14px] leading-[1.55] text-lk-ink/70">
        {counting ? (
          <>
            Going back by itself in {left} s.{" "}
            <button type="button" onClick={() => setPaused(true)} className="font-semibold text-lk-ink underline underline-offset-4">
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
