"use client";

import { ArrowUpRight, Bot, Check } from "lucide-react";
import Link from "next/link";
import posthog from "posthog-js";
import { useEffect, type ReactNode } from "react";
import type { Onboarding, OnboardingStep } from "@meerko/sdk";
import { CopyButton } from "@/app/app/settings/dialog";
import { captureListingClick } from "@/components/analytics/listing-link";
import { buttonClass, Card, monoLabel } from "@/components/app/ui";
import { OFFICIAL_LISTINGS, type ListedClient } from "@/lib/official-listings";
import { STEP_HREF, STEP_PROMPT, STEP_SUB, STEP_TITLE } from "@/lib/onboarding";

/**
 * Overview → Get started: the five steps to a first sequence, as in Antwork's Home "For you" setup steps. Each step is
 * ticked from the workspace's data (GET /v1/onboarding), never by clicking it, and the card is gone once a sequence
 * has started. Only the step to do now is open, with its one action; the same steps, in the same order, as the
 * onboarding emails and the MCP server's `next_step`.
 *
 * Analytics: `onboarding_checklist_viewed` once per session and next step, and `onboarding_step_clicked` with the
 * step and the action taken; opening Claude's or ChatGPT's listing also sends `official_listing_clicked`. The steps themselves are measured by the API's milestone events (ai_client_connected,
 * leads_searched, rows_enriched, mailbox_connected, sequence_started).
 */

type Track = (action: string) => void;

function capture(event: string, properties: Record<string, unknown>) {
  if (posthog.__loaded) posthog.capture(event, properties);
}

