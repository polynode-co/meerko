"use client";

import {
  ArrowUpRight,
  Bot,
  BriefcaseBusiness,
  Calculator,
  Check,
  Code,
  Crown,
  Ellipsis,
  LayoutGrid,
  Mail,
  Megaphone,
  MessageCircle,
  Newspaper,
  Pencil,
  Send,
  Server,
  Sparkles,
  Sun,
  TrendingUp,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { startTransition, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { FoundVia, MailProviderId } from "@meerko/sdk";
import { captureListingClick } from "@/components/analytics/listing-link";
import { FirstPrompts } from "@/components/app/first-prompts";
import { ConnectForm } from "@/components/app/mailbox-connect";
import { OnboardingShell } from "@/components/app/onboarding-shell";
import { BrandLogo, GitHubIcon } from "@/components/ui/brand";
import { Button, buttonClass, ButtonLink, focusRing } from "@/components/ui/button";
import { capsLabel, Card } from "@/components/ui/card";
import { CopyButton, CopyField } from "@/components/ui/copy";
import { Details } from "@/components/ui/details";
import { TextInput } from "@/components/ui/field";
import { StepHeading } from "@/components/ui/heading";
import { FitRing } from "@/components/ui/meters";
import { Callout } from "@/components/ui/notice";
import { knownAi } from "@/lib/connection-logos";
import {
  AGENT_CHOICES,
  agentLabel,
  DRAFT_SEQUENCE_PROMPT,
  FIND_EMAILS_PER_PRESS,
  findEmailsCost,
  agentOf,
  FLOW,
  FOUND_VIA_CHOICES,
  LETTERS,
  listing,
  onboardingPrompts,
  PERSONA_CHOICES,
  QUESTION_COUNT,
  rewritePrompt,
  websiteHost,
  type AgentChoice,
  type Choice,
  type FlowStep,
  type Persona,
} from "@/lib/onboarding-flow";
import { isListedServer, OFFICIAL_LISTINGS, OWN_SERVER_STEPS, type ListedClient } from "@/lib/official-listings";
import { snapshot, type Snapshot } from "./actions";
import { actions, noticeUpdate } from "@/components/app/act";

const { approveAndStart, connectGmailHere, connectOutlookHere, enrichEmailsBatch, saveAnswers, saveSellsTo } = actions;

/**
 * The full-page onboarding after sign-up: eight pages, one at a time, over nothing else. Built on Antwork's onboarding
 * questionnaire (polynode-co/antwork src/components/onboarding): the progress bar, the lettered option tiles, Back,
 * Continue and "press Enter"; in Meerko's light look (components/ui). The mascot in the designs' top-right corner is left
 * out on purpose (Iker, 11 Dec).
 *
 * Pages 3 to 7 are ticked from the workspace's real state (GET /v1/onboarding), polled while a page waits for the
 * person's AI, so the page notices a connection, leads or a draft as they land. Pages 1 and 2 are questions, done once
 * answered. Everything here can be skipped: "Skip for now" leaves for the dashboard, whose Get started card is the
 * reminder.
 *
 * Analytics, per page: `onboarding_step_viewed`, `onboarding_step_completed` and `onboarding_step_skipped` (with
 * `via`), each with `step` and `step_number`.
 */

type MailboxChoice = "gmail" | "outlook" | "other";

interface Saved {
  step: FlowStep;
  foundVia: FoundVia | null;
  agents: AgentChoice[];
  personas: Persona[];
  website: string;
  answered: FlowStep[];
  skipped: FlowStep[];
}

const EMPTY: Saved = { step: "found_via", foundVia: null, agents: [], personas: [], website: "", answered: [], skipped: [] };
const POLL_MS = 3000;
/** Pages that wait on the person's AI or a sign-in, and so keep reading the workspace's state. */
const LIVE: FlowStep[] = ["connect_ai", "find_leads", "connect_mailbox", "approve_emails"];

function capture(event: string, properties: Record<string, unknown>) {
  if (posthog.__loaded) posthog.capture(event, properties);
}

const ICONS: Record<NonNullable<Choice<string>["icon"]>, (props: { className?: string }) => ReactNode> = {
  sparkles: Sparkles,
  grid: LayoutGrid,
  github: GitHubIcon,
  news: Newspaper,
  users: Users,
  more: Ellipsis,
  crown: Crown,
  trend: TrendingUp,
  megaphone: Megaphone,
  code: Code,
  calculator: Calculator,
  briefcase: BriefcaseBusiness,
};

export function OnboardingFlow({
  userKey,
  initial,
  initialStep,
  next,
  mailboxError,
  mailboxConnected,
  connect,
  urls,
}: {
  userKey: string;
  initial: Snapshot;
  initialStep: FlowStep | null;
  next: string;
  mailboxError: { provider: "gmail" | "outlook"; message: string } | null;
  mailboxConnected: string | null;
  connect: { oauth: boolean; outlook: boolean };
  urls: { mcp: string };
}) {
  const router = useRouter();
  const storageKey = `meerko.onboarding.${userKey}`;
  const [state, setState] = useState<Saved>({ ...EMPTY, step: initialStep ?? EMPTY.step });
  const [snap, setSnap] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Nothing is written back until what's stored has been read, so a remount can't overwrite it with a blank page.
  const [hydrated, setHydrated] = useState(false);

  // Answers so far live in this browser, so a reload or Google's round trip comes back to the same page.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const saved = { ...EMPTY, ...(JSON.parse(raw) as Partial<Saved>) };
        setState({ ...saved, step: initialStep ?? saved.step });
      }
    } catch {
      // Storage blocked or bad JSON: start fresh.
    }
    setHydrated(true);
  }, [storageKey, initialStep]);
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Storage blocked: the page still works, it just won't remember.
    }
  }, [state, storageKey, hydrated]);

  const step = state.step;
  const index = FLOW.indexOf(step);
  const m = snap.onboarding.milestones;
  const doneOf: Record<FlowStep, boolean> = {
    found_via: state.answered.includes("found_via"),
    agents: state.answered.includes("agents"),
    sells_to: m.icp_set,
    connect_ai: m.ai_client_connected,
    find_leads: m.leads_found,
    connect_mailbox: m.mailbox_connected,
    approve_emails: snap.started,
    done: step === "done",
  };

  // Keep reading the workspace while a page waits on something outside it.
  const [outdated, setOutdated] = useState(false);
  const refresh = useCallback(async () => {
    try {
      setSnap(await snapshot());
    } catch (err) {
      // After a release this page can't read any more, and the notice says to reload. Else a blip: the next tick tries again.
      if (noticeUpdate(err)) setOutdated(true);
    }
  }, []);
  useEffect(() => {
    if (outdated || !LIVE.includes(step)) return;
    const id = setInterval(refresh, POLL_MS);
    return () => clearInterval(id);
  }, [step, refresh, outdated]);

  useEffect(() => {
    if (hydrated) capture("onboarding_step_viewed", { step, step_number: index + 1 });
  }, [step, index, hydrated]);

  const go = useCallback((to: FlowStep) => {
    setError(null);
    setState((s) => ({ ...s, step: to }));
    window.scrollTo({ top: 0 });
  }, []);
  const forward = useCallback(() => go(FLOW[Math.min(index + 1, FLOW.length - 1)]), [go, index]);
  const back = useCallback(() => go(FLOW[Math.max(index - 1, 0)]), [go, index]);

  const complete = useCallback(
    (extra: Record<string, unknown> = {}) => {
      capture("onboarding_step_completed", { step, step_number: index + 1, ...extra });
      setState((s) => ({ ...s, answered: [...new Set([...s.answered, step])], skipped: s.skipped.filter((x) => x !== step) }));
      forward();
    },
    [step, index, forward],
  );
  const skip = useCallback(
    (via: string) => {
      capture("onboarding_step_skipped", { step, step_number: index + 1, via });
      setState((s) => ({ ...s, skipped: [...new Set([...s.skipped, step])] }));
      forward();
    },
    [step, index, forward],
  );
  // Page 4 moves on by itself when an AI connects while it's open (not when it was connected already).
  const aiAtOpen = useRef<boolean | null>(null);
  useEffect(() => {
    if (step !== "connect_ai") {
      aiAtOpen.current = null;
      return;
    }
    if (aiAtOpen.current === null) aiAtOpen.current = m.ai_client_connected;
    if (aiAtOpen.current || !m.ai_client_connected) return;
    const id = setTimeout(() => complete({ live: true }), 1800);
    return () => clearTimeout(id);
  }, [step, m.ai_client_connected, complete]);

  const leave = useCallback(() => {
    capture("onboarding_step_skipped", { step, step_number: index + 1, via: "skip_for_now" });
    router.push(next);
  }, [step, index, next, router]);
  const finish = useCallback(() => {
    capture("onboarding_step_completed", { step: "done", step_number: FLOW.length });
    router.push(next);
  }, [next, router]);

  // ---- The question pages -------------------------------------------------------------------------------------------

  const toggleAgent = (a: AgentChoice) => setState((s) => ({ ...s, agents: s.agents.includes(a) ? s.agents.filter((x) => x !== a) : [...s.agents, a] }));
  const togglePersona = (p: Persona) => setState((s) => ({ ...s, personas: s.personas.includes(p) ? s.personas.filter((x) => x !== p) : [...s.personas, p] }));

  // ---- Continue, per page -------------------------------------------------------------------------------------------

  const [mailboxPick, setMailboxPick] = useState<MailboxChoice>(mailboxError?.provider ?? "gmail");
  const [mailboxDialog, setMailboxDialog] = useState<MailProviderId | null>(null);

  const startMailbox = useCallback(() => {
    capture("onboarding_mailbox_started", { provider: mailboxPick });
    if (mailboxPick === "outlook") return startTransition(() => connectOutlookHere());
    if (mailboxPick === "gmail" && connect.oauth) return startTransition(() => connectGmailHere());
    setMailboxDialog(mailboxPick === "gmail" ? "gmail" : "other");
  }, [mailboxPick, connect.oauth]);

  const approve = useCallback(async () => {
    if (!snap.sequence) return;
    setBusy(true);
    setError(null);
    const res = await approveAndStart(snap.sequence.id);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return refresh();
    }
    await refresh();
    complete({ approved: res.approved });
  }, [snap.sequence, refresh, complete]);

  // Nobody can get the emails yet: look their addresses up, a few at a time so the page can count up.
  const [finding, setFinding] = useState<string | null>(null);
  const findEmails = useCallback(async () => {
    const seq = snap.sequence;
    if (!seq?.nobody) return;
    const total = Math.min(FIND_EMAILS_PER_PRESS, seq.nobody.findable);
    let done = 0;
    let found = 0;
    setBusy(true);
    setError(null);
    setFinding("Finding emails…");
    try {
      while (done < total) {
        const r = await enrichEmailsBatch(seq.tableId, undefined, Math.min(5, total - done));
        if (!r.ok) {
          setError(r.error);
          break;
        }
        done += r.processed;
        found += r.found;
        setFinding(`${done} of ${total} checked · ${found} found`);
        if (r.outOfCredits) setError(`You ran out of credits. ${found} ${found === 1 ? "email" : "emails"} found. Add credits in Settings to look for more.`);
        else if (r.errors) setError("Some lookups failed, at no cost. Try again in a minute.");
        else if (!r.processed && r.inProgress) setError("Another search is already finding emails for these leads. They show up here as they're found.");
        if (r.outOfCredits || r.errors || !r.processed || !r.remaining) break;
      }
      capture("onboarding_emails_found", { checked: done, found });
      await refresh();
    } finally {
      setFinding(null);
      setBusy(false);
    }
  }, [snap.sequence, refresh]);

  // `short`: the label on a phone, where the footer has one line.
  const primary: { label: string; short?: string; icon: "arrow" | "check"; disabled: boolean; run: () => void } = (() => {
    switch (step) {
      case "found_via":
        return {
          label: "Continue",
          icon: "arrow",
          disabled: busy,
          run: () => {
            if (!state.foundVia) return skip("continue_unanswered");
            void saveAnswers({ found_via: state.foundVia });
            complete({ found_via: state.foundVia });
          },
        };
      case "agents":
        return {
          label: "Continue",
          icon: "arrow",
          disabled: busy,
          run: () => {
            if (!state.agents.length) return skip("continue_unanswered");
            void saveAnswers({ agents: state.agents });
            complete({ agents: state.agents });
          },
        };
      case "sells_to":
        return {
          label: "Continue",
          icon: "arrow",
          disabled: busy,
          run: async () => {
            if (!state.personas.length && !websiteHost(state.website)) return skip("continue_unanswered");
            setBusy(true);
            const res = await saveSellsTo({ personas: state.personas });
            setBusy(false);
            if (!res.ok) return setError(res.error);
            await refresh();
            complete({ personas: state.personas, website: !!websiteHost(state.website), icp_set: res.icp_set });
          },
        };
      case "connect_ai":
        return { label: "Continue", icon: "arrow", disabled: !m.ai_client_connected, run: () => complete() };
      case "find_leads":
        return { label: "Continue", icon: "arrow", disabled: !m.leads_found, run: () => complete() };
      case "connect_mailbox":
        return m.mailbox_connected
          ? { label: "Continue", icon: "arrow", disabled: false, run: () => complete() }
          : {
              label: `${mailboxError?.provider === mailboxPick ? "Try " : "Connect "}${mailboxPick === "gmail" ? "Gmail" : mailboxPick === "outlook" ? "Outlook" : "mailbox"}${mailboxError?.provider === mailboxPick ? " again" : ""}`,
              icon: "arrow",
              disabled: false,
              run: startMailbox,
            };
      case "approve_emails":
        if (snap.started) return { label: "Continue", icon: "arrow", disabled: false, run: () => complete() };
        if (snap.sequence?.nobody?.findable) return { label: finding ?? "Find their emails", short: finding ? "Finding…" : "Find emails", icon: "arrow", disabled: busy, run: findEmails };
        return { label: "Approve and start", short: "Approve", icon: "check", disabled: busy || !snap.sequence || !!snap.sequence.nobody || !snap.sequence.hasMailbox || !snap.sequence.steps.length, run: approve };
      case "done":
        return { label: "Open Meerko", icon: "check", disabled: false, run: finish };
    }
  })();

  const secondary: { label: string; short: string; run: () => void } | null = (() => {
    switch (step) {
      case "connect_ai":
      case "find_leads":
        return doneOf[step] ? null : { label: "Skip this step", short: "Skip", run: () => skip("skip_step") };
      case "connect_mailbox":
        return m.mailbox_connected ? null : { label: "Skip, I'll connect later", short: "Later", run: () => skip("skip_step") };
      case "approve_emails":
        if (snap.started) return null;
        return snap.sequence?.status === "draft"
          ? { label: "Save as draft", short: "Draft", run: () => skip("save_as_draft") }
          : { label: "Skip this step", short: "Skip", run: () => skip("skip_step") };
      default:
        return null;
    }
  })();

  // ---- Keyboard: letters pick, Enter continues (Antwork's) ----------------------------------------------------------

  const letterOptions: (() => void)[] = useMemo(() => {
    if (step === "found_via") return FOUND_VIA_CHOICES.map((c) => () => setState((s) => ({ ...s, foundVia: c.value })));
    if (step === "agents") return AGENT_CHOICES.map((c) => () => toggleAgent(c.value));
    if (step === "sells_to") return PERSONA_CHOICES.map((c) => () => togglePersona(c.value));
    if (step === "connect_mailbox" && !m.mailbox_connected) return mailboxChoices(connect.outlook).map((c) => () => setMailboxPick(c.value));
    return [];
  }, [step, m.mailbox_connected, connect.outlook]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || mailboxDialog) return;
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (e.key === "Enter") {
        // Enter on an option is Continue, not a toggle; other buttons (Back, Copy) keep their own Enter.
        if ((e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement) && !(e.target as HTMLElement).dataset.option) return;
        e.preventDefault();
        if (!primary.disabled) primary.run();
        return;
      }
      if (typing || e.key.length !== 1) return;
      const i = LETTERS.indexOf(e.key.toUpperCase());
      if (i >= 0 && i < letterOptions.length) {
        e.preventDefault();
        letterOptions[i]();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [primary, letterOptions, mailboxDialog]);

  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), [step]);

  // ---- Pages --------------------------------------------------------------------------------------------------------

  const aiName = snap.app?.name ?? (state.agents[0] ? agentLabel(state.agents[0]) : "your AI");
  const picked: AgentChoice[] = state.agents.length ? state.agents : ["claude", "chatgpt", "claude_code", "codex", "cursor", "other"];

  let page: ReactNode;
  switch (step) {
    case "found_via":
      page = (
        <Question title="Where did you find us?" sub="One pick. It tells us where people like you hear about Meerko." headingRef={headingRef} n={1}>
          <Options choices={FOUND_VIA_CHOICES} selected={(v) => state.foundVia === v} onPick={(v) => setState((s) => ({ ...s, foundVia: v }))} multi={false} label="Where did you find us?" />
        </Question>
      );
      break;
    case "agents":
      page = (
        <Question title="Which AI do you use?" sub="Pick all that apply. Meerko works inside it, so this is where you'll find leads and send." headingRef={headingRef} n={2}>
          <Options choices={AGENT_CHOICES} selected={(v) => state.agents.includes(v)} onPick={toggleAgent} multi label="Which AI do you use?" />
        </Question>
      );
      break;
    case "sells_to":
      page = (
        <Question title="Who do you sell to?" sub="Pick all that apply. Add your website and your AI reads it to aim your leads and emails." headingRef={headingRef} n={3}>
          <Options choices={PERSONA_CHOICES} selected={(v) => state.personas.includes(v)} onPick={togglePersona} multi label="Who do you sell to?" />
          <TextInput
            label="Your website (optional)"
            hint="Your AI reads it once to learn what you sell. Change who you sell to later in Settings."
            value={state.website}
            onChange={(e) => setState((s) => ({ ...s, website: e.target.value.slice(0, 200) }))}
            inputMode="url"
            placeholder="yourcompany.com"
          />
        </Question>
      );
      break;
    case "connect_ai":
      page = <ConnectAi headingRef={headingRef} picked={picked} snap={snap} urls={urls} />;
      break;
    case "find_leads":
      page = (
        <FindLeads
          headingRef={headingRef}
          snap={snap}
          aiName={state.agents[0] ? agentLabel(state.agents[0]) : snap.app?.name ?? "your AI"}
          client={state.agents[0] ?? agentOf(snap.app?.name) ?? "other"}
          prompts={onboardingPrompts(state.personas, state.website)}
        />
      );
      break;
    case "connect_mailbox":
      page = (
        <Mailbox
          headingRef={headingRef}
          snap={snap}
          pick={mailboxPick}
          onPick={setMailboxPick}
          connect={connect}
          error={mailboxError && !m.mailbox_connected ? mailboxError : null}
          justConnected={mailboxConnected}
        />
      );
      break;
    case "approve_emails":
      page = <Approve headingRef={headingRef} snap={snap} aiName={aiName} />;
      break;
    case "done":
      page = <Done headingRef={headingRef} snap={snap} aiName={aiName} go={go} />;
      break;
  }

  return (
    <OnboardingShell
      progress={FLOW.slice(0, QUESTION_COUNT).map((s) => doneOf[s] || s === step)}
      onLeave={step === "done" ? undefined : leave}
      onBack={index > 0 && step !== "done" ? back : undefined}
      secondary={secondary}
      primary={primary}
    >
      {hydrated && page}
      {error && (
        <p role="alert" className="text-[14px] text-kit-danger">
          {error}
        </p>
      )}
      {mailboxDialog && (
        <ConnectForm
          oauth={false}
          outlook={false}
          outlookIsBehind={connect.outlook}
          initialProvider={mailboxDialog}
          onCancel={() => setMailboxDialog(null)}
          onDone={() => {
            setMailboxDialog(null);
            void refresh();
          }}
        />
      )}
    </OnboardingShell>
  );
}

