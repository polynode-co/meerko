"use client";

import { useEffect, useId, useRef, useState } from "react";
import { checkSite, SITE_PATTERN } from "@/lib/site-hint";

const HINT = "Enter your company's website, e.g. acme.com";

/**
 * The website field, in the hero and the closing band: your site in, your first customers out (/app/welcome, after
 * sign-up). A plain GET form, so it works without JS; there `pattern` and `title` keep an email address from going
 * through. With JS the check is `checkSite`, the hint shows under the field, and an email at a company's own domain
 * offers that domain instead.
 */
export function SiteForm() {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [js, setJs] = useState(false);
  const [hint, setHint] = useState<{ suggest: string | null } | null>(null);
  useEffect(() => setJs(true), []);

  return (
    <div className="w-full">
      <label htmlFor={id} className="mb-2 block font-mono text-[13px] text-[#16161a]/75">
        Your website
      </label>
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
        className="flex w-full flex-wrap gap-2"
      >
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
          className="h-[52px] min-w-0 grow-[999] basis-[240px] rounded-[6px] border border-[#16161a] bg-white px-4 text-[16px] text-[#16161a] placeholder:text-[#6f6b64] focus:outline-2 focus:outline-offset-2 focus:outline-[#16161a]"
        />
        <button className="h-[52px] grow rounded-[6px] bg-[#16161a] px-5 text-[16px] font-semibold text-white transition hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16161a]">
          Find my first customers
        </button>
      </form>
      <p id={`${id}-hint`} role="status" aria-live="polite" className="mt-2.5 text-left text-[14px] text-[#16161a] empty:mt-0">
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
