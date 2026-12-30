"use client";

import { Undo2 } from "lucide-react";
import { useState, useTransition } from "react";
import { actions } from "@/components/app/act";
import { Button } from "@/components/ui/button";
import { Outcome } from "@/components/ui/notice";

const { restoreEmail } = actions;

/** Takes back a "Don't send". The email then waits for approval; nothing is sent by this. */
export function UndoRefusal({ enrollmentId, who }: { enrollmentId: string; who: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        icon={<Undo2 aria-hidden />}
        loading={pending}
        aria-label={`Undo Don’t send for ${who}`}
        onClick={() =>
          start(async () => {
            const res = await restoreEmail(enrollmentId);
            setError(res.ok ? null : res.error);
          })
        }
      >
        Undo
      </Button>
      {error && <Outcome>{error}</Outcome>}
    </span>
  );
}