// ---- Shared pieces ------------------------------------------------------------------------------------------------

/** A bordered row or option; `pickedBox` is the yellow of something chosen. */
const box = "rounded-kit border border-kit-line-strong bg-white";
const pickedBox = "rounded-kit border border-kit-accent bg-kit-accent-soft ring-1 ring-kit-accent ring-inset";

type HeadingRef = React.RefObject<HTMLHeadingElement | null>;

const stepOf = (n: number) => `Step ${n} of ${QUESTION_COUNT}`;

function Question({ n, title, sub, headingRef, children }: { n: number; title: string; sub: string; headingRef: HeadingRef; children: ReactNode }) {
  return (
    <>
      <StepHeading label={stepOf(n)} title={title} sub={sub} headingRef={headingRef} />
      {children}
    </>
  );
}

function Options<T extends string>({ choices, selected, onPick, multi, label }: { choices: Choice<T>[]; selected: (v: T) => boolean; onPick: (v: T) => void; multi: boolean; label: string }) {
  return (
    <div
      role={multi ? "group" : "radiogroup"}
      aria-label={label}
      // Two columns from `sm` up, filled top to bottom so the letters read A, B, C down the left column first.
      style={{ "--rows": Math.ceil(choices.length / 2) } as React.CSSProperties}
      className="grid w-full gap-2.5 sm:grid-flow-col sm:grid-cols-2 sm:[grid-template-rows:repeat(var(--rows),auto)]"
    >
      {choices.map((c, i) => (
        <Tile key={c.value} letter={LETTERS[i]} selected={selected(c.value)} multi={multi} onClick={() => onPick(c.value)} mark={<Mark choice={c} />}>
          <span className={`min-w-0 flex-1 text-[15px] ${selected(c.value) ? "font-semibold" : ""}`}>{c.label}</span>
        </Tile>
      ))}
    </div>
  );
}

