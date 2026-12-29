"use client";

import Image from "next/image";
import posthog from "posthog-js";
import { useEffect, useState } from "react";
import { visitorRegion } from "@/lib/visitor-region";
import { siteFonts } from "../site/fonts";
import css from "../site/site.module.css";

/** Fired by "Cookie settings" in the footer to ask again. */
const REOPEN = "meerko:cookie-settings";

/** Fired once the cookie answer has been applied to PostHog, so a signed-in session identifies again (PostHogIdentify). */
export const COOKIE_CHOSEN = "meerko:cookie-chosen";

/**
 * The cookie banner. PostHog runs cookieless until the visitor chooses (instrumentation-client.ts:
 * cookieless_mode "on_reject" with opt-out by default), so visits are counted either way. "Accept" turns on
 * PostHog's cookie, which links visits across days and enables session replay. Each choice is captured as
 * `cookie_consent_chosen`, so the accept rate is a PostHog insight. Shown only to visitors in countries that require
 * consent (/consent-region); elsewhere the cookie goes on without asking. Hidden when PostHog isn't configured.
 */
export function CookieBanner() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // PostHog starts once the region is known (instrumentation-client.ts), so wait for the same answer.
    void visitorRegion().then(({ consent }) => {
      if (!posthog.__loaded || posthog.get_explicit_consent_status() !== "pending") return;
      // Only where the law asks for consent (lib/consent-region.ts); elsewhere PostHog's cookie goes on without
      // a banner. If the check failed, ask.
      if (consent) setOpen(true);
      else {
        posthog.opt_in_capturing({ captureEventName: false });
        window.dispatchEvent(new Event(COOKIE_CHOSEN));
      }
    });
    const reopen = () => setOpen(true);
    window.addEventListener(REOPEN, reopen);
    return () => window.removeEventListener(REOPEN, reopen);
  }, []);

  const choose = (accepted: boolean) => {
    if (accepted) posthog.opt_in_capturing({ captureEventName: false });
    else posthog.opt_out_capturing();
    // After the switch, so a "No thanks" is still counted (cookieless).
    posthog.capture("cookie_consent_chosen", { choice: accepted ? "accepted" : "rejected", page: window.location.pathname });
    window.dispatchEvent(new Event(COOKIE_CHOSEN));
    setOpen(false);
  };

  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-labelledby="cookie-banner-title"
      // It shows over dark pages too, so it brings the light site's colours and fonts with it.
      className={`${css.site} ${siteFonts} fixed right-4 bottom-4 left-4 z-50 overflow-hidden rounded-[16px] border border-(--line) shadow-[0_16px_48px_rgb(0_0_0/0.18)] sm:left-auto sm:w-[420px]`}
    >
      <div className="relative flex flex-col items-start gap-3 py-[18px] pr-[104px] pl-[21px]">
        <p id="cookie-banner-title" className={`${css.display} text-[20px] leading-6 tracking-[-0.6px] text-(--ink)`}>
          One cookie, ours
        </p>
        <p className="text-[14px] leading-[22px]">
          It tells us how people use Meerko so we can make it better. No ads, no trackers, nothing sold. Say no and we still count your
          visit, just without the cookie.
        </p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => choose(true)}
            className="h-10 rounded-[10px] border border-(--line-strong) bg-white px-4 text-[14px] font-medium text-(--ink) transition hover:bg-(--surface)"
          >
            Accept
          </button>
          <button
            type="button"
            onClick={() => choose(false)}
            className="h-10 px-4 text-[14px] font-medium text-(--text-muted) underline-offset-4 hover:text-(--ink) hover:underline"
          >
            No thanks
          </button>
        </div>
        <a href="/privacy#cookies" className="text-[13px] leading-5 text-(--text-muted) underline decoration-(--line-strong) underline-offset-4 hover:text-(--ink)">
          What we collect
        </a>
        {/* The lookout, keeping watch from the corner. */}
        <Image src="/meerko-mascot.svg" alt="" width={72} height={154} className="pointer-events-none absolute right-3.5 bottom-0 select-none" />
      </div>
    </div>
  );
}

/** "Cookie settings" for the footers: shows the banner again so a visitor can change their mind. */
export function CookieSettingsButton({ className = "" }: { className?: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(REOPEN))} className={className}>
      Cookie settings
    </button>
  );
}
