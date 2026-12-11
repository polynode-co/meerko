"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  Calculator,
  Check,
  CheckCircle2,
  Code,
  Crown,
  Ellipsis,
  Info,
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
import { CopyButton } from "@/app/app/settings/dialog";
import { ConnectForm } from "@/components/app/mailbox-connect";
import { GitHubIcon, LogoMark } from "@/components/ui/brand";
import {
  AGENT_CHOICES,
  agentLabel,
  DRAFT_SEQUENCE_PROMPT,
  findLeadsPrompt,
  FLOW,
  FOUND_VIA_CHOICES,
  LETTERS,
  listing,
  PERSONA_CHOICES,
  QUESTION_COUNT,
  rewritePrompt,
  websiteHost,
  type AgentChoice,
  type Choice,
  type FlowStep,
  type Persona,
} from "@/lib/onboarding-flow";
import { approveAndStart, connectGmailHere, connectOutlookHere, saveAnswers, saveSellsTo, snapshot, type Snapshot } from "./actions";

/**
 * The full-page onboarding after sign-up: eight pages, one at a time, over nothing else. Built on Antwork's onboarding
 * questionnaire (polynode-co/antwork src/components/onboarding): the progress bar, the lettered option tiles, Back,
 * Continue and "press Enter"; adapted to Meerko's saffron and ink. The mascot in the designs' top-right corner is left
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
  urls: { mcp: string; claude: string; chatgpt: string };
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
    approve_emails: m.sequence_started,
    done: step === "done",
  };

  // Keep reading the workspace while a page waits on something outside it.
  const refresh = useCallback(async () => {
    try {
      setSnap(await snapshot());
    } catch {
      // A blip: the next tick tries again.
    }
  }, []);
  useEffect(() => {
    if (!LIVE.includes(step)) return;
    const id = setInterval(refresh, POLL_MS);
    return () => clearInterval(id);
  }, [step, refresh]);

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
    if (!res.ok) return setError(res.error);
    await refresh();
    complete({ approved: res.approved });
  }, [snap.sequence, refresh, complete]);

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
              label: `${mailboxError ? "Try " : "Connect "}${mailboxPick === "gmail" ? "Gmail" : mailboxPick === "outlook" ? "Outlook" : "mailbox"}${mailboxError ? " again" : ""}`,
              icon: "arrow",
              disabled: false,
              run: startMailbox,
            };
      case "approve_emails":
        if (m.sequence_started) return { label: "Continue", icon: "arrow", disabled: false, run: () => complete() };
        return { label: "Approve and start", short: "Approve", icon: "check", disabled: busy || !snap.sequence || !snap.sequence.hasMailbox || !snap.sequence.steps.length, run: approve };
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
        return m.sequence_started ? null : { label: snap.sequence ? "Save as draft" : "Skip this step", short: snap.sequence ? "Draft" : "Skip", run: () => skip(snap.sequence ? "save_as_draft" : "skip_step") };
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
          <label className="flex flex-col gap-1.5">
            <span className={mono}>Your website (optional)</span>
            <input
              value={state.website}
              onChange={(e) => setState((s) => ({ ...s, website: e.target.value.slice(0, 200) }))}
              inputMode="url"
              placeholder="yourcompany.com"
              className="w-full rounded-[6px] border-[1.5px] border-lk-line bg-white px-3.5 py-3 text-[16px] text-lk-fg placeholder:text-lk-dim focus:border-lk-fg focus:outline-none"
            />
            <span className="text-[12.5px] text-lk-dim">Your AI reads it once to learn what you sell. Change who you sell to later in Settings.</span>
          </label>
        </Question>
      );
      break;
    case "connect_ai":
      page = <ConnectAi headingRef={headingRef} picked={picked} snap={snap} urls={urls} />;
      break;
    case "find_leads":
      page = <FindLeads headingRef={headingRef} snap={snap} aiName={state.agents[0] ? agentLabel(state.agents[0]) : snap.app?.name ?? "your AI"} prompt={findLeadsPrompt(state.personas, state.website)} />;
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
    // `ws3`: the dashboard's light tokens. `data-ph-mask`: leads and emails are prospects' data, masked in replays.
    <div className="ws3 flex min-h-dvh flex-col bg-ws-head font-sans text-lk-fg">
      <div className="flex shrink-0 gap-1.5 px-4 pt-6 sm:px-12" aria-hidden>
        {FLOW.map((s) => (
          <div key={s} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${doneOf[s] || s === step ? "bg-ws-acc" : "bg-ws-soft"}`} />
        ))}
      </div>

      <header className="flex shrink-0 items-center justify-between px-4 py-[18px] sm:px-12">
        <span className="flex items-center gap-2">
          <LogoMark size={22} />
          <span className="text-[17px] font-bold tracking-tight text-lk-fg">meerko</span>
        </span>
        {step !== "done" && (
          <button type="button" onClick={leave} className="text-[13px] text-lk-muted hover:text-lk-fg">
            Skip for now
          </button>
        )}
      </header>

      <main data-ph-mask className="flex min-h-0 flex-1 flex-col overflow-auto px-4 sm:px-8">
        <div className="mx-auto my-auto flex w-full max-w-[760px] flex-col gap-7 py-8">
          {hydrated && page}
          {error && (
            <p role="alert" className="text-[13px] text-ws-red">
              {error}
            </p>
          )}
        </div>
      </main>

      <footer className="sticky bottom-0 flex shrink-0 items-center gap-3.5 border-t border-lk-line bg-ws-head px-4 pt-4 pb-5 sm:border-0 sm:px-12 sm:pb-7">
        {index > 0 && step !== "done" && (
          <button type="button" onClick={back} className="inline-flex items-center gap-1.5 rounded-[4px] border-[1.5px] border-lk-line bg-white px-3.5 py-2.5 text-[14px] font-medium text-lk-fg hover:border-lk-fg">
            <ArrowLeft className="size-3.5" aria-hidden />
            Back
          </button>
        )}
        <span className="flex-1" />
        {secondary && (
          <button type="button" onClick={secondary.run} className="text-[14px] text-lk-muted hover:text-lk-fg">
            <span className="sm:hidden">{secondary.short}</span>
            <span className="hidden sm:inline">{secondary.label}</span>
          </button>
        )}
        <span className="hidden font-mono text-[12px] text-lk-dim sm:inline" aria-hidden>
          press Enter ↵
        </span>
        <button
          type="button"
          onClick={primary.run}
          disabled={primary.disabled}
          className="inline-flex items-center gap-2 rounded-[4px] border-[1.5px] border-lk-fg bg-ws-acc px-[22px] py-3 whitespace-nowrap text-[15px] font-semibold text-lk-fg shadow-[0_3px_0_0_var(--color-lk-fg)] transition-[transform,box-shadow] duration-100 hover:-translate-y-px hover:shadow-[0_4px_0_0_var(--color-lk-fg)] active:translate-y-[3px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-[0_3px_0_0_var(--color-lk-fg)]"
        >
          <span className="sm:hidden">{primary.short ?? primary.label}</span>
          <span className="hidden sm:inline">{primary.label}</span>
          {primary.icon === "check" ? <Check className="size-4" strokeWidth={2.5} aria-hidden /> : <ArrowRight className="size-4" strokeWidth={2.5} aria-hidden />}
        </button>
      </footer>

      {mailboxDialog && (
        <ConnectForm
          oauth={false}
          outlook={false}
          initialProvider={mailboxDialog}
          onCancel={() => setMailboxDialog(null)}
          onDone={() => {
            setMailboxDialog(null);
            void refresh();
          }}
        />
      )}
    </div>
  );
}

// ---- Shared pieces ------------------------------------------------------------------------------------------------

const mono = "font-mono text-[11px] font-medium tracking-[0.13em] text-lk-dim uppercase";
const card = "overflow-hidden rounded-[6px] border-[1.5px] border-lk-fg bg-white shadow-[0_3px_0_0_var(--color-lk-line)]";

type HeadingRef = React.RefObject<HTMLHeadingElement | null>;

function Head({ eyebrow, title, sub, headingRef }: { eyebrow: string; title: ReactNode; sub: ReactNode; headingRef: HeadingRef }) {
  return (
    <div className="flex flex-col gap-3">
      <span className="font-mono text-[11px] font-semibold tracking-[0.13em] text-ws-acc-ink uppercase">{eyebrow}</span>
      <h1 ref={headingRef} tabIndex={-1} className="font-display text-[30px] leading-[1.1] font-bold tracking-[-0.02em] text-lk-fg outline-none sm:text-[40px]">
        {title}
      </h1>
      <p className="text-[15px] leading-[1.5] text-lk-muted">{sub}</p>
    </div>
  );
}

const stepOf = (n: number) => `Step ${n} of ${QUESTION_COUNT}`;

function Question({ n, title, sub, headingRef, children }: { n: number; title: string; sub: string; headingRef: HeadingRef; children: ReactNode }) {
  return (
    <>
      <Head eyebrow={stepOf(n)} title={title} sub={sub} headingRef={headingRef} />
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
          <span className={`flex-1 text-[15px] text-lk-fg ${selected(c.value) ? "font-semibold" : ""}`}>{c.label}</span>
        </Tile>
      ))}
    </div>
  );
}

function Mark({ choice }: { choice: Choice<string> }) {
  const Icon = choice.icon ? ICONS[choice.icon] : null;
  return (
    <span className={`flex size-[30px] shrink-0 items-center justify-center rounded-[6px] ${choice.logo ? "bg-white" : "border border-lk-line bg-ws-head"}`} aria-hidden>
      {choice.logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- a 20px mark; next/image adds nothing here
        <img src={choice.logo} alt="" width={20} height={20} className="size-5 object-contain" />
      ) : (
        Icon && <Icon className="size-4 text-lk-muted" />
      )}
    </span>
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
      className={`flex min-h-14 w-full items-center gap-3 rounded-[6px] border-[1.5px] px-3.5 py-2 text-left transition-[border-color,background-color,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-lk-fg focus-visible:ring-offset-2 ${
        selected ? "border-ws-acc bg-ws-acc-soft shadow-[0_3px_0_0_var(--color-ws-acc)]" : error ? "border-ws-red bg-white" : "border-lk-line bg-white hover:border-lk-fg"
      }`}
    >
      {mark}
      {children}
      <span
        className={`flex size-[22px] shrink-0 items-center justify-center rounded-[4px] border font-mono text-[11px] ${selected ? "border-ws-acc bg-ws-acc text-lk-fg" : "border-lk-line bg-white text-lk-dim"}`}
        aria-hidden
      >
        {selected ? <Check className="size-[13px]" strokeWidth={3} /> : letter}
      </span>
    </button>
  );
}

function Callout({ tone, label, title, children }: { tone: "acc" | "green" | "red"; label: string; title: ReactNode; children?: ReactNode }) {
  const look = { acc: "border-ws-acc bg-ws-acc-soft text-ws-acc-ink", green: "border-ws-green bg-ws-green-soft text-ws-green", red: "border-ws-red bg-ws-red-soft text-ws-red" }[tone];
  const Icon = tone === "green" ? CheckCircle2 : tone === "red" ? AlertTriangle : Info;
  return (
    <div className={`flex gap-3 rounded-[4px] border-l-2 px-4 py-3.5 ${look}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="flex min-w-0 flex-col gap-1">
        <span className="font-mono text-[10.5px] font-semibold tracking-[0.13em] uppercase">{label}</span>
        <span className="text-[14px] font-semibold text-lk-fg">{title}</span>
        {children && <span className="text-[13px] text-lk-muted">{children}</span>}
      </div>
    </div>
  );
}

function CopyField({ label, value }: { label?: string; value: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <span className={mono}>{label}</span>}
      <span className="flex items-stretch overflow-hidden rounded-[4px] border border-lk-line bg-ws-soft">
        <code className="min-w-0 flex-1 overflow-x-auto px-3 py-2.5 font-mono text-[12.5px] whitespace-pre text-lk-fg">{value}</code>
        <CopyButton text={value} className="inline-flex shrink-0 items-center gap-1.5 border-l border-lk-line bg-white px-3 text-[13px] font-medium text-lk-fg hover:bg-ws-head" />
      </span>
    </div>
  );
}

function Listening({ on, done, children, href }: { on: boolean; done: boolean; children: ReactNode; href?: string }) {
  return (
    <div className="flex items-center gap-2.5 border-t border-lk-line bg-ws-soft px-5 py-3 text-[13px] text-lk-muted" role="status">
      <span className={`size-2 shrink-0 rounded-full ${done ? "bg-ws-green" : on ? "animate-pulse bg-ws-acc" : "bg-lk-gray"}`} aria-hidden />
      <span className="flex-1">{children}</span>
      {href && (
        <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-lk-fg hover:underline">
          Troubleshoot <ArrowUpRight className="size-3.5" />
        </a>
      )}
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

/** The AI an OAuth app's registered name points at ("ChatGPT", "Claude Code"…), if it's one the page knows. */
function agentOf(appName: string | undefined): AgentChoice | null {
  const n = appName?.toLowerCase() ?? "";
  if (!n) return null;
  if (n.includes("claude code")) return "claude_code";
  if (n.includes("claude")) return "claude";
  if (n.includes("chatgpt") || n.includes("openai")) return "chatgpt";
  return (["codex", "cursor", "gemini", "grok"] as const).find((a) => n.includes(a)) ?? null;
}