/** The 30px square in front of an option or a row. */
function IconBox({ children }: { children: ReactNode }) {
  return (
    <span className="grid size-[30px] shrink-0 place-items-center rounded-kit-sm border border-kit-line bg-kit-head text-kit-muted [&_svg]:size-4" aria-hidden>
      {children}
    </span>
  );
}

/** An option's logo or icon. */
function Mark({ choice }: { choice: Choice<string> }) {
  const Icon = choice.icon ? ICONS[choice.icon] : null;
  // eslint-disable-next-line @next/next/no-img-element -- a 20px mark; next/image adds nothing here
  if (choice.logo) return <img src={choice.logo} alt="" width={20} height={20} className="size-5 shrink-0 object-contain" />;
  return Icon && <Icon className="size-4 shrink-0" />;
}

/** One line of a list: an icon, a title with a sentence under it, and something on the right. */
function Row({ icon, title, sub, children }: { icon: ReactNode; title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className={`flex min-h-16 flex-wrap items-center gap-3 px-3.5 py-2.5 ${box}`}>
      <IconBox>{icon}</IconBox>
      <span className="flex min-w-0 flex-1 basis-40 flex-col break-words">
        <span className="text-[15px] leading-[1.5] text-kit-text">{title}</span>
        {sub && <span className="text-[14px] leading-[1.45] text-kit-muted">{sub}</span>}
      </span>
      {children}
    </div>
  );
}

