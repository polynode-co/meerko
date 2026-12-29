"use client";

import posthog from "posthog-js";
import { PromptRow } from "@/components/ui/copy";
import type { AgentChoice } from "@/lib/onboarding-flow";

/**
 * "Now ask Claude:" with a copy button on each prompt (@meerko/sdk/first-prompts), on the consent page and in the
 * onboarding. Copying one sends `first_prompt_copied` with the AI it's for, which prompt (from 0) and the page.
 */
export function FirstPrompts({ name, client, prompts, location }: { name: string; client: AgentChoice; prompts: string[]; location: "oauth_consent" | "onboarding" }) {
  return (
    <section aria-label={`Prompts for ${name}`} className="flex flex-col gap-2.5">
      <h2 className="text-[15px] font-semibold break-words text-kit-text">Now ask {name}:</h2>
      <ul className="flex flex-col gap-2.5">
        {prompts.map((text, index) => (
          <li key={text}>
            <PromptRow
              text={text}
              onCopied={() => {
                if (posthog.__loaded) posthog.capture("first_prompt_copied", { client, prompt: index, location });
              }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
