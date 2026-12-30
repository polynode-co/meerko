"use client";

import {
  ArrowUpRight,
  Asterisk,
  CalendarClock,
  Check,
  CircleCheck,
  CircleDashed,
  CirclePause,
  CirclePlay,
  Ellipsis,
  MessageCircle,
  Minus,
  Play,
  Plus,
  TriangleAlert,
  Webhook,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { startTransition, useActionState, useEffect, useId, useState, useTransition, type FormEvent } from "react";
import type { Routine, RoutineRun, RoutineTrigger } from "@meerko/sdk";
import type { ActionResult } from "@/app/app/actions";
import { actions } from "@/components/app/act";
import { formatWhen } from "@/components/app/ui";
import { Button, focusRing } from "@/components/ui/button";
import { Card, CardHead, headLink } from "@/components/ui/card";
import { Chip, type ChipTone } from "@/components/ui/chip";
import { RadioRow, Toggle } from "@/components/ui/choice";
import { CopyButton, CopyField } from "@/components/ui/copy";
import { Details } from "@/components/ui/details";
import { ConfirmDialog, SidePanel } from "@/components/ui/dialog";
import { labelClass, Textarea, TextInput } from "@/components/ui/field";
import { Callout, Notice } from "@/components/ui/notice";
import { Table, TableHead, Td, Th, thText, Tr } from "@/components/ui/table";

const { createRoutine, deleteRoutine, runRoutine, setRoutineStatus, setRoutineTrigger, updateRoutine } = actions;

// Every routine in one table (a list on a narrow screen), the picked one's details and runs below it, and what starts
// it on the right.

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** `mark` is the small square in the routines list: a check or a cross inside, so it doesn't depend on its colour. */
const OUTCOME: Record<RoutineRun["outcome"], { text: string; tone: ChipTone; icon: LucideIcon; mark: { icon: LucideIcon; look: string } }> = {
  firing: { text: "starting", tone: "neutral", icon: CircleDashed, mark: { icon: Ellipsis, look: "bg-kit-soft text-kit-muted" } },
  fired: { text: "started", tone: "info", icon: CirclePlay, mark: { icon: Play, look: "bg-kit-info text-white" } },
  ran: { text: "ran", tone: "success", icon: CircleCheck, mark: { icon: Check, look: "bg-kit-success text-white" } },
  fire_failed: { text: "failed to start", tone: "danger", icon: TriangleAlert, mark: { icon: X, look: "bg-kit-danger text-white" } },
  missed: { text: "missed", tone: "danger", icon: TriangleAlert, mark: { icon: X, look: "bg-kit-danger text-white" } },
  no_callback: { text: "no check-in", tone: "note", icon: CircleDashed, mark: { icon: Minus, look: "bg-kit-danger-soft text-kit-danger" } },
};

const STARTED_BY: Record<RoutineTrigger, string> = {
  own_scheduler: "your AI's own schedule",
  claude_routine: "Meerko, through a Claude routine",
  chatgpt_events: "Meerko, through ChatGPT",
  webhook: "Meerko, by calling your app",
};

/** The table's short form, with a mark. */
const TRIGGER: Record<RoutineTrigger, { text: string; icon: LucideIcon }> = {
  own_scheduler: { text: "Your AI's schedule", icon: CalendarClock },
  claude_routine: { text: "Claude routine", icon: Asterisk },
  chatgpt_events: { text: "ChatGPT task", icon: MessageCircle },
  webhook: { text: "Webhook", icon: Webhook },
};

/** In the routine's own zone (UTC for a replies routine), so the server and the browser render the same text. */
function when(iso: string, timeZone = "UTC") {
  const text = new Date(iso).toLocaleString("en-GB", {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  return timeZone === "UTC" ? `${text} UTC` : text;
}

/** A form's `action` empties its fields after every answer, a refusal too. Sent this way, what was typed stays. */
const keepFields = (send: (data: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const data = new FormData(e.currentTarget);
  startTransition(() => send(data));
};

const radioList = "overflow-hidden rounded-kit border border-kit-line-strong";

/** Name, brief and when. Creates a routine in a side panel, or edits one inside its card. */
function RoutineForm({ routine, hasReplies, onDone }: { routine?: Routine; hasReplies: boolean; onDone: () => void }) {
  const [state, submit, pending] = useActionState<ActionResult | null, FormData>(routine ? updateRoutine : createRoutine, null);
  const [when, setWhen] = useState<Routine["when"]>(routine?.when ?? (hasReplies ? "schedule" : "replies"));
  const [timezone, setTimezone] = useState(routine?.cadence?.timezone ?? "");
  const id = useId();
  // The browser's zone, filled after hydration so the server render doesn't differ.
  useEffect(() => {
    if (!timezone) setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  }, [timezone]);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  const days = routine?.cadence?.days ?? [1, 2, 3, 4, 5];
  const repliesTaken = hasReplies && routine?.when !== "replies";

  const form = (
    <form id={id} onSubmit={keepFields(submit)} className="flex flex-col gap-5">
      {routine && <input type="hidden" name="id" value={routine.id} />}
      <input type="hidden" name="when" value={when} />
      <TextInput label="Name" name="name" required maxLength={80} defaultValue={routine?.name} placeholder="Answer new replies" />
      <Textarea
        label="Brief"
        hint="Your AI reads this brief at the start of every run, with nobody there to ask, so say everything it needs."
        name="brief"
        required
        maxLength={4000}
        rows={5}
        defaultValue={routine?.brief}
        placeholder="Find 10 new leads that match my ICP, find their emails, and add the ones with verified emails to my Q4 sequence. Tell me what you added."
        className="resize-y"
      />
      <fieldset className="min-w-0">
        <legend className={`${labelClass} pb-1.5`}>When</legend>
        <div className={radioList}>
          <RadioRow name="when-choice" checked={when === "replies"} disabled={repliesTaken} onChange={() => setWhen("replies")} hint={repliesTaken ? "this workspace has one" : undefined}>
            When new replies arrive
          </RadioRow>
          <RadioRow name="when-choice" checked={when === "schedule"} onChange={() => setWhen("schedule")}>
            On a schedule
          </RadioRow>
        </div>
      </fieldset>
      {when === "schedule" && (
        <>
          <fieldset className="min-w-0">
            <legend className={`${labelClass} pb-1.5`}>Days</legend>
            <span className="flex flex-wrap gap-1.5">
              {DAYS.map((d, i) => (
                <label
                  key={d}
                  className="relative cursor-pointer rounded-kit-sm border border-kit-line-strong bg-white px-2.5 py-1.5 text-[14px] leading-[22px] text-kit-muted transition-colors hover:border-kit-dim has-checked:border-kit-ink has-checked:bg-kit-ink has-checked:font-medium has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-kit-ink"
                >
                  <input type="checkbox" name="days" value={i + 1} defaultChecked={days.includes(i + 1)} className="absolute inset-0 cursor-[inherit] opacity-0" />
                  {d}
                </label>
              ))}
            </span>
          </fieldset>
          <div className="flex flex-wrap gap-3">
            <TextInput label="Time" type="time" name="time" required defaultValue={routine?.cadence?.time ?? "09:00"} wrapClassName="!w-32" />
            <TextInput label="Time zone" name="timezone" required value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="Europe/Madrid" wrapClassName="!w-auto min-w-48 flex-1" />
          </div>
        </>
      )}
      {state && !state.ok && <Notice tone="error">{state.error}</Notice>}
    </form>
  );

  if (routine)
    return (
      <div className="flex flex-col gap-5 px-4 py-[18px] sm:px-[18px]">
        {form}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" form={id} loading={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    );
  return (
    <SidePanel
      title="New routine"
      onClose={onDone}
      width={540}
      foot={
        <>
          <Button onClick={onDone}>Cancel</Button>
          <Button type="submit" form={id} variant="primary" marked loading={pending}>
            {pending ? "Saving…" : "Create routine"}
          </Button>
        </>
      }
    >
      {form}
    </SidePanel>
  );
}

export function NewRoutine({ hasReplies }: { hasReplies: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="w-full sm:w-auto">
      <Button variant="primary" icon={<Plus aria-hidden />} marked full onClick={() => setOpen(true)}>
        New routine
      </Button>
      {open && <RoutineForm hasReplies={hasReplies} onDone={() => setOpen(false)} />}
    </span>
  );
}

const note = "text-[14px] leading-[1.5] text-kit-muted";

/** What starts the routine, and the exact text to give the AI. */
function HowItRuns({ routine, canSetTrigger }: { routine: Routine; canSetTrigger: boolean }) {
  const [saved, save, saving] = useActionState(setRoutineTrigger, null);
  const [kind, setKind] = useState<RoutineTrigger>(routine.trigger === "own_scheduler" && routine.when === "replies" ? "claude_routine" : routine.trigger);
  const choices = (
    [
      ["own_scheduler", "My AI's own schedule", ""],
      ["claude_routine", "Claude routine", "started by Meerko"],
      ["chatgpt_events", "ChatGPT task", "started by Meerko"],
      ["webhook", "Your own app or script", "called by Meerko"],
    ] as const
  ).filter(([value]) => !(value === "own_scheduler" && routine.when === "replies"));
  const setup = routine.setup;
  const changed = kind !== routine.trigger;
  // Hidden while a different trigger is picked but not saved: it describes the saved one.
  const promptBlock = !changed && (
    <>
      {setup.prompt && (
        <div className="flex flex-col gap-1.5">
          <span className="flex items-center justify-between gap-3">
            <span className={labelClass}>
              {routine.trigger === "claude_routine"
                ? "The Claude routine's prompt"
                : routine.trigger === "chatgpt_events"
                  ? "Paste into ChatGPT"
                  : "Prompt for your AI"}
            </span>
            <CopyButton text={setup.prompt} />
          </span>
          <p
            tabIndex={0}
            role="group"
            aria-label="Prompt"
            className={`max-h-48 overflow-y-auto rounded-kit border border-kit-line bg-kit-surface px-3 py-2.5 font-label text-[13px] leading-[1.55] break-words whitespace-pre-wrap text-kit-muted ${focusRing}`}
          >
            {setup.prompt}
          </p>
        </div>
      )}
      {setup.steps && (
        <ul className="flex flex-col gap-2 text-[13px] leading-[1.45] text-kit-muted">
          {setup.steps.map((s) => (
            <li key={s.client} className="flex flex-col">
              <span className="font-semibold text-kit-text">{s.client}</span> {s.text}
            </li>
          ))}
        </ul>
      )}
    </>
  );

  return (
    <Card className="self-start">
      <CardHead title="How it runs">
        {kind === "claude_routine" && setup.setupPrompt && <CopyButton text={setup.setupPrompt} label="Copy setup prompt" className={`${headLink} inline-flex items-center gap-1.5`} />}
      </CardHead>
      <div className="flex flex-col gap-5 px-4 py-[18px] sm:px-[18px]">
        {routine.trigger === "webhook" ? (
          <>
            <p className={note}>
              Meerko calls your app {routine.when === "replies" ? "when replies arrive" : "each time this is due"}, and your app has your AI follow the brief.
            </p>
            <Details>
              <p>{setup.howItRuns}</p>
            </Details>
          </>
        ) : (
          <p className={note}>{setup.howItRuns}</p>
        )}

        {canSetTrigger ? (
          <form onSubmit={keepFields(save)} className="flex flex-col gap-5">
            <input type="hidden" name="id" value={routine.id} />
            <input type="hidden" name="kind" value={kind} />
            <fieldset className="min-w-0">
              <legend className={`${labelClass} pb-1.5`}>Started by</legend>
              <div className={radioList}>
                {choices.map(([value, text, hint]) => {
                  const Icon = TRIGGER[value].icon;
                  return (
                    <RadioRow key={value} name="trigger-choice" checked={kind === value} onChange={() => setKind(value)} icon={<Icon aria-hidden />} hint={hint || undefined}>
                      {text}
                    </RadioRow>
                  );
                })}
              </div>
            </fieldset>
            {kind === "claude_routine" && (
              <>
                <ol className={`flex list-decimal flex-col gap-1.5 pl-5 ${note}`}>
                  <li>
                    Paste the setup prompt into a Claude chat, or create the routine at{" "}
                    <a href="https://claude.ai/code/routines" target="_blank" rel="noreferrer" className={`rounded-sm text-kit-text underline underline-offset-2 ${focusRing}`}>
                      claude.ai/code/routines
                    </a>
                    .
                  </li>
                  <li>Add an API trigger there, generate its token, and paste both here.</li>
                </ol>
                <TextInput
                  key="claude-url"
                  label="Trigger URL"
                  name="url"
                  required
                  defaultValue={routine.trigger === "claude_routine" ? (routine.triggerUrl ?? "") : ""}
                  placeholder="https://api.anthropic.com/v1/claude_code/routines/…/fire"
                />
                <TextInput
                  // Empty again once a new token is saved.
                  key={`token-${routine.secretLast4}`}
                  label="Token"
                  name="token"
                  type="password"
                  autoComplete="off"
                  required={routine.trigger !== "claude_routine"}
                  placeholder={routine.trigger === "claude_routine" && routine.secretLast4 ? `•••• ${routine.secretLast4} · leave empty to keep` : "Trigger token"}
                />
              </>
            )}
            {kind === "chatgpt_events" && changed && (
              <>
                <p className={note}>
                  Save, then paste the prompt shown here into a ChatGPT chat with the Meerko app on. From then on Meerko tells ChatGPT each time the routine should run.
                </p>
                <Details>
                  <p>
                    ChatGPT subscribes to this routine&apos;s <span className="font-label">routine.due</span> event. It needs a ChatGPT plan with event-triggered tasks.
                  </p>
                </Details>
              </>
            )}
            {kind === "webhook" && (
              <>
                <p className={note}>Give Meerko your app&apos;s web address. Meerko calls it each time the routine should run and sends the brief along.</p>
                <TextInput
                  key="webhook-url"
                  label="Your app's web address"
                  name="url"
                  type="url"
                  required
                  defaultValue={routine.trigger === "webhook" ? (routine.triggerUrl ?? "") : ""}
                  placeholder="https://app.example.com/meerko"
                />
                <Details>
                  <p>
                    It&apos;s a webhook: Meerko POSTs a signed <span className="font-label">{routine.when === "replies" ? "replies.waiting" : "routine.due"}</span> event with
                    the routine and its brief. Point it at the Claude Agent SDK, a CI job or n8n.
                    {routine.when === "replies" && " Give that AI a drafts-only API key (Settings → API keys)."}
                  </p>
                </Details>
              </>
            )}

            {promptBlock}

            <Button type="submit" loading={saving} className="self-end max-sm:w-full">
              {saving ? "Saving…" : "Save"}
            </Button>
          </form>
        ) : (
          <>
            {promptBlock}
            <p className="text-[13px] text-kit-muted">Sign in with your account, not an API key, to choose what starts it.</p>
          </>
        )}
        {saved?.ok && saved.secret && (
          <>
            <Callout label="Shown once" title="Signing secret">
              Copy it now: it won&apos;t be shown again. Your app uses it to check that a call really comes from Meerko.
            </Callout>
            <CopyField value={saved.secret} />
            <Details>
              <p>
                Check the <span className="font-label">meerko-signature</span> header with it.
              </p>
            </Details>
          </>
        )}
        {saved && <Notice tone={saved.ok ? "success" : "error"}>{saved.ok ? (saved.message ?? "Saved") : saved.error}</Notice>}
      </div>
    </Card>
  );
}

function RoutineChip({ r }: { r: Routine }) {
  const [text, tone, icon]: [string, ChipTone, LucideIcon] = r.needsSetup
    ? ["needs setup", "note", Wrench]
    : r.status === "paused"
      ? r.statusReason === "failing"
        ? ["paused: failing", "danger", TriangleAlert]
        : ["paused", "outline", CirclePause]
      : r.lastError
        ? ["failing", "danger", TriangleAlert]
        : ["on", "success", CircleCheck];
  return (
    <Chip tone={tone} icon={icon}>
      {text}
    </Chip>
  );
}

/** The latest runs as small squares, oldest on the left. */
function RunMarks({ r }: { r: Routine }) {
  if (r.runs.length === 0) return <span className="text-kit-muted">—</span>;
  const runs = r.runs.slice(0, 5).reverse();
  return (
    <span role="img" className="flex gap-1" aria-label={`Latest runs, oldest first: ${runs.map((run) => OUTCOME[run.outcome].text).join(", ")}`}>
      {runs.map((run) => {
        const { icon: Icon, look } = OUTCOME[run.outcome].mark;
        return (
          <span key={run.id} title={`${OUTCOME[run.outcome].text}, ${when(run.createdAt, r.cadence?.timezone)}`} className={`grid size-3.5 place-items-center rounded-[3px] ${look}`}>
            <Icon className="size-2.5" strokeWidth={3} />
          </span>
        );
      })}
    </span>
  );
}

/** On/off: the same pause and resume as the routine's buttons. `children` (its chip) sit beside it, a refusal under it. */
function OnOff({ r, children }: { r: Routine; children?: React.ReactNode }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const on = r.status === "active";
  return (
    // Its row picks the routine on a click; the switch doesn't.
    <span className="flex flex-col gap-1">
      <span className="flex items-center gap-2.5">
        <span className="inline-flex" onClick={(e) => e.stopPropagation()}>
          <Toggle
            on={on}
            label={on ? `Pause ${r.name}` : `Resume ${r.name}`}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await setRoutineStatus(r.id, on ? "paused" : "active");
                setError(res.ok ? undefined : res.error);
              })
            }
          />
        </span>
        {children}
      </span>
      {error && (
        <span role="alert" className="max-w-[200px] text-[13px] break-words text-kit-danger">
          {error}
        </span>
      )}
    </span>
  );
}

function nextRun(r: Routine) {
  if (r.status !== "active") return "—";
  if (r.nextDueAt) return when(r.nextDueAt, r.cadence?.timezone);
  return r.when === "replies" ? "on arrival" : "—";
}

const runReason = (run: RoutineRun) =>
  run.reason === "replies"
    ? `${run.replies ?? 0} ${run.replies === 1 ? "reply" : "replies"}`
    : run.reason === "manual"
      ? "run by hand"
      : run.reason === "ai"
        ? "started by your AI"
        : "scheduled";

/** The picked routine: what it does, its actions, and its latest runs. */
function RoutineCard({ routine: r, hasReplies }: { routine: Routine; hasReplies: boolean }) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult>();
  const act = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      setResult(await fn());
    });
  const meerkoStarts = r.trigger !== "own_scheduler";
  const facts: [string, string][] = [
    ["When", r.schedule],
    ["Started by", STARTED_BY[r.trigger].replace(/^./, (c) => c.toUpperCase())],
    ...(r.lastFiredAt ? [["Last started", formatWhen(r.lastFiredAt)] as [string, string]] : []),
    ...(r.nextDueAt ? [["Next run", when(r.nextDueAt, r.cadence?.timezone)] as [string, string]] : []),
  ];
  const caption = "text-[13px] text-kit-muted";

  return (
    <Card className="self-start">
      <CardHead title={<span className="min-w-0 break-words">{r.name}</span>}>
        {/* On a phone the chip stays beside the name and the buttons take their own line. */}
        <span className="shrink-0 sm:-mr-1.5 sm:ml-auto">
          <RoutineChip r={r} />
        </span>
        <span className="flex flex-wrap items-center gap-1.5 empty:hidden max-sm:w-full">
          {!editing && (
            <>
              {meerkoStarts && r.status === "active" && (
                <Button size="sm" disabled={pending} onClick={() => act(() => runRoutine(r.id))}>
                  Run it now
                </Button>
              )}
              <Button size="sm" disabled={pending} onClick={() => act(() => setRoutineStatus(r.id, r.status === "active" ? "paused" : "active"))}>
                {r.status === "active" ? "Pause" : "Resume"}
              </Button>
              <Button size="sm" onClick={() => setEditing(true)}>
                Edit
              </Button>
              <Button size="sm" disabled={pending} onClick={() => setDeleting(true)}>
                Delete
              </Button>
            </>
          )}
        </span>
      </CardHead>
      {deleting && (
        <ConfirmDialog title={`Delete “${r.name}”?`} confirm="Delete" onClose={() => setDeleting(false)} onConfirm={() => act(() => deleteRoutine(r.id))}>
          Its run history goes with it.
        </ConfirmDialog>
      )}

      {editing ? (
        <RoutineForm routine={r} hasReplies={hasReplies} onDone={() => setEditing(false)} />
      ) : (
        <div className="flex flex-col gap-4 px-4 py-4 sm:px-[18px]">
          <dl className="flex flex-col gap-x-8 gap-y-3 sm:flex-row sm:flex-wrap">
            {facts.map(([k, v]) => (
              <div key={k} className="flex min-w-0 flex-col gap-0.5">
                <dt className={caption}>{k}</dt>
                <dd className="text-[14px] break-words text-kit-text">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col gap-0.5">
            <span className={caption}>Brief</span>
            <p className="text-[14px] leading-[1.55] break-words whitespace-pre-wrap text-kit-text">{r.brief}</p>
          </div>
          {r.lastError && <Notice tone="error">{r.lastError}</Notice>}
          {result && <Notice tone={result.ok ? "success" : "error"}>{result.ok ? (result.message ?? "Done") : result.error}</Notice>}
        </div>
      )}

      {r.runs.length > 0 && (
        <div className="border-t border-kit-line">
          <div className={`flex h-10 items-center border-b border-kit-line bg-kit-head px-4 ${thText}`}>
            <span className="sm:hidden">Latest runs</span>
            <span className="w-[102px] max-sm:hidden">Run</span>
            <span className="max-sm:hidden">Outcome</span>
          </div>
          <ul>
            {r.runs.slice(0, 5).map((run) => (
              <li key={run.id} className="flex min-h-14 items-center gap-3 border-b border-kit-line px-4 py-2.5 text-[14px] text-kit-text last:border-0 sm:gap-0">
                <span className="shrink-0 font-label text-[13px] whitespace-nowrap text-kit-muted sm:w-[102px]">{formatWhen(run.createdAt)}</span>
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-0">
                  <span className="sm:w-[162px]">
                    <Chip tone={OUTCOME[run.outcome].tone} icon={OUTCOME[run.outcome].icon}>
                      {OUTCOME[run.outcome].text}
                    </Chip>
                  </span>
                  <span className="min-w-0 break-words sm:flex-1">
                    {runReason(run)}
                    {run.error && <span className="block text-[13px] text-kit-danger">{run.error}</span>}
                  </span>
                </span>
                {run.sessionUrl && (
                  <a href={run.sessionUrl} target="_blank" rel="noreferrer" className={`${headLink} inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap max-sm:p-1.5`}>
                    <span className="max-sm:sr-only">Watch in Claude</span> <ArrowUpRight aria-hidden className="size-3.5" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

/** Every routine in a table; picking one shows its details, runs and setup below. */
export function Routines({ routines, canSetTrigger, hasReplies }: { routines: Routine[]; canSetTrigger: boolean; hasReplies: boolean }) {
  const [picked, setPicked] = useState(routines[0]?.id);
  const r = routines.find((x) => x.id === picked) ?? routines[0];

  return (
    <>
      {/* The table needs about 940px; below that, a list. */}
      <Card className="hidden min-[1240px]:block">
        <Table label="Routines">
          <TableHead>
            {["Routine", "When", "Started by", "Last runs", "Next run", "Status"].map((h) => (
              <Th key={h}>{h}</Th>
            ))}
          </TableHead>
          <tbody>
            {routines.map((x) => {
              const T = TRIGGER[x.trigger];
              return (
                <Tr key={x.id} selected={x.id === r?.id} onClick={() => setPicked(x.id)} className="cursor-pointer">
                  <Td className="w-[27%] max-w-[260px] py-2">
                    <button type="button" aria-pressed={x.id === r?.id} onClick={() => setPicked(x.id)} className={`block w-full min-w-0 rounded-sm text-left ${focusRing}`}>
                      <span className="block truncate font-semibold">{x.name}</span>
                      <span className="block truncate text-[13px] text-kit-muted">{x.brief}</span>
                    </button>
                  </Td>
                  <Td className="max-w-[190px]">{x.schedule}</Td>
                  <Td>
                    <span className="flex items-center gap-2 whitespace-nowrap">
                      <T.icon aria-hidden className="size-4 shrink-0 text-kit-muted" /> {T.text}
                    </span>
                  </Td>
                  <Td>
                    <RunMarks r={x} />
                  </Td>
                  <Td className="font-label text-[13px] whitespace-nowrap">{nextRun(x)}</Td>
                  <Td>
                    <OnOff r={x}>
                      <RoutineChip r={x} />
                    </OnOff>
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
      <ul className="-mx-4 border-t border-kit-line sm:mx-0 sm:overflow-hidden sm:rounded-kit-lg sm:border min-[1240px]:hidden">
        {routines.map((x) => {
          const on = x.id === r?.id;
          return (
            <li key={x.id} className={`relative flex items-start gap-3 border-b border-kit-line px-4 py-3.5 transition-colors ${on ? "bg-kit-selected" : "hover:bg-kit-surface sm:bg-white"} sm:last:border-0`}>
              <span className="flex min-w-0 flex-1 flex-col gap-1.5 text-[14px] text-kit-muted">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked(x.id)}
                  className="text-left text-[15px] font-semibold break-words text-kit-text after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-kit-ink"
                >
                  {x.name}
                </button>
                {x.schedule}
                <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                  <RoutineChip r={x} />
                  <RunMarks r={x} />
                  {/* Lines up with the switch, which sits outside this column. */}
                  <span className="-mr-12 ml-auto text-[13px]">{TRIGGER[x.trigger].text}</span>
                </span>
                {x.nextDueAt && x.status === "active" && <span className="font-label text-[12px]">next run {nextRun(x)}</span>}
              </span>
              <span className="relative z-10">
                <OnOff r={x} />
              </span>
            </li>
          );
        })}
      </ul>

      {r && (
        <div className="grid items-start gap-5 min-[1240px]:grid-cols-[minmax(0,1fr)_400px]">
          <RoutineCard key={r.id} routine={r} hasReplies={hasReplies} />
          <HowItRuns key={`${r.id}-setup`} routine={r} canSetTrigger={canSetTrigger} />
        </div>
      )}
    </>
  );
}