function Tile({ letter, selected, multi, onClick, mark, error, children }: { letter: string; selected: boolean; multi: boolean; onClick: () => void; mark: ReactNode; error?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      role={multi ? "checkbox" : "radio"}
      aria-checked={selected}
      data-option
      onClick={onClick}
      className={`flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left text-kit-text transition-colors ${focusRing} ${
        selected ? pickedBox : error ? "rounded-kit border border-kit-danger bg-white ring-1 ring-kit-danger ring-inset" : `${box} hover:border-kit-dim`
      }`}
    >
      <IconBox>{mark}</IconBox>
      {children}
      <span
        className={`grid size-[22px] shrink-0 place-items-center rounded-kit-sm border font-label text-[12px] ${selected ? "border-kit-accent bg-kit-accent text-kit-ink" : "border-kit-line-strong bg-white text-kit-muted"}`}
        aria-hidden
      >
        {selected ? <Check className="size-[13px]" strokeWidth={2.5} /> : letter}
      </span>
    </button>
  );
}

function Listening({ on, done, children, href }: { on: boolean; done: boolean; children: ReactNode; href?: string }) {
  return (
    <div className="flex min-h-11 items-center gap-2.5 border-t border-kit-line bg-kit-surface px-4 py-2.5 text-[14px] leading-[1.45] text-kit-muted sm:px-5" role="status">
      <span className={`size-2 shrink-0 rounded-full ${done ? "bg-kit-success" : on ? "animate-pulse bg-kit-accent motion-reduce:animate-none" : "bg-kit-line-strong"}`} aria-hidden />
      <span className="min-w-0 flex-1 break-words">{children}</span>
      {href && (
        <a href={href} target="_blank" rel="noreferrer" className={`inline-flex shrink-0 items-center gap-1.5 rounded-sm text-[13px] font-medium text-kit-text underline-offset-4 hover:underline ${focusRing}`}>
          Troubleshoot <ArrowUpRight aria-hidden className="size-3.5" />
        </a>
      )}
    </div>
  );
}

