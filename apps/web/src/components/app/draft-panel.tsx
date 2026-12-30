"use client";

import { CheckCheck, Send, Sparkles } from "lucide-react";
import { useEffect, useId, useOptimistic, useState, useTransition } from "react";
import { REPLY_INTENTS } from "@meerko/sdk/constants";
import type { ActionResult } from "@/app/app/actions";
import { actions } from "@/components/app/act";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/chip";
import { labelClass, Select, Textarea } from "@/components/ui/field";
import { Notice, Outcome } from "@/components/ui/notice";
import { editedText, keepReplyText, readReplyText, shownText, type ReplyText } from "@/lib/reply-text";
import { label } from "./ui";

const { approveDraft, classifyReply, discardDraft, sendReply } = actions;

/**
 * Docked under the conversation: the AI's draft answer (edit, set intent, approve or discard), or, with no draft,
 * a box to write the reply yourself. Either way it's sent from the user's mailbox in the same thread.
 * What the person writes is kept in the browser per `conversation` until it's sent or cleared, and is never shown as the
 * AI's: a draft that arrives while they write is offered next to it.
 * `answered`: the user's email is already the latest in the thread.
 * `waiting`: the reply still needs an answer, so it can be marked as done instead.
 * `blocked`: the mailbox it would go from needs reconnecting, so sending is off. The server refuses it too.
 */
