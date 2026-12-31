"use client";

import { ArrowUpRight, Bot, Check, Mail, Search, Send, Table2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import posthog from "posthog-js";
import { useEffect, type ReactNode } from "react";
import type { Onboarding, OnboardingStep } from "@meerko/sdk";
import { captureListingClick } from "@/components/analytics/listing-link";
import { buttonClass, ButtonLink, focusRing } from "@/components/ui/button";
import { capsLabel, Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy";
import { Details } from "@/components/ui/details";
import { isListedServer, OFFICIAL_LISTINGS, OWN_SERVER_STEPS, type ListedClient } from "@/lib/official-listings";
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

const textLink = `rounded-sm underline-offset-4 hover:underline ${focusRing}`;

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
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-kit-line px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 flex-col items-start gap-0.5">
          <h2 className="font-head text-[20px] leading-[1.35] font-semibold tracking-[-0.4px] text-kit-text">Get started</h2>
          <p className="text-[14px] leading-[1.55] text-kit-muted">Five steps to your first sequence. Each one ticks itself when it&apos;s done.</p>
          <Link href="/onboarding" onClick={() => capture("onboarding_step_clicked", { step: next, action: "guided_setup", next_step: next })} className={`text-[14px] leading-[1.55] font-medium text-kit-text ${textLink}`}>
            Go step by step →
          </Link>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="flex gap-1" aria-hidden>
            {onboarding.steps.map((s) => (
              <span key={s.id} className={`h-1.5 w-5 rounded-full ${s.done ? "bg-kit-success" : s.id === next ? "bg-kit-accent" : "bg-kit-line-strong"}`} />
            ))}
          </span>
          <span className="font-label text-[12px] text-kit-muted">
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
            <li key={s.id} aria-current={current ? "step" : undefined} className={`grid grid-cols-[26px_minmax(0,1fr)] gap-x-3.5 border-b border-kit-line px-4 py-3.5 last:border-0 sm:px-5 ${current ? "bg-kit-head" : ""}`}>
              <Marker n={i + 1} done={s.done} current={current} />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className="text-[14px] leading-[1.45] font-medium text-kit-text">{STEP_TITLE[s.id]}</span>
                  {optional && (
                    <Link href={STEP_HREF[s.id]} onClick={() => track("optional_link")} className={`text-[13px] text-kit-muted hover:text-kit-text ${textLink}`}>
                      optional · set up →
                    </Link>
                  )}
                </span>
                <span className="text-[13px] leading-[1.45] text-kit-muted">{STEP_SUB[s.id]}</span>
              </div>
              {current && (
                // Under the text on a desktop, and as wide as the card on a phone.
                <div data-asks-mailbox={s.id === "connect_mailbox" || undefined} className="col-span-2 mt-3 flex min-w-0 flex-col gap-3 sm:col-span-1 sm:col-start-2">
                  {s.id === "connect_ai" ? <ConnectAi mcpUrl={mcpUrl} track={track} /> : <StepAction step={s.id} track={track} />}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/** The step's prompt for the AI, and its one button in the dashboard. */
function StepAction({ step, track }: { step: Exclude<OnboardingStep, "connect_ai">; track: Track }) {
  const prompt = STEP_PROMPT[step];
  const button: Record<Exclude<OnboardingStep, "connect_ai">, [string, LucideIcon]> = {
    find_leads: ["Search in the dashboard", Search],
    find_emails: ["Open your leads", Table2],
    connect_mailbox: ["Connect a mailbox", Mail],
    start_sequence: ["New sequence", Send],
  };
  const [label, Icon] = button[step];
  return (
    <>
      {prompt && <PromptRow prompt={prompt} onCopy={() => track("prompt_copied")} />}
      <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <ButtonLink href={STEP_HREF[step]} onClick={() => track("dashboard")} variant="primary" size="sm" icon={<Icon aria-hidden />}>
          {label}
        </ButtonLink>
        {step === "find_leads" && (
          <Link href="/app/welcome" onClick={() => track("from_website")} className={`text-[13px] font-medium text-kit-muted hover:text-kit-text ${textLink}`}>
            Start from your website →
          </Link>
        )}
        {step === "connect_mailbox" && <span className="text-[13px] leading-[1.45] text-kit-muted">Gmail takes about two minutes with an app password; Outlook is one click.</span>}
      </span>
    </>
  );
}

/** A prompt to paste into the AI, with a copy button. */
function PromptRow({ prompt, onCopy }: { prompt: string; onCopy: () => void }) {
  return (
    <div className="flex flex-col gap-2.5 rounded-kit border border-kit-line bg-white px-3.5 py-3 sm:flex-row sm:items-center">
      <p className="flex min-w-0 flex-1 items-start gap-2.5 font-label text-[13px] leading-[1.5] text-kit-text">
        <Bot aria-hidden className="mt-0.5 size-4 shrink-0 text-kit-accent-ink" />“{prompt}”
      </p>
      <span onClickCapture={onCopy} className="self-start sm:self-auto">
        <CopyButton text={prompt} label="Copy for your AI" className={buttonClass("outline", "sm")} />
      </span>
    </div>
  );
}

/**
 * One row per AI client, each with the way in it offers: its official listing, a command, or the MCP address. The
 * listings only connect Meerko Cloud, so on any other install Claude and ChatGPT get the steps to add its address.
 */
function ConnectAi({ mcpUrl, track }: { mcpUrl: string; track: Track }) {
  const listed = isListedServer(mcpUrl);
  const connect = (client: ListedClient, label: string) => (
    <External
      href={listed ? OFFICIAL_LISTINGS[client] : OWN_SERVER_STEPS[client]}
      label={label}
      accent={client === "claude"}
      onClick={() => {
        track(listed ? client : `guide_${client}`);
        if (listed) captureListingClick(client, "getting_started");
      }}
    />
  );
  const ownServer = "Opens the steps to add Meerko by its address, under Details";
  const command = `claude mcp add --transport http --scope user meerko ${mcpUrl}`;
  const rows: { name: string; how: string; action: ReactNode }[] = [
    {
      name: "Claude",
      how: listed ? "Opens Meerko's plugin page in Claude; press Add, then sign in" : ownServer,
      action: connect("claude", "Connect Claude to Meerko"),
    },
    {
      name: "ChatGPT",
      how: listed ? "Opens Meerko in ChatGPT's apps; connect and sign in" : ownServer,
      action: connect("chatgpt", "Connect ChatGPT to Meerko"),
    },
    {
      name: "Claude Code",
      how: "Paste the command in a terminal, then type /mcp in Claude Code to sign in",
      action: (
        <span onClickCapture={() => track("claude_code_command")}>
          <CopyButton text={command} label="Copy command" className={buttonClass("outline", "sm")} />
        </span>
      ),
    },
    {
      name: "Codex, Cursor and others",
      how: "Follow the guide for yours, then sign in",
      action: <External href="/docs/codex-cursor" label="Setup guide" onClick={() => track("guide_codex_cursor")} />,
    },
  ];
  return (
    <>
      <div className="rounded-kit border border-kit-line bg-white">
        {rows.map((r) => (
          <div key={r.name} className="flex flex-col items-start gap-x-3 gap-y-2.5 border-b border-kit-line px-3.5 py-2.5 last:border-0 sm:flex-row sm:items-center">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-[14px] leading-[1.45] font-medium text-kit-text">{r.name}</span>
              <span className="text-[13px] leading-[1.45] text-kit-muted">{r.how}</span>
            </span>
            {r.action}
          </div>
        ))}
      </div>
      <Details>
        <p>For an AI that asks for an address. It signs in through your browser, with no key to copy.</p>
        <span className={capsLabel}>MCP address</span>
        <span className="flex items-center justify-between gap-3 rounded-kit border border-kit-line bg-white px-3.5 py-2.5">
          <code tabIndex={0} className="min-w-0 overflow-x-auto font-label text-[13px] whitespace-nowrap text-kit-text [scrollbar-width:thin]">
            {mcpUrl}
          </code>
          <span onClickCapture={() => track("mcp_url_copied")}>
            <CopyButton text={mcpUrl} />
          </span>
        </span>
      </Details>
    </>
  );
}

function External({ href, label, accent = false, onClick }: { href: string; label: string; accent?: boolean; onClick: () => void }) {
  return (
    <ButtonLink href={href} target="_blank" rel="noopener" onClick={onClick} variant={accent ? "accent" : "outline"} size="sm" icon={<ArrowUpRight aria-hidden />}>
      {label}
    </ButtonLink>
  );
}

/** The step's number, a check once it's done, or yellow when it's the one to do now. */
function Marker({ n, done, current }: { n: number; done: boolean; current: boolean }) {
  if (done)
    return (
      <span role="img" aria-label="Done" className="grid size-[26px] shrink-0 place-items-center rounded-full bg-kit-success-soft text-kit-success">
        <Check aria-hidden className="size-3.5" />
      </span>
    );
  return (
    <span
      className={`grid size-[26px] shrink-0 place-items-center rounded-full font-label text-[12px] ${current ? "bg-kit-accent font-medium text-kit-ink" : "border border-kit-line-strong bg-white text-kit-muted"}`}
    >
      {n}
    </span>
  );
}
