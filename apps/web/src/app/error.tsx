"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Glow } from "@/components/ui/glow";
import { Logo } from "@/components/ui/brand";
import { Ticks } from "@/components/ui/marks";

/** Any page that fails to render. It stands alone: the site's header needs the server. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // React counts an error this page catches as handled. This passes it on as uncaught, so PostHog still records the
    // crash (instrumentation-client.ts), and the browser logs it.
    reportError(error);
  }, [error]);

  return (
    <div className="light relative isolate min-h-dvh bg-white font-sans text-kit-text">
      <Glow size="hero" />
      <div className="px-5 py-3.5 sm:px-8 lg:py-6">
        <Logo />
      </div>
      <main className="mx-auto max-w-[640px] px-5 pt-16 pb-24 lg:pt-24">
        <div className="relative flex flex-col items-center gap-3.5 p-5 text-center">
          <Ticks />
          <h1 className="font-head text-[32px] leading-[1.15] tracking-[-1.3px] text-balance text-kit-ink sm:text-[40px]">This page couldn&apos;t load</h1>
          <p className="text-[17px] leading-[27px] text-kit-muted">Something went wrong on our side. Try again, or come back in a few minutes.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Button variant="primary" onClick={() => retry()}>
              Try again
            </Button>
            <ButtonLink href="/">Go to the home page</ButtonLink>
          </div>
        </div>
      </main>
    </div>
  );
}
