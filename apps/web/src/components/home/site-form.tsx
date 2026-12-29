"use client";

import { useEffect, useId, useRef, useState } from "react";
import { checkSite, SITE_PATTERN } from "@/lib/site-hint";

const HINT = "Enter your company's website, e.g. acme.com";

/**
 * The website field, in the hero and the closing panel: your site in, your first customers out (/app/welcome, after
 * sign-up). A plain GET form, so it works without JS; there `pattern` and `title` keep an email address from going
 * through. With JS the check is `checkSite`, the hint shows under the field, and an email at a company's own domain
 * offers that domain instead. `large` is the hero's: the page's main action.
 */
export function SiteForm({ large = false }: { large?: boolean }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [js, setJs] = useState(false);
  const [hint, setHint] = useState<{ suggest: string | null } | null>(null);
  useEffect(() => setJs(true), []);

  return (
    <div className="w-full">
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
        className="flex w-full flex-col gap-2 sm:flex-row sm:gap-1"
      >
        <label htmlFor={id} className="sr-only">
          Your website
        </label>
        <input
          ref={input}
          id={id}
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
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={() => hint && setHint(null)}
          className={`${large ? "h-[54px] px-4" : "h-[46px] px-3 sm:text-[14px]"} w-full min-w-0 shrink-0 rounded-[12px] border border-[#d9d9d9] bg-white font-sans text-[16px] text-[#0a0a0a] placeholder:text-[#767676] focus:border-[#0a0a0a] focus:ring-1 focus:ring-[#0a0a0a] focus:outline-none sm:w-auto sm:flex-1 sm:rounded-r-none`}
        />
        <button className={`${large ? "h-[54px] text-[16px] font-medium sm:w-[228px]" : "h-[46px] text-[14px] sm:w-[192px]"} shrink-0 rounded-[12px] bg-[#141414] px-4 tracking-[-0.1px] text-[#fafafa] transition hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-line) sm:rounded-l-none`}>
          Find my first customers
        </button>
      </form>
      <p id={`${id}-hint`} role="status" aria-live="polite" className="mt-2.5 text-left font-sans text-[14px] text-[#0a0a0a] empty:mt-0">
        {hint &&
          (hint.suggest ? (
            <>
              That&apos;s an email address. Your website is{" "}
              <button
                type="button"
                className="font-medium underline underline-offset-4"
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
          ))}
      </p>
    </div>
  );
}