/** Where leads or emails will appear, while the page waits for them. */
function Waiting({ listening, children }: { listening: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-kit border border-dashed border-kit-line-strong bg-white">
      <p className="px-4 py-4 text-[15px] leading-[1.5] text-kit-muted sm:px-5">{children}</p>
      <Listening on done={false}>
        {listening}
      </Listening>
    </div>
  );
}

function ago(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  return `${Math.round(hours / 24)} days ago`;
}

// ---- Page 4: Connect your AI --------------------------------------------------------------------------------------

const DOCS: Partial<Record<AgentChoice, string>> = { claude: "/docs/claude", chatgpt: "/docs/chatgpt", claude_code: "/docs/claude-code", codex: "/docs/codex-cursor#codex", cursor: "/docs/codex-cursor#cursor" };

function ConnectAi({ headingRef, picked: asked, snap, urls }: { headingRef: HeadingRef; picked: AgentChoice[]; snap: Snapshot; urls: { mcp: string } }) {
  const connected = snap.onboarding.milestones.ai_client_connected;
  // Whether it was already connected when this page opened (signed up from an AI), or connected while it was open.
  const [wasConnected] = useState(connected);
  // The AI that connected comes first, ticked, even if they didn't pick it.
  const app = connected ? agentOf(snap.app?.name) : null;
  const agents = app ? [app, ...asked.filter((a) => a !== app)] : asked;
  const [agent, setAgent] = useState<AgentChoice>(agents[0]);
  const showsApp = connected && (agent === app || !app);
  const name = agentLabel(agent);
  const appName = snap.app?.name ?? "Your AI";
  // The one that connected may not be among the choices, so its logo comes from its own name, not from the pick.
  const appBrand = knownAi(appName)?.brand;

  const title = wasConnected ? `${appName} is already connected` : connected ? `${appName} is connected` : `Connect ${name} to Meerko`;
  const sub = wasConnected
    ? "This step is done: Meerko is already in your AI. Add another AI only if you use one."
    : connected
      ? "That's it. Continue when you're ready."
      : agents.length > 1
        ? `You picked ${listing(agents.map(agentLabel))}. Start with one; this page moves on as soon as it's connected.`
        : "This page moves on as soon as it's connected.";

  return (
    <>
      <StepHeading label={stepOf(4)} title={title} sub={sub} headingRef={headingRef} />
      {agents.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className={`${capsLabel} w-full sm:mr-0.5 sm:w-auto`}>You picked</span>
          {agents.map((a) => {
            const choice = AGENT_CHOICES.find((c) => c.value === a)!;
            return (
              <button
                key={a}
                type="button"
                onClick={() => setAgent(a)}
                aria-pressed={a === agent}
                className={`inline-flex min-h-9 items-center gap-2 px-2.5 py-1.5 text-[14px] text-kit-text transition-colors ${focusRing} ${a === agent ? `${pickedBox} font-semibold` : `${box} hover:border-kit-dim`}`}
              >
                <Mark choice={choice} />
                {choice.label}
                {a === app && <Check className="size-3.5 text-kit-success" aria-label="connected" />}
              </button>
            );
          })}
        </div>
      )}

      <Card>
        <div className="flex items-center gap-3.5 border-b border-kit-line px-4 py-4 sm:px-5">
          <IconBox>
            {!showsApp ? <Mark choice={AGENT_CHOICES.find((c) => c.value === agent)!} /> : appBrand ? <BrandLogo brand={appBrand} size={20} /> : <Bot />}
          </IconBox>
          <div className="flex min-w-0 flex-col gap-1 break-words">
            <h2 className="font-head text-[20px] leading-[1.2] font-semibold tracking-[-0.4px] text-kit-text">{showsApp ? `Connected: ${appName}` : `Install in ${name}`}</h2>
            <span className="text-[13px] leading-[1.45] text-kit-muted">{showsApp ? "It can work in Meerko when you ask it to." : "You sign in once in your browser. No key or password to copy."}</span>
          </div>
        </div>
        <div className="flex flex-col gap-4 px-4 py-5 sm:px-5">
          {showsApp ? (
            <Callout tone="success" label="Done" title={snap.app ? `${snap.app.name} signed in to Meerko ${ago(snap.app.at)}.` : "An AI is using Meerko."}>
              {wasConnected ? "This step ticked itself. Nothing to do here." : "Meerko noticed the connection. You can continue."}
            </Callout>
          ) : (
            <>
              <Install agent={agent} urls={urls} />
              <Details>
                <p>
                  Meerko is a remote MCP server at <span className="font-label text-kit-text">{urls.mcp}</span> (Streamable HTTP, OAuth 2.1, no API key).
                </p>
              </Details>
            </>
          )}
        </div>
        <Listening on={!connected} done={connected} href={DOCS[agent] ?? "/docs/mcp-clients"}>
          {showsApp ? `${appName} is connected` : connected ? `${appName} is connected. Add ${name} the same way whenever you like.` : `Listening for ${name} to connect…`}
        </Listening>
      </Card>
    </>
  );
}

function Num({ n, children }: { n: number; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="font-label text-[12px] leading-[23px] font-medium text-kit-accent-ink">{String(n).padStart(2, "0")}</span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-3 text-[15px] leading-[23px] text-kit-text *:max-w-full">{children}</div>
    </div>
  );
}

