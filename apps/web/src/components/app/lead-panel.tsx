"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Lead, Row } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { focusRing } from "@/components/ui/button";
import { capsLabel } from "@/components/ui/card";
import { StageChip } from "@/components/ui/chip";
import { SidePanel } from "@/components/ui/dialog";
import { Outcome } from "@/components/ui/notice";
import { ScoreRing } from "./score-ring";
import { Thread } from "./thread";

const { getLead } = actions;

export type LeadField = { key: string; name: string };

const str = (v: unknown) => (v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));

const sequenceState: Record<string, string> = {
  active: "in progress",
  completed: "finished, no reply",
  replied: "replied",
  bounced: "bounced",
  unsubscribed: "unsubscribed",
  failed: "failed",
  stopped: "stopped",
};

/**
 * A lead opened from the table: every field in full (long descriptions and locations aren't cut), its stage and fit,
 * the sequences it's in, and the emails sent to it with its replies. The row is shown at once; its history loads.
 */
export function LeadPanel({ tableId, row, fields, onClose }: { tableId: string; row: Row; fields: LeadField[]; onClose: () => void }) {
  const [lead, setLead] = useState<Lead | null>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let live = true;
    setLead(null);
    setError(undefined);
    getLead(tableId, row.id).then((res) => {
      if (!live) return;
      if (res.ok) setLead(res.lead);
      else setError(res.error);
    });
    return () => {
      live = false;
    };
  }, [tableId, row.id]);

  const data = lead?.row.data ?? row.data;
  const name = [str(data.first_name), str(data.last_name)].join(" ").trim();
  const title = name || str(data.company) || str(data.email) || "Lead";
  const subtitle = [name ? str(data.title) : "", name ? str(data.company) : ""].filter(Boolean).join(" · ");
  const initials = title
    .split(/\s+/)
    .map((w) => w.match(/[\p{L}\p{N}]/u)?.[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
  // Table columns first, in their order, then anything else the row holds.
  const keys = [...fields.map((f) => f.key), ...Object.keys(data).filter((k) => !fields.some((f) => f.key === k))];
  const labelOf = (key: string) => fields.find((f) => f.key === key)?.name ?? key;
  const filled = keys.filter((k) => str(data[k]) !== "");
  const empty = keys.length - filled.length;
  const emails = lead?.emails ?? [];
  const replies = emails.filter((m) => m.direction === "in").length;

  return (
    <SidePanel title={title} subtitle={subtitle || undefined} avatar={initials || undefined} onClose={onClose}>
      <div className="flex flex-wrap items-center gap-2.5">
        <StageChip stage={lead?.row.stage ?? row.stage} />
        {row.icp?.score !== null && row.icp?.score !== undefined && (
          <span className="flex items-center gap-2 text-[14px] text-kit-muted">
            <ScoreRing fit={row.icp} /> fit
          </span>
        )}
      </div>
      {row.icp?.reason && <p className="text-[14px] leading-[1.45] break-words text-kit-muted">{row.icp.reason}</p>}

      <section className="flex flex-col gap-2.5">
        <h3 className={capsLabel}>Details</h3>
        <dl className="grid grid-cols-[minmax(0,112px)_minmax(0,1fr)] gap-x-2.5 gap-y-2.5 text-[14px] leading-5">
          {filled.map((k) => {
            const value = str(data[k]);
            return (
              <div key={k} className="contents">
                <dt className="font-label text-[12px] leading-5 break-words text-kit-muted">{labelOf(k).replace(/_/g, " ")}</dt>
                <dd className="min-w-0 break-words whitespace-pre-line text-kit-text">
                  {/^https?:\/\//.test(value) ? (
                    <a href={value} target="_blank" rel="noreferrer" className={`break-all underline decoration-kit-line-strong underline-offset-4 hover:decoration-kit-text ${focusRing}`}>
                      {value}
                    </a>
                  ) : (
                    value
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
        {empty > 0 && (
          <span className="text-[13px] text-kit-muted">
            {empty} empty {empty === 1 ? "field" : "fields"} not shown
          </span>
        )}
      </section>

      <section className="flex flex-col gap-2.5">
        <h3 className={capsLabel}>Sequences</h3>
        {error ? (
          <Outcome>{error}</Outcome>
        ) : !lead ? (
          <span role="status" className="flex items-center gap-2 text-[14px] text-kit-muted">
            <LoaderCircle aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" /> Loading
          </span>
        ) : lead.sequences.length === 0 ? (
          <span className="text-[14px] text-kit-muted">Not in a sequence yet.</span>
        ) : (
          <ul className="flex flex-col gap-2">
            {lead.sequences.map((s) => (
              <li key={s.sequenceId} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-kit border border-kit-line px-3.5 py-2.5 text-[14px]">
                <Link href={`/app/sequences/${s.sequenceId}`} className={`min-w-0 rounded-sm font-medium break-words underline-offset-4 hover:underline ${focusRing}`}>
                  {s.sequenceName}
                </Link>
                <span className="font-label text-[12px] text-kit-muted">
                  {sequenceState[s.state] ?? s.state} · {s.stepsSent} sent
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {lead && (
        <section className="flex flex-col gap-2.5">
          <h3 className={capsLabel}>
            Emails · {emails.length - replies} sent, {replies} {replies === 1 ? "reply" : "replies"}
          </h3>
          {emails.length === 0 ? <span className="text-[14px] text-kit-muted">Nothing sent yet.</span> : <Thread messages={emails} prospect={title} />}
        </section>
      )}
    </SidePanel>
  );
}
