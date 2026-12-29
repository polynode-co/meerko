"use client";

import { UserPlus } from "lucide-react";
import { useState, useTransition } from "react";
import { enrollTable, type ActionResult } from "@/app/app/actions";
import { Button } from "@/components/ui/button";

/** Adds everyone in the sequence's table who can be emailed; people without an email or a placeholder value are skipped. */
export function EnrollButton({ sequenceId, tableName }: { sequenceId: string; tableName: string }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const words = `Add everyone from ${tableName}`;
  return (
    // A long table name truncates instead of pushing the button out of the card; a phone leaves the name out.
    <div className="flex max-w-full min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-2">
      {result && (
        <span role="status" className={`text-[13px] ${result.ok ? "text-kit-success" : "text-kit-danger"}`}>
          {result.ok ? result.message : result.error}
        </span>
      )}
      <Button size="sm" icon={<UserPlus aria-hidden />} loading={pending} onClick={() => start(async () => setResult(await enrollTable(sequenceId)))} title={words} className="max-w-full !shrink">
        <span className="truncate">
          {pending ? (
            "Adding…"
          ) : (
            <>
              Add everyone<span className="max-sm:sr-only"> from {tableName}</span>
            </>
          )}
        </span>
      </Button>
    </div>
  );
}
