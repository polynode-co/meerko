"use client";

import { Check, Copy } from "lucide-react";
import Image from "next/image";
import posthog from "posthog-js";
import { useEffect, useRef, useState } from "react";
import { CopyButton } from "@/components/ui/copy";
import css from "./asks.module.css";

export type PromptClient = "claude" | "chatgpt";

/** `first_prompt_copied`, like the prompts shown after connecting an AI. `prompt` counts from the top of the page. */
function track(prompt: number, client: PromptClient) {
  if (posthog.__loaded) posthog.capture("first_prompt_copied", { client, prompt, location: "home" });
}

const look = "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border px-3 text-[14px] text-[#0a0a0a] transition";

/** The Copy button on the first prompt, in the steps. */
export function CopyPrompt({ text }: { text: string }) {
  return <CopyButton text={text} onCopied={() => track(0, "claude")} className={`${look} self-start border-black/12 bg-white hover:border-black/40`} />;
}

/** A prompt with the [parts to change] marked, and its Copy button. What's copied is the plain text. */
export function AskPrompt({ prompt, name, index, client }: { prompt: string; name: string; index: number; client: PromptClient }) {
  const text = useRef<HTMLParagraphElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [result, setResult] = useState<"copied" | "failed">();
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(prompt.replace(/[[\]]/g, ""));
      setResult("copied");
      timer.current = setTimeout(() => setResult(undefined), 6000);
      track(index, client);
    } catch {
      // Stays until the next try, with the text ready for the person's own copy.
      setResult("failed");
      if (text.current) getSelection()?.selectAllChildren(text.current);
    }
  }

  const copied = result === "copied";
  return (
    <div data-copied={copied || undefined} className="flex flex-col gap-3">
      <p ref={text} className="text-[17px] leading-[25px] tracking-[-0.1px]">
        {prompt.split(/\[(.+?)\]/).map((part, i) =>
          i % 2 ? (
            <mark key={i} className={css.mark}>
              {part}
            </mark>
          ) : (
            part
          ),
        )}
      </p>
      <div className="flex min-h-9 items-center gap-3">
        <button
          type="button"
          onClick={copy}
          className={`${look} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-line) ${copied ? "border-(--accent) bg-(--accent)" : "border-black/12 bg-white group-hover/ask:border-[#0a0a0a] hover:border-[#0a0a0a]"}`}
        >
          {copied ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />}
          {copied ? "Copied" : "Copy"}
          <span className="sr-only">: {name}</span>
        </button>
        <p role="status" className="text-[14px] leading-[18px] tracking-[-0.1px] text-black/65">
          {copied && (
            <>
              <span className="sr-only">Copied. </span>Now paste it into{" "}
              <span className="whitespace-nowrap">
                {["claude", "openai"].map((logo) => (
                  <Image key={logo} src={`/logos/agents/${logo}.svg`} alt="" width={16} height={16} className="mr-1 inline-block size-4 align-[-3px] max-sm:hidden" />
                ))}
                Claude or ChatGPT
              </span>
            </>
          )}
          {result === "failed" && "It didn't copy. The prompt is selected, so you can copy it yourself."}
        </p>
      </div>
    </div>
  );
}