export function GettingStarted({ onboarding, mcpUrl }: { onboarding: Onboarding; mcpUrl: string }) {
  const next = onboarding.next_step;
  const total = onboarding.steps.length;

  useEffect(() => {
    if (!next) return;
    const key = `meerko.onboarding.viewed.${next}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Storage blocked: count the view anyway.
    }
    capture("onboarding_checklist_viewed", { next_step: next, done_count: onboarding.done_count });
  }, [next, onboarding.done_count]);

  if (!next) return null;
  const nextIndex = onboarding.steps.findIndex((s) => s.id === next);

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-lk-line px-4 py-3 sm:px-5">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[14px] font-semibold text-lk-fg">Get started</h2>
          <p className="text-[12.5px] text-lk-muted">
            Five steps to your first sequence. Each one ticks itself when it&apos;s done.{" "}
            <Link href="/onboarding"onClick={() => capture("onboarding_step_clicked", { step: next, action: "guided_setup", next_step: next })} className="font-medium text-lk-fg underline-offset-4 hover:underline">
              Go step by step →
            </Link>
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="flex gap-1" aria-hidden>
            {onboarding.steps.map((s) => (
              <span key={s.id} className={`h-1.5 w-5 rounded-full ${s.done ? "bg-ws-green" : s.id === next ? "bg-ws-acc" : "bg-lk-line"}`} />
            ))}
          </span>
          <span className="font-mono text-[11px] text-lk-muted">
            {onboarding.done_count} of {total} done
          </span>
        </div>
      </div>
      <ol>
        {onboarding.steps.map((s, i) => {
          const track: Track = (action) => capture("onboarding_step_clicked", { step: s.id, action, next_step: next });
          const current = s.id === next;
          // Not done, but a later step stands in for it (leads found in the dashboard, so no AI to connect first).
          const optional = !s.done && i < nextIndex;
          return (
            <li key={s.id} className={`flex gap-3.5 border-b border-lk-line px-4 py-3.5 last:border-0 sm:px-5 ${current ? "bg-lk-frame" : ""}`}>
              <Marker n={i + 1} done={s.done} current={current} />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className={`text-[13.5px] font-semibold ${s.done ? "text-lk-muted line-through decoration-lk-line" : "text-lk-fg"}`}>{STEP_TITLE[s.id]}</span>
                  {optional && (
                    <Link href={STEP_HREF[s.id]} onClick={() => track("optional_link")} className="font-mono text-[11px] text-lk-dim hover:text-lk-fg">
                      optional · set up →
                    </Link>
                  )}
                </span>
                <span className="text-[12.5px] text-lk-dim">{STEP_SUB[s.id]}</span>
                {current && (
                  <div className="mt-2.5 flex flex-col gap-3">
                    {s.id === "connect_ai" ? <ConnectAi mcpUrl={mcpUrl} track={track} /> : <StepAction step={s.id} track={track} />}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/** The step's prompt for the AI, and its one button in the dashboard. */
function StepAction({ step, track }: { step: OnboardingStep; track: Track }) {
  const prompt = STEP_PROMPT[step];
  const button: Record<Exclude<OnboardingStep, "connect_ai">, string> = {
    find_leads: "Search in the dashboard",
    find_emails: "Open your leads",
    connect_mailbox: "Connect a mailbox",
    start_sequence: "New sequence",
  };
  return (
    <>
      {prompt && <PromptRow prompt={prompt} onCopy={() => track("prompt_copied")} />}
      <span className="flex flex-wrap items-center gap-2">
        <Link href={STEP_HREF[step]} onClick={() => track("dashboard")} className={buttonClass(prompt ? "secondary" : "primary", "sm")}>
          {button[step as Exclude<OnboardingStep, "connect_ai">]}
        </Link>
        {step === "find_leads" && (
          <Link href="/app/welcome" onClick={() => track("from_website")} className="text-[12.5px] font-medium text-lk-muted underline-offset-4 hover:text-lk-fg hover:underline">
            Start from your website →
          </Link>
        )}
        {step === "connect_mailbox" && <span className="text-[12px] text-lk-dim">Gmail takes about two minutes with an app password; Outlook is one click.</span>}
      </span>
    </>
  );
}

/** A prompt to paste into the AI, with a copy button. */
function PromptRow({ prompt, onCopy }: { prompt: string; onCopy: () => void }) {
  return (
    <div className="flex flex-col gap-2.5 rounded-lg bg-ws-acc-soft px-3.5 py-3 sm:flex-row sm:items-center">
      <p className="flex min-w-0 flex-1 items-start gap-2.5 font-mono text-[12.5px] leading-relaxed text-lk-fg">
        <Bot className="mt-0.5 size-4 shrink-0 text-ws-acc-ink" />“{prompt}”
      </p>
      <span onClickCapture={onCopy} className="self-start sm:self-auto">
        <CopyButton text={prompt} label="Copy for your AI" done="Copied" className={buttonClass("lime", "sm")} />
      </span>
    </div>
  );
}

/** One row per AI client, each with the way in it offers: its official listing, a command, or the MCP address. */
function ConnectAi({ mcpUrl, track }: { mcpUrl: string; track: Track }) {
  const listing = (client: ListedClient, label: string) => (
    <External
      href={OFFICIAL_LISTINGS[client]}
      label={label}
      primary
      onClick={() => {
        track(client);
        captureListingClick(client, "getting_started");
      }}
    />
  );
  const command = `claude mcp add --transport http --scope user meerko ${mcpUrl}`;
  const rows: { name: string; how: string; action: ReactNode }[] = [
    {
      name: "Claude",
      how: "Opens Meerko in the Claude Directory; connect and sign in",
      action: listing("claude", "Add to Claude"),
    },
    {
      name: "ChatGPT",
      how: "Opens Meerko in ChatGPT's apps; connect and sign in",
      action: listing("chatgpt", "Add to ChatGPT"),
    },
    {
      name: "Claude Code",
      how: "Run this in a terminal, then /mcp to sign in",
      action: (
        <span onClickCapture={() => track("claude_code_command")}>
          <CopyButton text={command} label="Copy command" className={buttonClass("secondary", "sm")} />
        </span>
      ),
    },
    {
      name: "Codex, Cursor and others",
      how: "Any MCP client: add this address, then sign in",
      action: <External href="/docs/codex-cursor" label="Setup guide" onClick={() => track("guide_codex_cursor")} />,
    },
  ];
  return (
    <div className="flex flex-col gap-2.5">
      <div className="overflow-hidden rounded-lg border border-lk-line bg-white">
        {rows.map((r) => (
          <div key={r.name} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-lk-line px-3.5 py-2.5 last:border-0">
            <span className="flex min-w-[min(100%,220px)] flex-1 flex-col gap-0.5">
              <span className="text-[13px] font-medium text-lk-fg">{r.name}</span>
              <span className="text-[12px] text-lk-dim">{r.how}</span>
            </span>
            {r.action}
          </div>
        ))}
      </div>
      <span className="flex flex-col gap-1.5">
        <span className={monoLabel}>MCP address</span>
        <span className="flex items-center justify-between gap-3 rounded-lg border border-lk-line bg-white px-3.5 py-2">
          <code className="min-w-0 overflow-x-auto font-mono text-[12px] whitespace-nowrap text-lk-fg">{mcpUrl}</code>
          <span onClickCapture={() => track("mcp_url_copied")}>
            <CopyButton text={mcpUrl} />
          </span>
        </span>
      </span>
    </div>
  );
}

function External({ href, label, primary = false, onClick }: { href: string; label: string; primary?: boolean; onClick: () => void }) {
  return (
    <a href={href} target="_blank" rel="noopener" onClick={onClick} className={buttonClass(primary ? "primary" : "secondary", "sm")}>
      {label} <ArrowUpRight />
    </a>
  );
}

/** The step's number, a check once it's done, or saffron when it's the one to do now. */
function Marker({ n, done, current }: { n: number; done: boolean; current: boolean }) {
  if (done)
    return (
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ws-green-soft text-ws-green" aria-label="Done">
        <Check className="size-3.5" />
      </span>
    );
  return (
    <span
      className={`grid size-6 shrink-0 place-items-center rounded-full font-mono text-[11px] ${current ? "bg-ws-acc font-semibold text-lk-fg" : "border border-lk-line text-lk-muted"}`}
    >
      {n}
    </span>
  );
}
