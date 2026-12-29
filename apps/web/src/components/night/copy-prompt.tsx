"use client";

import posthog from "posthog-js";
import { CopyButton } from "@/app/app/settings/dialog";

/** The Copy button on a home page prompt. Sends `first_prompt_copied`, like the prompts shown after connecting an AI. */
export function CopyPrompt({ text, index }: { text: string; index: number }) {
  return (
    <CopyButton
      text={text}
      onCopied={() => {
        if (posthog.__loaded) posthog.capture("first_prompt_copied", { client: "claude", prompt: index, location: "home" });
      }}
      className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-md border border-ns-line bg-ns-raised px-2.5 font-mono text-[13px] text-ns-muted transition hover:border-ns-dim hover:text-ns-fg"
    />
  );
}