function Install({ agent, urls }: { agent: AgentChoice; urls: { mcp: string } }) {
  /** The step's own funnel event, and the one every link to an official listing sends. */
  const listingClicked = (client: ListedClient) => {
    capture("onboarding_install_clicked", { agent });
    captureListingClick(client, "onboarding");
  };
  // The listings only connect Meerko Cloud: any other install is added by its own address.
  if ((agent === "claude" || agent === "chatgpt") && !isListedServer(urls.mcp)) {
    const name = agentLabel(agent);
    return (
      <>
        <Num n={1}>
          <span>Add Meerko to {name} as a custom connector, with this address.</span>
          <CopyField wrap label="Meerko's address" value={urls.mcp} />
          <ButtonLink href={OWN_SERVER_STEPS[agent]} target="_blank" rel="noopener" onClick={() => capture("onboarding_install_clicked", { agent })} variant="accent" icon={<ArrowUpRight aria-hidden />}>
            Steps for {name}
          </ButtonLink>
        </Num>
        <Num n={2}>
          <span>{name} sends you back here to sign in: click Allow, and this page notices.</span>
        </Num>
      </>
    );
  }
  switch (agent) {
    case "claude":
      return (
        <>
          <Num n={1}>
            <span>Open Meerko&apos;s plugin page in Claude and press Add.</span>
            <ButtonLink href={OFFICIAL_LISTINGS.claude} target="_blank" rel="noopener" onClick={() => listingClicked("claude")} variant="accent" icon={<ArrowUpRight aria-hidden />}>
              Connect Claude to Meerko
            </ButtonLink>
          </Num>
          <Num n={2}>
            <span>Claude sends you back here to sign in: click Allow, and this page notices.</span>
          </Num>
        </>
      );
    case "chatgpt":
      return (
        <>
          <Num n={1}>
            <span>Open Meerko in ChatGPT&apos;s apps and connect it.</span>
            <ButtonLink href={OFFICIAL_LISTINGS.chatgpt} target="_blank" rel="noopener" onClick={() => listingClicked("chatgpt")} variant="accent" icon={<ArrowUpRight aria-hidden />}>
              Connect ChatGPT to Meerko
            </ButtonLink>
          </Num>
          <Num n={2}>
            <span>ChatGPT sends you back here to sign in: click Allow, and this page notices.</span>
          </Num>
        </>
      );
    case "claude_code":
      return (
        <>
          <Num n={1}>
            <span>Run this in a terminal.</span>
            <CopyField wrap value={`claude mcp add --transport http --scope user meerko ${urls.mcp}`} />
          </Num>
          <Num n={2}>
            <span>In Claude Code, type /mcp, pick meerko and sign in.</span>
          </Num>
        </>
      );
    case "codex":
      return (
        <>
          <Num n={1}>
            <span>Add the server.</span>
            <CopyField wrap value={`codex mcp add meerko --url ${urls.mcp}`} />
          </Num>
          <Num n={2}>
            <span>Then sign in.</span>
            <CopyField value="codex mcp login meerko" />
          </Num>
        </>
      );
    case "cursor":
      return (
        <>
          <Num n={1}>
            <span>Add Meerko to ~/.cursor/mcp.json.</span>
            <CopyField value={`{\n  "mcpServers": {\n    "meerko": { "url": "${urls.mcp}" }\n  }\n}`} />
          </Num>
          <Num n={2}>
            <span>Sign in from Cursor&apos;s MCP settings.</span>
          </Num>
        </>
      );
    default:
      return (
        <>
          <Num n={1}>
            <span>In your AI&apos;s settings, add a connector and paste this address.</span>
            <CopyField wrap label="Meerko's address" value={urls.mcp} />
          </Num>
          <Num n={2}>
            <span>
              It asks you to sign in to Meerko. Steps for Gemini CLI and others are in the{" "}
              <a href="/docs/mcp-clients" target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">
                docs
              </a>
              .
            </span>
          </Num>
        </>
      );
  }
}

// ---- Page 5: Find your first leads --------------------------------------------------------------------------------

function FindLeads({ headingRef, snap, aiName, client, prompts }: { headingRef: HeadingRef; snap: Snapshot; aiName: string; client: AgentChoice; prompts: string[] }) {
  const leads = snap.leads;
  return (
    <>
      <StepHeading
        label={stepOf(5)}
        title="Find your first leads"
        sub={`Paste the first one into ${aiName}, the way you'll work every day. We wrote it from your answers. Leads show up here as they're found.`}
        headingRef={headingRef}
      />
      <FirstPrompts name={aiName} client={client} prompts={prompts} location="onboarding" />
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={leads ? `${capsLabel} font-medium !text-kit-success` : capsLabel}>{leads ? `First leads · ${leads.count} found` : "First leads"}</span>
          {leads && <span className="min-w-0 font-label text-[12px] break-words text-kit-muted">saved to the table “{leads.table}”</span>}
        </div>
        {leads ? (
          leads.rows.map((r) => (
            <Row key={r.id} icon={<User />} title={r.name} sub={r.sub}>
              {r.fit !== null && (
                <span className="flex shrink-0 items-center gap-2 font-label text-[12px] text-kit-muted">
                  fit <FitRing score={r.fit} size={34} />
                </span>
              )}
            </Row>
          ))
        ) : (
          <Waiting listening="Listening for leads…">No leads yet. Once {aiName} starts finding them, the first ones appear here.</Waiting>
        )}
      </div>
    </>
  );
}

// ---- Page 6: Connect a mailbox ------------------------------------------------------------------------------------

function mailboxChoices(outlook: boolean) {
  const all: { value: MailboxChoice; label: string; icon: LucideIcon }[] = [
    { value: "gmail", label: "Gmail or Google Workspace", icon: Mail },
    { value: "outlook", label: "Outlook or Microsoft 365", icon: Mail },
    { value: "other", label: "Any other mailbox", icon: Server },
  ];
  return all.filter((c) => c.value !== "outlook" || outlook);
}

