"use client";

import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { actions } from "@/components/app/act";
import { Button, IconButton } from "@/components/ui/button";

const { deleteSequence } = actions;

/**
 * Deletes the sequence after an inline confirmation (no browser dialog). Refused while it is sending.
 * `children` are the page's other actions: they stay away while the question is open.
 */
export function DeleteSequence({ sequenceId, name, children }: { sequenceId: string; name: string; children?: ReactNode }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  // The focus follows the question: to its way out when it opens, back to the bin when it closes.
  const cancel = useRef<HTMLButtonElement>(null);
  const bin = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (confirming) cancel.current?.focus();
    else if (opened.current) bin.current?.focus();
    opened.current = confirming;
  }, [confirming]);
  const close = () => {
    setConfirming(false);
    setError(undefined);
  };

  if (!confirming) {
    return (
      <>
        {children}
        <IconButton ref={bin} size="md" label="Delete sequence" icon={<Trash2 aria-hidden />} onClick={() => setConfirming(true)} />
      </>
    );
  }
  return (
    <div role="group" aria-label="Delete sequence" onKeyDown={(e) => e.key === "Escape" && !pending && close()} className="flex max-w-full flex-col items-end gap-2 max-sm:w-full">
      <p role={error ? "alert" : undefined} className={`max-w-[420px] text-right text-[14px] font-medium break-words max-sm:w-full max-sm:text-left ${error ? "text-kit-danger" : "text-kit-text"}`}>
        {error ?? `Delete “${name}”? Leads and replies stay.`}
      </p>
      <span className="flex items-center gap-2">
        <Button ref={cancel} variant="ghost" onClick={close}>
          Cancel
        </Button>
        <Button
          variant="danger"
          icon={<Trash2 aria-hidden />}
          loading={pending}
          onClick={() =>
            start(async () => {
              const res = await deleteSequence(sequenceId);
              if (!res.ok) setError(res.error);
            })
          }
        >
          {pending ? "Deleting…" : "Delete"}
        </Button>
      </span>
    </div>
  );
}
