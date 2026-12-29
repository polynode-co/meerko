"use client";

import posthog from "posthog-js";
import { CopyButton } from "@/app/app/settings/dialog";
import type { AgentChoice } from "@/lib/onboarding-flow";

/**
 * "Now ask Claude:" with a copy button on each prompt (@meerko/sdk/first-prompts). Copying one sends
 * `first_prompt_copied` with the AI it's for, which prompt (from 0) and the page. White cards with fixed ink, so it reads
 * the same on the consent page's paper window and in the onboarding.
 */
export function FirstPrompts({ name, client, prompts, location }: { name: string; client: AgentChoice; prompts: string[]; location: "oauth_consent" | "onboarding" }) {
  return (
    <section aria-label={`Prompts for ${name}`} className="flex flex-col gap-2.5 text-[#16161a]">
      <h2 className="text-[16px] font-semibold">Now ask {name}:</h2>
      <ul className="flex flex-col gap-2">
        {prompts.map((text, index) => (
          <li key={text} className="flex items-stretch border border-[#16161a]/25 bg-white">
            <span className="min-w-0 flex-1 px-3 py-2.5 text-[14.5px] leading-[1.5] break-words">{text}</span>
            <CopyButton
              text={text}
              onCopied={() => {
                if (posthog.__loaded) posthog.capture("first_prompt_copied", { client, prompt: index, location });
              }}
              className="inline-flex w-[88px] shrink-0 items-center justify-center gap-1.5 border-l border-[#16161a]/25 text-[13px] font-medium hover:bg-[#16161a]/5"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