export function DraftPanel({
  conversation,
  replyId,
  intent,
  draft,
  answered,
  waiting,
  blocked = false,
}: {
  conversation: string;
  replyId: string;
  intent: string | null;
  draft: { id: string; body: string } | null;
  answered: boolean;
  waiting: boolean;
  blocked?: boolean;
}) {
  const [text, setText] = useState<ReplyText | null>(null);
  // After the first render, which has to match the server's.
  useEffect(() => setText(readReplyText(conversation)), [conversation]);
  const shown = shownText(text, draft?.body ?? null);
  const { body } = shown;
  const keep = (next: ReplyText | null) => {
    setText(next);
    keepReplyText(conversation, next);
  };
  const edit = (value: string) => keep(editedText(value, shown, draft?.body ?? null));
  const [composing, setComposing] = useState(false);
  const [current, setCurrent] = useOptimistic(intent);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const intentId = useId();
  const fromId = useId();
  const act = (fn: () => Promise<ActionResult>) => start(async () => setResult(await fn()));
  // The text goes once it's dealt with, and stays if that fails.
  const finish = (fn: () => Promise<ActionResult>) =>
    act(async () => {
      const res = await fn();
      if (res.ok) {
        keep(null);
        setComposing(false);
      }
      return res;
    });

  const options = REPLY_INTENTS.filter((i) => i !== "other");
  const known = !!current && (options as readonly string[]).includes(current);
  const intents = (
    <span className="flex gap-x-3 gap-y-1.5 max-sm:w-full max-sm:flex-col sm:items-center">
      <label htmlFor={intentId} className={labelClass}>
        Intent
      </label>
      <Select
        id={intentId}
        value={current ?? ""}
        disabled={pending}
        wrapClassName="sm:w-[170px]"
        onChange={(e) => {
          const i = e.target.value;
          act(() => {
            setCurrent(i);
            return classifyReply(replyId, i);
          });
        }}
      >
        {!known && (
          <option value={current ?? ""} disabled>
            {current ? label(current) : "unclassified"}
          </option>
        )}
        {options.map((i) => (
          <option key={i} value={i}>
            {label(i)}
          </option>
        ))}
      </Select>
    </span>
  );
  const from = (
    <span id={fromId} className={`text-[13px] max-sm:hidden ${blocked ? "text-kit-danger" : "text-kit-muted"}`}>
      {blocked ? "Sending is off until the mailbox is back" : "From your mailbox, same thread"}
    </span>
  );
  // On a phone it closes the panel, under the buttons.
  const fromPhone = <p className={`text-center text-[13px] sm:hidden ${blocked ? "text-kit-danger" : "text-kit-muted"}`}>{blocked ? "Sending is off until the mailbox is back" : "From your mailbox, same thread"}</p>;

  const feedback = result && (
    <Outcome ok={result.ok}>{result.ok ? (result.message ?? "Saved") : result.error}</Outcome>
  );

  if (!draft || shown.mine) {
    return (
      <div className="flex flex-col gap-3">
        {answered && !composing && !draft && !body ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-kit border border-kit-line bg-kit-surface px-4 py-2.5 text-[14px] text-kit-text">
              <span className="flex items-center gap-2">
                <CheckCheck aria-hidden className="size-4 shrink-0 text-kit-success" /> You replied. The sequence is stopped for this lead.
              </span>
              <Button size="sm" onClick={() => setComposing(true)}>
                Write a follow-up
              </Button>
            </div>
            {intents}
          </>
        ) : (
          <section className="flex flex-col gap-3">
            {draft && (
              <Notice
                title="Your AI drafted an answer"
                icon={Sparkles}
                action={
                  <Button size="sm" disabled={pending} onClick={() => keep(null)}>
                    Use this draft instead
                  </Button>
                }
              >
                <span className="mt-1 block max-h-28 overflow-y-auto whitespace-pre-line">{draft.body}</span>
              </Notice>
            )}
            <Textarea
              label="Your reply"
              value={body}
              onChange={(e) => edit(e.target.value)}
              rows={Math.min(8, Math.max(3, body.split("\n").length + 1))}
              placeholder="Write your reply…"
              className="resize-y"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="flex flex-wrap items-center gap-x-3.5 gap-y-2 max-sm:w-full">
                {intents}
                {from}
              </span>
              <span className="flex items-center gap-2 max-sm:w-full max-sm:flex-col-reverse sm:ml-auto">
                {waiting && !draft && (
                  <Button disabled={pending} onClick={() => act(() => classifyReply(replyId, current ?? "other", true))} className="max-sm:w-full">
                    Mark as done
                  </Button>
                )}
                <Button
                  variant="primary"
                  icon={<Send aria-hidden />}
                  marked={!blocked}
                  full
                  loading={pending}
                  disabled={blocked || !body.trim()}
                  aria-describedby={fromId}
                  // With a draft waiting, their own words go in its place, so it isn't left behind.
                  onClick={() => finish(() => (draft ? approveDraft(draft.id, body) : sendReply(replyId, body)))}
                >
                  {pending ? "Sending…" : "Send reply"}
                </Button>
              </span>
            </div>
            {fromPhone}
          </section>
        )}
        {feedback}
      </div>
    );
  }

  return (
    // The panel is yellow, where a grey field looks dirty: its fields are white.
    <section aria-label="Draft waiting for approval" className="flex min-h-0 flex-col gap-3 *:shrink-0 [&_select:not(:disabled)]:!bg-white [&_textarea:not(:disabled)]:!bg-white">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="[&>span]:bg-white">
          <StatusChip status="waiting for approval" />
        </span>
        <span className="flex items-center gap-1.5 text-[14px] font-semibold text-kit-accent-ink">
          <Sparkles aria-hidden className="size-3.5" /> Draft by your AI
        </span>
        <span className="text-[14px] text-kit-muted sm:ml-auto">Nothing sends until you approve</span>
      </div>
      <Textarea
        value={body}
        onChange={(e) => edit(e.target.value)}
        rows={Math.min(10, Math.max(4, body.split("\n").length + 1))}
        aria-label="Draft reply"
        wrapClassName="min-h-[76px] !shrink"
        className="max-h-[420px] min-h-[76px] resize-y [field-sizing:content]"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex flex-wrap items-center gap-x-3.5 gap-y-2 max-sm:w-full">
          {intents}
          {from}
        </span>
        <div className="flex items-center gap-2 max-sm:w-full max-sm:flex-col-reverse sm:ml-auto">
          <Button disabled={pending} onClick={() => finish(() => discardDraft(draft.id))} className="max-sm:w-full">
            Discard
          </Button>
          <span className="w-full sm:w-auto">
            <Button
              variant="primary"
              icon={<Send aria-hidden />}
              marked={!blocked}
              full
              loading={pending}
              disabled={blocked || !body.trim()}
              aria-describedby={fromId}
              onClick={() => finish(() => approveDraft(draft.id, body))}
            >
              {pending ? "Sending…" : "Approve & send"}
            </Button>
          </span>
        </div>
      </div>
      {fromPhone}
      {feedback}
    </section>
  );
}
