"use client";

import { CloudUpload } from "lucide-react";
import { useState } from "react";
import { actions } from "@/components/app/act";
import { Button } from "@/components/ui/button";
import type { Run } from "./leads-notes";

const { syncCrmBatch } = actions;

export type CrmProvider = "hubspot" | "attio";
export const CRM_NAMES: Record<CrmProvider, string> = { hubspot: "HubSpot", attio: "Attio" };

/** Pushes the table's rows that aren't in the CRM yet (or changed stage since), 100 per pass, counting up. */
export function useCrmSync(tableId: string, provider: CrmProvider | undefined) {
  const [running, setRunning] = useState(false);
  const [run, setRun] = useState<Run | null>(null);

  const start = async () => {
    if (!provider) return;
    setRunning(true);
    setRun({ state: "running", text: "Syncing…", phoneOnly: true });
    let synced = 0;
    let skipped = 0;
    let failed = 0;
    let firstError: string | undefined;
    try {
      for (;;) {
        const r = await syncCrmBatch(tableId);
        if (!r.ok) {
          setRun({ state: "failed", text: r.error });
          return;
        }
        synced += r.synced;
        skipped += r.skipped;
        failed += r.failed;
        firstError ??= r.errors[0];
        setRun({ state: "running", text: `${synced} pushed…` });
        if (r.remaining === 0 || r.synced + r.skipped === 0) break;
      }
      const parts = [`${synced} pushed to ${CRM_NAMES[provider]}`];
      if (skipped) parts.push(`${skipped} without an email skipped`);
      if (failed) parts.push(`${failed} failed${firstError ? `: ${firstError}` : ""}`);
      setRun({
        state: failed === 0 ? "done" : "failed",
        text: synced + skipped + failed === 0 ? `Everything is already in ${CRM_NAMES[provider]}` : parts.join(", "),
      });
    } catch (err) {
      setRun(null);
      throw err;
    } finally {
      setRunning(false);
    }
  };
  return { running, run, start };
}

export function CrmSyncButton({ provider, running, onClick }: { provider: CrmProvider; running: boolean; onClick: () => void }) {
  return (
    <Button variant="ghost" disabled={running} onClick={onClick} title={`Push rows not yet in ${CRM_NAMES[provider]}, matched by email`} icon={<CloudUpload aria-hidden />}>
      {running ? "Syncing…" : `Sync to ${CRM_NAMES[provider]}`}
    </Button>
  );
}
