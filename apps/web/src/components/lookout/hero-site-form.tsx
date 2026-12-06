"use client";

import { useEffect, useRef, useState } from "react";
import { checkSite, SITE_PATTERN } from "@/lib/site-hint";

const HINT = "Enter your company's website, e.g. acme.com";

/**
 * The hero's website field: your site in, your first 10 customers out (/app/welcome, after sign-up). A plain GET form,
 * so it works without JS; there `pattern` and `title` keep an email address from going through. With JS the check is
 * `checkSite`, the hint shows under the field, and an email at a company's own domain offers that domain instead.
 * `label` is kit's button type style, passed in because kit is server-only.
 */
export function HeroSiteForm({ label }: { label: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [js, setJs] = useState(false);
  const [hint, setHint] = useState<{ suggest: string | null } | null>(null);
  useEffect(() => setJs(true), []);

  return (
    <div className="flex w-full max-w-[600px] flex-col">
      <form
        action="/app/welcome"
        method="get"
        noValidate={js}
        onSubmit={(e) => {
          const field = input.current!;
          const check = checkSite(field.value);
          if (check.host !== null) return setHint(null);
          e.preventDefault();
          setHint({ suggest: check.suggest });
          field.focus();
        }}
        className="flex w-full flex-col gap-2.5 sm:flex-row sm:gap-0 sm:shadow-[4px_4px_0_#000]"
      >
        <label htmlFor="hero-site" className="sr-only">
          Your website
        </label>
        <input
          ref={input}
          id="hero-site"
          name="site"
          required
          pattern={SITE_PATTERN}
          title={HINT}
          inputMode="url"
          autoComplete="url"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="yourcompany.com"
          aria-invalid={hint ? true : undefined}
          aria-describedby={hint ? "hero-site-hint" : undefined}
          onChange={() => hint && setHint(null)}
          className="h-[52px] w-full min-w-0 shrink-0 bg-lk-bg/80 sm:w-auto sm:flex-1 px-4 font-plex text-[14px] text-lk-fg outline outline-1 -outline-offset-1 outline-lk-gray placeholder:text-lk-dim focus:outline-lk-lime"
        />
        <button className={`${label} h-[52px] shrink-0 bg-lk-lime px-5 font-semibold text-lk-bg transition hover:brightness-110`}>Find my first customers →</button>
      </form>
      <p id="hero-site-hint" role="status" aria-live="polite" className="mt-2.5 font-plex text-[13px] text-lk-fg empty:mt-0">
        {hint && (
          <span className="bg-lk-bg/75 box-decoration-clone px-1.5 py-[2px]">
            {hint.suggest ? (
              <>
                That&apos;s an email address. Your website is{" "}
                <button
                  type="button"
                  className="text-lk-lime underline underline-offset-4"
                  onClick={() => {
                    input.current!.value = hint.suggest!;
                    setHint(null);
                    input.current!.focus();
                  }}
                >
                  {hint.suggest}
                </button>
                ?
              </>
            ) : (
              HINT
            )}
          </span>
        )}
      </p>
    </div>
  );
}
