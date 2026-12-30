"use client";

import { CheckCheck, Send, Sparkles } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { REPLY_INTENTS } from "@meerko/sdk/constants";
import type { ActionResult } from "@/app/app/actions";
import { actions } from "@/components/app/act";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/chip";
import { labelClass, Select, Textarea } from "@/components/ui/field";
import { Outcome } from "@/components/ui/notice";
import { label } from "./ui";

const { approveDraft, classifyReply, discardDraft, sendReply } = actions;

/**
 * Docked under the conversation: the agent's draft answer (edit, set intent, approve or discard), or, with no draft,
 * a box to write the reply yourself. Either way it's sent from the user's mailbox in the same thread.
 * `answered`: the user's email is already the latest in the thread.
 * `blocked`: the mailbox it would go from needs reconnecting, so sending is off. The server refuses it too.
 */
export function DraftPanel({
  replyId,
  intent,
  draft,
  answered,
  blocked = false,
}: {
  replyId: string;
  intent: string | null;
  draft: { id: string; body: string } | null;
  answered: boolean;
  blocked?: boolean;
}) {
  const [body, setBody] = useState(draft?.body ?? "");
  const [composing, setComposing] = useState(false);
  const [current, setCurrent] = useState(intent);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const intentId = useId();
  const fromId = useId();
  const act = (fn: () => Promise<ActionResult>) => start(async () => setResult(await fn()));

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
          setCurrent(i);
          act(() => classifyReply(replyId, i));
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

  if (!draft) {
    return (
      <div className="flex flex-col gap-3">
        {answered && !composing ? (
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
            <Textarea
              label="Your reply"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={Math.min(8, Math.max(3, body.split("\n").length + 1))}
              placeholder="Write your reply…"
              className="resize-y"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="flex flex-wrap items-center gap-x-3.5 gap-y-2 max-sm:w-full">
                {intents}
                {from}
              </span>
              <span className="w-full sm:w-auto">
                <Button
                  variant="primary"
                  icon={<Send aria-hidden />}
                  marked={!blocked}
                  full
                  loading={pending}
                  disabled={blocked || !body.trim()}
                  aria-describedby={fromId}
                  onClick={() =>
                    act(async () => {
                      const res = await sendReply(replyId, body);
                      if (res.ok) {
                        setBody("");
                        setComposing(false);
                      }
                      return res;
                    })
                  }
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
    <section aria-label="Draft waiting for approval" className="flex min-h-0 flex-col gap-3 *:shrink-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="[&>span]:bg-white">
          <StatusChip status="waiting for approval" />
        </span>
        <span className="flex items-center gap-1.5 text-[14px] font-semibold text-kit-accent-ink">
          <Sparkles aria-hidden className="size-3.5" /> Draft by your agent
        </span>
        <span className="text-[14px] text-kit-muted sm:ml-auto">Nothing sends until you approve</span>
      </div>
      <Textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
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
          <Button disabled={pending} onClick={() => act(() => discardDraft(draft.id))} className="max-sm:w-full">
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
              onClick={() => act(() => approveDraft(draft.id, body))}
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
