"use client";

import { useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/app/app/actions";
import { actions } from "@/components/app/act";
import { Outcome } from "@/app/app/settings/parts";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/field";

const { sendTestEmail } = actions;

/**
 * The end of a mailbox's row: its buttons, with "Send test" among them when it can send. The test's form opens on a
 * line of its own under the row, so this goes straight inside a wrapping flex row.
 */
export function TestEmail({ mailboxId, defaultTo, canSend, before, after, className = "" }: { mailboxId: string; defaultTo?: string; canSend: boolean; before?: ReactNode; after?: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState(defaultTo ?? "");
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  return (
    <>
      <span className={`flex flex-wrap items-center justify-end gap-1.5 ${className}`}>
        {before}
        {canSend && !open && (
          <Button variant="filled" size="sm" onClick={() => setOpen(true)}>
            Send test
          </Button>
        )}
        {after}
      </span>
      {canSend && open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => setResult(await sendTestEmail(mailboxId, to)));
          }}
          className="flex w-full flex-wrap items-center justify-end gap-2"
        >
          <TextInput value={to} onChange={(e) => setTo(e.target.value)} type="email" placeholder="you@company.com" required autoFocus aria-label="Send the test to" wrapClassName="flex-1 sm:max-w-[260px]" />
          <Button type="submit" size="lg" variant="primary" loading={pending}>
            {pending ? "Sending…" : "Send"}
          </Button>
          {result && (
            <Outcome ok={result.ok} className="basis-full justify-end">
              {result.ok ? result.message : result.error}
            </Outcome>
          )}
        </form>
      )}
    </>
  );
}
