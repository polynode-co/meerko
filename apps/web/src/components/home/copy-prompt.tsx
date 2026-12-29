"use client";

import posthog from "posthog-js";
import { CopyButton } from "@/app/app/settings/dialog";

/** The Copy button on a home page prompt. Sends `first_prompt_copied`, like the prompts shown after connecting an AI. */
export function CopyPrompt({ text, index, client = "claude" }: { text: string; index: number; client?: "claude" | "chatgpt" }) {
  return (
    <CopyButton
      text={text}
      onCopied={() => {
        if (posthog.__loaded) posthog.capture("first_prompt_copied", { client, prompt: index, location: "home" });
      }}
      className="inline-flex h-9 shrink-0 self-start items-center gap-1.5 rounded-[10px] border border-black/12 bg-white px-3 text-[14px] text-[#0a0a0a] transition hover:border-black/40"
    />
  );
}
