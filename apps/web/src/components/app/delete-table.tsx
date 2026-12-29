"use client";

import { Trash2 } from "lucide-react";
import { useTransition } from "react";
import { deleteTable } from "@/app/app/actions";
import { Button } from "@/components/ui/button";

/**
 * The question before a table goes, inline (no browser dialog). Deleting is refused while a sequence is sending to it:
 * `onError` hears why, and `refused` hides the question so the page can say it instead.
 */
export function DeleteTable({ tableId, rowCount, refused, onError, onCancel }: { tableId: string; rowCount: number; refused: boolean; onError: (error: string) => void; onCancel: () => void }) {
  const [pending, start] = useTransition();
  return (
    <span onKeyDown={(e) => e.key === "Escape" && !pending && onCancel()} className="flex flex-wrap items-center gap-2 text-[14px]">
      {!refused && <span className="text-kit-muted">{`Delete the table and its ${rowCount.toLocaleString("en")} leads?`}</span>}
      <Button
        variant="danger"
        loading={pending}
        icon={<Trash2 aria-hidden />}
        onClick={() =>
          start(async () => {
            const res = await deleteTable(tableId);
            if (!res.ok) onError(res.error);
          })
        }
      >
        {pending ? "Deleting…" : "Delete"}
      </Button>
      <Button variant="ghost" onClick={onCancel} autoFocus>
        Cancel
      </Button>
    </span>
  );
}