function Mailbox({
  headingRef,
  snap,
  pick,
  onPick,
  connect,
  error,
  justConnected,
}: {
  headingRef: HeadingRef;
  snap: Snapshot;
  pick: MailboxChoice;
  onPick: (c: MailboxChoice) => void;
  connect: { oauth: boolean; outlook: boolean };
  error: { provider: "gmail" | "outlook"; message: string } | null;
  justConnected: string | null;
}) {
  const connected = snap.onboarding.milestones.mailbox_connected;
  const sub: Record<MailboxChoice, string> = {
    gmail: connect.oauth ? "Sign in with Google. One click." : "With a Google app password, about two minutes.",
    outlook: "Sign in with Microsoft. One click.",
    other: "Zoho, Fastmail or your company's own email, with its password.",
  };
  return (
    <>
      <StepHeading label={stepOf(6)} title="Send from your own inbox" sub="One pick. Meerko sends from a mailbox you already have, so replies land where you read them." headingRef={headingRef} />
      {connected ? (
        <Callout tone="success" label="Connected" title={`Meerko sends from ${justConnected ?? snap.mailbox ?? "your mailbox"}.`}>
          Change it or add more any time in Settings.
        </Callout>
      ) : (
        <>
          {error && (
            <Callout tone="error" label={error.provider === "outlook" ? "Outlook not connected" : "Gmail not connected"} title={error.message} />
          )}
          <div role="radiogroup" aria-label="Your mailbox" className="flex flex-col gap-2.5">
            {mailboxChoices(connect.outlook).map((c, i) => (
              <Tile
                key={c.value}
                letter={LETTERS[i]}
                selected={pick === c.value && !(error && error.provider === c.value)}
                error={!!error && error.provider === c.value}
                multi={false}
                onClick={() => onPick(c.value)}
                mark={<c.icon />}
              >
                <span className="flex min-w-0 flex-1 flex-col py-0.5">
                  <span className={`text-[15px] leading-[1.45] ${pick === c.value && error?.provider !== c.value ? "font-semibold" : ""}`}>{c.label}</span>
                  <span className="text-[13px] leading-[1.45] text-kit-muted">{sub[c.value]}</span>
                </span>
              </Tile>
            ))}
          </div>
          {!error && (
            <Callout label="Nothing sends without your OK" title="You approve the first emails on the next step.">
              Every mailbox gets a daily limit and a send window. Disconnect any time in Settings.
            </Callout>
          )}
        </>
      )}
    </>
  );
}

// ---- Page 7: Approve your first emails ----------------------------------------------------------------------------

function Approve({ headingRef, snap, aiName }: { headingRef: HeadingRef; snap: Snapshot; aiName: string }) {
  const seq = snap.sequence;
  const [tab, setTab] = useState(0);
  const { started } = snap;

  if (!seq || !seq.steps.length) {
    return (
      <>
        <StepHeading label={stepOf(7)} title="Approve your first emails" sub={`Ask ${aiName} to write them. They show up here to read before anything is sent.`} headingRef={headingRef} />
        <CopyField wrap label={`Paste into ${aiName}`} value={DRAFT_SEQUENCE_PROMPT} />
        <Waiting listening="Listening for your first emails…">
          No emails yet. Or{" "}
          <Link href="/app/sequences/new" className={`rounded-sm font-medium text-kit-text underline underline-offset-4 ${focusRing}`}>
            write the sequence in the dashboard
          </Link>
          .
        </Waiting>
      </>
    );
  }

  const names = (i: number) => (i === 0 ? "Intro" : i === seq.steps.length - 1 ? "Last note" : "Follow-up");
  const s = seq.steps[Math.min(tab, seq.steps.length - 1)];
  const count = seq.enrolled || snap.leads?.count || 0;
  return (
    <>
      <StepHeading
        label={stepOf(7)}
        title={started ? "Your first emails are on their way" : "Approve your first emails"}
        sub={
          started
            ? "The sequence is running. Follow-ups wait for your OK in the Inbox."
            : `${aiName === "your AI" ? "Your AI" : aiName} wrote ${seq.steps.length === 1 ? "an email" : `${seq.steps.length} emails`}${count ? ` for your ${count} leads` : ""}. Read the first, change what you like. Nothing is sent before you approve.`
        }
        headingRef={headingRef}
      />
      {seq.nobody && !started && (
        <Callout label="No email yet" title={seq.nobody.findable ? "These leads have no email address yet, so nobody can get this." : "Meerko has no working email address for these leads."}>
          {seq.nobody.findable
            ? `Meerko can search for ${seq.nobody.findable > FIND_EMAILS_PER_PRESS ? `the first ${FIND_EMAILS_PER_PRESS}` : seq.nobody.findable === 1 ? "it" : "them"} now. ${findEmailsCost(seq.nobody.cost)} If you skip this, nothing is sent.`
            : `Ask ${aiName} to find other leads. Nothing is sent until someone can get it.`}
        </Callout>
      )}
      {/* Phones show the first email only, as in the design's phone frame; the full sequence is a tap on Edit. */}
      <div role="tablist" aria-label="The emails" className="hidden gap-2.5 sm:grid" style={{ gridTemplateColumns: `repeat(${Math.min(seq.steps.length, 4)}, minmax(0, 1fr))` }}>
        {seq.steps.slice(0, 4).map((st, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={tab === i}
            onClick={() => setTab(i)}
            className={`flex min-h-[46px] items-center gap-2.5 px-3 py-2 text-left text-kit-text transition-colors ${focusRing} ${tab === i ? `${pickedBox} font-semibold` : `${box} hover:border-kit-dim`}`}
          >
            <span className={`shrink-0 font-label text-[12px] font-normal uppercase ${tab === i ? "text-kit-accent-ink" : "text-kit-muted"}`}>Day {st.day}</span>
            <span className="truncate text-[15px]">{names(i)}</span>
          </button>
        ))}
      </div>
      <Card>
        <div className="flex flex-col gap-1 border-b border-kit-line px-4 py-4 break-words sm:px-5">
          {seq.to && (
            <span className="font-label text-[12px] leading-[1.4] text-kit-muted">
              <span className="sm:hidden">Day {s.day} · </span>To {seq.to.name}
              {seq.to.sub ? ` · ${seq.to.sub}` : ""}
              {count ? ` · 1 of ${count}` : ""}
            </span>
          )}
          <h2 className="font-head text-[20px] leading-[1.3] font-semibold tracking-[-0.4px] text-kit-text">{s.subject || (tab > 0 ? "(Same thread, no new subject)" : "(No subject)")}</h2>
        </div>
        <p className="px-4 py-5 text-[15px] leading-[1.6] break-words whitespace-pre-wrap text-kit-text sm:px-5">{s.body}</p>
        <div className="flex flex-wrap items-center gap-2 border-t border-kit-line bg-kit-surface px-4 py-3 sm:px-5">
          <ButtonLink href={`/app/sequences/${seq.id}`} icon={<Pencil aria-hidden />}>
            Edit
          </ButtonLink>
          <span onClickCapture={() => capture("onboarding_rewrite_copied", {})}>
            <CopyButton
              text={rewritePrompt(seq.name)}
              label={`Ask ${aiName === "your AI" ? "your AI" : aiName} to rewrite`}
              done="Copied: paste it into your AI"
              className={buttonClass()}
            />
          </span>
          <span className="min-w-0 text-[13px] leading-[1.45] break-words text-kit-muted sm:ml-auto">
            {snap.mailbox ? `From ${snap.mailbox} · first sends in your next send window` : "Connect a mailbox to send"}
          </span>
        </div>
      </Card>
      {!seq.hasMailbox && !seq.nobody && !started && (
        <Callout label="No mailbox yet" title="Save it as a draft for now.">
          Your emails go out once a mailbox is connected and you approve them.
        </Callout>
      )}
    </>
  );
}