function ConnectAi({ headingRef, picked: asked, snap, urls }: { headingRef: HeadingRef; picked: AgentChoice[]; snap: Snapshot; urls: { mcp: string; claude: string; chatgpt: string } }) {
  const connected = snap.onboarding.milestones.ai_client_connected;
  // Whether it was already connected when this page opened (signed up from an AI), or connected while it was open.
  const [wasConnected] = useState(connected);
  // The AI that connected comes first, ticked, even if they didn't pick it.
  const app = connected ? agentOf(snap.app?.name) : null;
  const picked = app ? [app, ...asked.filter((a) => a !== app)] : asked;
  const [agent, setAgent] = useState<AgentChoice>(picked[0]);
  const showsApp = connected && (agent === app || !app);
  const name = agentLabel(agent);
  const appName = snap.app?.name ?? "Your AI";

  const title = wasConnected ? `${appName} is already connected` : connected ? `${appName} is connected` : `Connect ${name} to Meerko`;
  const sub = wasConnected
    ? "This step is done: Meerko is already in your AI. Add another AI only if you use one."
    : connected
      ? "That's it. Continue when you're ready."
      : picked.length > 1
        ? `You picked ${listing(picked.map(agentLabel))}. Start with one; this page moves on as soon as it's connected.`
        : "This page moves on as soon as it's connected.";

  return (
    <>
      <Head eyebrow={stepOf(4)} title={title} sub={sub} headingRef={headingRef} />
      {picked.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className={mono}>You picked</span>
          {picked.map((a) => {
            const choice = AGENT_CHOICES.find((c) => c.value === a)!;
            return (
              <button
                key={a}
                type="button"
                onClick={() => setAgent(a)}
                aria-pressed={a === agent}
                className={`inline-flex items-center gap-2 rounded-[4px] border-[1.5px] px-2.5 py-1.5 text-[13.5px] ${a === agent ? "border-ws-acc bg-ws-acc-soft font-semibold" : "border-lk-line bg-white hover:border-lk-fg"}`}
              >
                <Mark choice={choice} />
                {choice.label}
                {a === app && <Check className="size-3.5 text-ws-green" aria-label="connected" />}
              </button>
            );
          })}
        </div>
      )}

      <div className={card}>
        <div className="flex items-center gap-3.5 border-b border-lk-line px-5 py-4">
          <Mark choice={AGENT_CHOICES.find((c) => c.value === agent)!} />
          <div className="flex flex-col">
            <span className="font-display text-[20px] font-bold tracking-[-0.01em]">{showsApp ? `Connected: ${appName}` : `Install in ${name}`}</span>
            <span className="font-mono text-[10.5px] tracking-[0.13em] text-lk-dim uppercase">Streamable HTTP · OAuth 2.1 · no API key</span>
          </div>
        </div>
        <div className="flex flex-col gap-4 px-5 py-5">
          {showsApp ? (
            <Callout tone="green" label="Done" title={snap.app ? `${snap.app.name} signed in to Meerko ${ago(snap.app.at)}.` : "An AI is using Meerko."}>
              {wasConnected ? "This step ticked itself. Nothing to do here." : "Meerko noticed the connection. You can continue."}
            </Callout>
          ) : (
            <Install agent={agent} urls={urls} />
          )}
        </div>
        <Listening on={!connected} done={connected} href={DOCS[agent] ?? "/docs/mcp-clients"}>
          {showsApp ? `${appName} is connected` : connected ? `${appName} is connected. Add ${name} the same way whenever you like.` : `Listening for ${name} to connect…`}
        </Listening>
      </div>
    </>
  );
}

function Num({ n, children }: { n: number; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="pt-0.5 font-mono text-[12px] font-semibold text-ws-acc-ink">{String(n).padStart(2, "0")}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-3 text-[14px] text-lk-fg">{children}</div>
    </div>
  );
}

function Install({ agent, urls }: { agent: AgentChoice; urls: { mcp: string; claude: string; chatgpt: string } }) {
  const button = "inline-flex w-fit items-center gap-2 rounded-[4px] border-[1.5px] border-lk-fg bg-ws-acc px-4 py-2.5 text-[14px] font-semibold text-lk-fg shadow-[0_3px_0_0_var(--color-lk-fg)]";
  switch (agent) {
    case "claude":
      return (
        <>
          <Callout tone="acc" label="Good to know" title="Free Claude plans can add one custom connector.">
            Paid plans can add more. Meerko needs no API key: you sign in once.
          </Callout>
          <Num n={1}>
            <span>Click Connect. Claude opens its Add custom connector dialog with Meerko filled in.</span>
            <a href={urls.claude} target="_blank" rel="noopener" onClick={() => capture("onboarding_install_clicked", { agent })} className={button}>
              <ArrowUpRight className="size-4" /> Connect to Claude
            </a>
          </Num>
          <Num n={2}>
            <span>Or paste these two values in Settings → Connectors → Add custom connector, then click Add.</span>
            <CopyField label="Name" value="meerko" />
            <CopyField label="Remote MCP server URL" value={urls.mcp} />
          </Num>
        </>
      );
    case "chatgpt":
      return (
        <>
          <Num n={1}>
            <span>Open Meerko in ChatGPT&apos;s apps and connect it.</span>
            <a href={urls.chatgpt} target="_blank" rel="noopener" onClick={() => capture("onboarding_install_clicked", { agent })} className={button}>
              <ArrowUpRight className="size-4" /> Open in ChatGPT
            </a>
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
            <CopyField value={`claude mcp add --transport http --scope user meerko ${urls.mcp}`} />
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
            <CopyField value={`codex mcp add meerko --url ${urls.mcp}`} />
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
            <span>Any app that speaks MCP: add Meerko by this address.</span>
            <CopyField label="Remote MCP server URL" value={urls.mcp} />
          </Num>
          <Num n={2}>
            <span>
              It asks you to sign in to Meerko. Setup for Gemini CLI and others is in the{" "}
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

function FindLeads({ headingRef, snap, aiName, prompt }: { headingRef: HeadingRef; snap: Snapshot; aiName: string; prompt: string }) {
  const leads = snap.leads;
  return (
    <>
      <Head
        eyebrow={stepOf(5)}
        title="Find your first leads"
        sub={`Paste this into ${aiName}, the way you'll work every day. We wrote it from your answers. Leads show up here as they're found.`}
        headingRef={headingRef}
      />
      <CopyField label={`Paste into ${aiName}`} value={prompt} />
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`${mono} ${leads ? "text-ws-green" : ""}`}>{leads ? `First leads · ${leads.count} found` : "First leads"}</span>
          {leads && <span className="font-mono text-[11px] text-lk-dim">saved to the table “{leads.table}”</span>}
        </div>
        {leads ? (
          leads.rows.map((r) => (
            <div key={r.id} className="flex items-center gap-3 rounded-[6px] border-[1.5px] border-lk-line bg-white px-3.5 py-3">
              <span className="flex size-[30px] shrink-0 items-center justify-center rounded-[6px] border border-lk-line bg-ws-head" aria-hidden>
                <User className="size-4 text-lk-muted" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[15px] text-lk-fg">{r.name}</span>
                {r.sub && <span className="truncate text-[13px] text-lk-muted">{r.sub}</span>}
              </span>
              {r.fit !== null && <span className="rounded-[4px] bg-ws-green-soft px-2 py-1 font-mono text-[11px] font-semibold text-ws-green">fit {r.fit}</span>}
            </div>
          ))
        ) : (
          <div className="overflow-hidden rounded-[6px] border-[1.5px] border-dashed border-lk-line bg-white">
            <p className="px-4 py-5 text-[13.5px] text-lk-muted">No leads yet. Once {aiName} starts finding them, the first ones appear here.</p>
            <Listening on done={false}>
              Listening for leads…
            </Listening>
          </div>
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
    other: "IMAP and SMTP, with an app password.",
  };
  return (
    <>
      <Head eyebrow={stepOf(6)} title="Send from your own inbox" sub="One pick. Meerko sends from a mailbox you already have, so replies land where you read them." headingRef={headingRef} />
      {connected ? (
        <Callout tone="green" label="Connected" title={`Meerko sends from ${justConnected ?? snap.mailbox ?? "your mailbox"}.`}>
          Change it or add more any time in Connections.
        </Callout>
      ) : (
        <>
          {error && (
            <Callout tone="red" label={error.provider === "outlook" ? "Microsoft said no" : "Google said no"} title="Meerko didn't get permission to send.">
              {error.message}
            </Callout>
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
                mark={
                  <span className="flex size-[30px] shrink-0 items-center justify-center rounded-[6px] border border-lk-line bg-ws-head" aria-hidden>
                    <c.icon className="size-4 text-lk-muted" />
                  </span>
                }
              >
                <span className="flex flex-1 flex-col">
                  <span className="text-[15px] text-lk-fg">{c.label}</span>
                  <span className="text-[13px] text-lk-muted">{sub[c.value]}</span>
                </span>
              </Tile>
            ))}
          </div>
          {!error && (
            <Callout tone="acc" label="Nothing sends without your OK" title="You approve the first emails on the next step.">
              Every mailbox gets a daily limit and a send window. Disconnect any time from Connections.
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
  const started = snap.onboarding.milestones.sequence_started;

  if (!seq || !seq.steps.length) {
    return (
      <>
        <Head eyebrow={stepOf(7)} title="Approve your first emails" sub={`Ask ${aiName} to write them. They show up here to read before anything is sent.`} headingRef={headingRef} />
        <CopyField label={`Paste into ${aiName}`} value={DRAFT_SEQUENCE_PROMPT} />
        <div className="overflow-hidden rounded-[6px] border-[1.5px] border-dashed border-lk-line bg-white">
          <p className="px-4 py-5 text-[13.5px] text-lk-muted">
            No emails yet. Or{" "}
            <Link href="/app/sequences/new" className="font-medium text-lk-fg underline underline-offset-2">
              write the sequence in the dashboard
            </Link>
            .
          </p>
          <Listening on done={false}>
            Listening for your first emails…
          </Listening>
        </div>
      </>
    );
  }

  const names = (i: number) => (i === 0 ? "Intro" : i === seq.steps.length - 1 ? "Last note" : "Follow-up");
  const s = seq.steps[Math.min(tab, seq.steps.length - 1)];
  const count = seq.enrolled || snap.leads?.count || 0;
  return (
    <>
      <Head
        eyebrow={stepOf(7)}
        title={started ? "Your first emails are on their way" : "Approve your first emails"}
        sub={
          started
            ? "The sequence is running. Follow-ups wait for your OK in the Inbox."
            : `${aiName === "your AI" ? "Your AI" : aiName} wrote ${seq.steps.length === 1 ? "an email" : `${seq.steps.length} emails`}${count ? ` for your ${count} leads` : ""}. Read the first, change what you like. Nothing is sent before you approve.`
        }
        headingRef={headingRef}
      />
      {/* Phones show the first email only, as in the design's phone frame; the full sequence is a tap on Edit. */}
      <div role="tablist" aria-label="The emails" className="hidden gap-2.5 sm:grid" style={{ gridTemplateColumns: `repeat(${Math.min(seq.steps.length, 4)}, minmax(0, 1fr))` }}>
        {seq.steps.slice(0, 4).map((st, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={tab === i}
            onClick={() => setTab(i)}
            className={`flex items-center gap-2.5 rounded-[6px] border-[1.5px] px-3.5 py-3 text-left ${tab === i ? "border-ws-acc bg-ws-acc-soft shadow-[0_3px_0_0_var(--color-ws-acc)]" : "border-lk-line bg-white hover:border-lk-fg"}`}
          >
            <span className="font-mono text-[11px] text-lk-dim uppercase">Day {st.day}</span>
            <span className="truncate text-[15px] text-lk-fg">{names(i)}</span>
          </button>
        ))}
      </div>
      <div className={card}>
        <div className="flex flex-col gap-1 border-b border-lk-line px-5 py-4">
          {seq.to && (
            <span className="truncate font-mono text-[10.5px] tracking-[0.13em] text-lk-dim uppercase">
              <span className="sm:hidden">Day {s.day} · </span>To {seq.to.name}
              {seq.to.sub ? ` · ${seq.to.sub}` : ""}
              {count ? ` · 1 of ${count}` : ""}
            </span>
          )}
          <span className="font-display text-[19px] font-bold tracking-[-0.01em]">{s.subject || (tab > 0 ? "(Same thread, no new subject)" : "(No subject)")}</span>
        </div>
        <p className="px-5 py-5 text-[15px] leading-[1.6] whitespace-pre-wrap text-lk-fg">{s.body}</p>
        <div className="flex flex-wrap items-center gap-2.5 border-t border-lk-line bg-ws-soft px-5 py-3">
          <Link href={`/app/sequences/${seq.id}`} className="inline-flex items-center gap-1.5 rounded-[4px] border border-lk-line bg-white px-3 py-2 text-[14px] font-medium hover:border-lk-fg">
            <Pencil className="size-3.5" /> Edit
          </Link>
          <span onClickCapture={() => capture("onboarding_rewrite_copied", {})}>
            <CopyButton
              text={rewritePrompt(seq.name)}
              label={`Ask ${aiName === "your AI" ? "your AI" : aiName} to rewrite`}
              done="Copied: paste it into your AI"
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-lk-line bg-white px-3 py-2 text-[14px] font-medium hover:border-lk-fg"
            />
          </span>
          <span className="ml-auto font-mono text-[10.5px] tracking-[0.04em] text-lk-dim">
            {snap.mailbox ? `From ${snap.mailbox} · first sends in your next send window` : "Connect a mailbox to send"}
          </span>
        </div>
      </div>
      {!seq.hasMailbox && !started && (
        <Callout tone="acc" label="No mailbox yet" title="Save it as a draft for now.">
          Your emails go out once a mailbox is connected and you approve them.
        </Callout>
      )}
    </>
  );
}

// ---- Page 8: Done -------------------------------------------------------------------------------------------------

function Done({ headingRef, snap, aiName, go }: { headingRef: HeadingRef; snap: Snapshot; aiName: string; go: (s: FlowStep) => void }) {
  const m = snap.onboarding.milestones;
  const rows: { step: FlowStep; title: string; done: boolean; doneSub: string; todo: string; action: string }[] = [
    { step: "sells_to", title: "Who you sell to", done: m.icp_set, doneSub: "saved", todo: "Pick who you sell to, so leads are scored against it.", action: "Set it now" },
    { step: "connect_ai", title: snap.app?.name ?? "Your AI", done: m.ai_client_connected, doneSub: "connected", todo: "Claude, ChatGPT, Cursor or any MCP client.", action: "Connect now" },
    {
      step: "find_leads",
      title: "First leads",
      done: m.leads_found,
      doneSub: snap.leads ? `${snap.leads.count} in “${snap.leads.table}”` : "found",
      todo: "Ask your AI for people who fit who you sell to.",
      action: "Find them now",
    },
    { step: "connect_mailbox", title: "Connect a mailbox", done: m.mailbox_connected, doneSub: snap.mailbox ?? "connected", todo: "Skipped. Gmail, Outlook or any IMAP mailbox.", action: "Connect now" },
    {
      step: "approve_emails",
      title: "First emails",
      // A draft waiting only for a mailbox counts as written: the mailbox is what's left.
      done: m.sequence_started || (!!snap.sequence && !m.mailbox_connected),
      doneSub: m.sequence_started ? "approved and started" : `${snap.sequence?.steps.length ?? 0} steps, saved as a draft`,
      todo: snap.sequence ? "Written and saved as a draft: read them and approve." : "Ask your AI to write them, then approve them.",
      action: snap.sequence ? "Approve now" : "Write them now",
    },
  ];
  const allDone = rows.every((r) => r.done) && m.sequence_started;

  if (allDone) {
    return (
      <>
        <Head eyebrow="All set" title="Meerko is on lookout" sub={`From here on you run Meerko from ${aiName}. Try “Who replied to my first sequence?” tomorrow.`} headingRef={headingRef} />
        {[
          { icon: Send, title: "Your first emails go out", sub: "From your mailbox, a few minutes apart, inside your send window." },
          { icon: MessageCircle, title: "When someone replies", sub: "Meerko stops their sequence and sorts the reply; your AI drafts the answer." },
          { icon: Sun, title: "Every morning", sub: "A short digest: who replied, what's waiting for your OK." },
        ].map((r) => (
          <div key={r.title} className="flex items-center gap-3 rounded-[6px] border-[1.5px] border-lk-line bg-white px-3.5 py-3">
            <span className="flex size-[30px] shrink-0 items-center justify-center rounded-[6px] border border-lk-line bg-ws-head" aria-hidden>
              <r.icon className="size-4 text-lk-muted" />
            </span>
            <span className="flex flex-col">
              <span className="text-[15px] text-lk-fg">{r.title}</span>
              <span className="text-[13px] text-lk-muted">{r.sub}</span>
            </span>
          </div>
        ))}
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
      <Head eyebrow={`Almost set · ${Math.max(todo.length, 1)} step${todo.length > 1 ? "s" : ""} left`} title={title} sub={sub} headingRef={headingRef} />
      <div className="flex flex-col gap-2.5">
        {ordered.map((r) => (
          <div
            key={r.step}
            className={`flex flex-wrap items-center gap-3 rounded-[6px] border-[1.5px] px-3.5 py-3 ${!r.done ? "border-ws-acc bg-ws-acc-soft shadow-[0_3px_0_0_var(--color-ws-acc)]" : "border-lk-line bg-white"}`}
          >
            <span className="flex size-[30px] shrink-0 items-center justify-center rounded-[6px] border border-lk-line bg-white" aria-hidden>
              {r.done ? <Check className="size-4 text-lk-muted" /> : <Mail className="size-4 text-lk-muted" />}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className={`text-[15px] text-lk-fg ${!r.done ? "font-semibold" : ""}`}>{r.title}</span>
              <span className="text-[13px] text-lk-muted">{r.done ? r.doneSub : r.todo}</span>
            </span>
            {!r.done && (
              <button type="button" onClick={() => go(r.step)} className="rounded-[4px] bg-lk-fg px-3.5 py-2 text-[13px] font-semibold text-white">
                {r.action}
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