// ---- Page 8: Done -------------------------------------------------------------------------------------------------

function TodoIcon({ step }: { step: FlowStep }) {
  const Icon = { sells_to: Users, connect_ai: Sparkles, find_leads: User, approve_emails: Send }[step as string] ?? Mail;
  return <Icon />;
}

function Done({ headingRef, snap, aiName, go }: { headingRef: HeadingRef; snap: Snapshot; aiName: string; go: (s: FlowStep) => void }) {
  const m = snap.onboarding.milestones;
  const rows: { step: FlowStep; title: string; done: boolean; doneSub: string; todo: string; action: string }[] = [
    { step: "sells_to", title: "Who you sell to", done: m.icp_set, doneSub: "saved", todo: "Pick who you sell to, so leads are scored against it.", action: "Set it now" },
    { step: "connect_ai", title: snap.app?.name ?? "Your AI", done: m.ai_client_connected, doneSub: "connected", todo: "Claude, ChatGPT, Cursor or another AI.", action: "Connect now" },
    {
      step: "find_leads",
      title: "First leads",
      done: m.leads_found,
      doneSub: snap.leads ? `${snap.leads.count} in “${snap.leads.table}”` : "found",
      todo: "Ask your AI for people who fit who you sell to.",
      action: "Find them now",
    },
    { step: "connect_mailbox", title: "Connect a mailbox", done: m.mailbox_connected, doneSub: snap.mailbox ?? "connected", todo: "Skipped. Gmail, Outlook or any other mailbox.", action: "Connect now" },
    {
      step: "approve_emails",
      title: "First emails",
      // A draft waiting only for a mailbox counts as written: the mailbox is what's left.
      done: snap.started || (!!snap.sequence && !snap.sequence.nobody && !m.mailbox_connected),
      doneSub: snap.started ? "approved and started" : `${snap.sequence?.steps.length ?? 0} steps, saved as a draft`,
      todo: snap.sequence?.nobody ? "Written, but these leads have no email address yet." : snap.sequence ? "Written and saved as a draft: read them and approve." : "Ask your AI to write them, then approve them.",
      action: snap.sequence?.nobody?.findable ? "Find their emails" : snap.sequence?.nobody ? "See the emails" : snap.sequence ? "Approve now" : "Write them now",
    },
  ];
  const allDone = rows.every((r) => r.done) && snap.started;

  if (allDone) {
    return (
      <>
        <StepHeading label="All set" title="Meerko is on lookout" sub={`From here on you run Meerko from ${aiName}. Try “Who replied to my first sequence?” tomorrow.`} headingRef={headingRef} />
        <div className="flex flex-col gap-2.5">
          {[
            { icon: Send, title: "Your first emails go out", sub: "From your mailbox, a few minutes apart, inside your send window." },
            { icon: MessageCircle, title: "When someone replies", sub: "Meerko stops their sequence and sorts the reply; your AI drafts the answer." },
            { icon: Sun, title: "Every morning", sub: "A short digest: who replied, what's waiting for your OK." },
          ].map((r) => (
            <Row key={r.title} icon={<r.icon />} title={r.title} sub={r.sub} />
          ))}
        </div>
      </>
    );
  }

  const todo = rows.filter((r) => !r.done);
  const onlyMailbox = todo.length === 1 && todo[0].step === "connect_mailbox";
  const title = onlyMailbox ? "One step left: your mailbox" : `Almost set: ${todo.length} step${todo.length === 1 ? "" : "s"} left`;
  const sub = onlyMailbox
    ? `Your first emails are written${snap.sequence ? " and saved as a draft" : ""}. Connect a mailbox and they go out once you approve them.`
    : "Everything you skipped stays on your Overview, ticking itself as you go.";
  const ordered = [...todo, ...rows.filter((r) => r.done)];
  return (
    <>
      <StepHeading label={`Almost set · ${Math.max(todo.length, 1)} step${todo.length > 1 ? "s" : ""} left`} title={title} sub={sub} headingRef={headingRef} />
      <div className="flex flex-col gap-2.5">
        {ordered.map((r, i) =>
          r.done ? (
            <Row key={r.step} icon={<Check />} title={r.title} sub={r.doneSub} />
          ) : (
            <Row key={r.step} icon={<TodoIcon step={r.step} />} title={<span className="font-semibold">{r.title}</span>} sub={r.todo}>
              {/* The first thing left is the screen's black button. */}
              <Button variant={i === 0 ? "primary" : "outline"} onClick={() => go(r.step)} className="w-full sm:w-auto">
                {r.action}
              </Button>
            </Row>
          ),
        )}
      </div>
    </>
  );
}
