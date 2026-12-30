"use client";

import { ChevronRight, Loader, Sparkles, Trash2 } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import type { Row } from "@meerko/sdk";
import { isPlatformHost, siteHost, STAGES } from "@meerko/sdk/constants";
import type { ActionResult } from "@/app/app/actions";
import { actions } from "@/components/app/act";
import { Button, focusRing } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/choice";
import { Chip, StageChip, StatusChip, type Status } from "@/components/ui/chip";
import { BulkBar, ListRow, Table, TableEmpty, TableHead, Td, Th, Tr } from "@/components/ui/table";
import { Toast } from "@/components/ui/toast";
import { LeadPanel, type LeadField } from "./lead-panel";
import { Outcome } from "@/components/ui/notice";
import { ScoreRing } from "./score-ring";

const { deleteRows, moveStage } = actions;

export interface LeadColumn {
  key: string;
  name: string;
  kind: "person" | "title" | "company" | "email" | "phone" | "ai" | "plain";
  prompt?: string;
}

const statusOf: Record<string, Status> = {
  ultra_sure: "verified",
  very_sure: "verified",
  probable: "probable",
  not_found: "not found",
  undeliverable: "bounces",
};
const str = (v: unknown) => (v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));
const personName = (data: Row["data"]) => [str(data.first_name), str(data.last_name)].join(" ").trim();
const link = `rounded-sm underline decoration-kit-line-strong underline-offset-4 hover:decoration-kit-text ${focusRing}`;
/** So a table with many columns scrolls sideways instead of breaking names over four lines. */
const minWidth: Partial<Record<LeadColumn["kind"], string>> = { person: "min-w-[160px]", company: "min-w-[140px]", ai: "min-w-[190px]", plain: "min-w-[110px]" };
const none = <span className="text-kit-dim">—</span>;

/** What's known about a lead's email: a chip, why it was skipped, or null when nothing has looked yet. */
function emailStatus(data: Row["data"]): ReactNode {
  if (data.email_certainty === "missing_input") return <span className="text-[13px] text-kit-muted">no name or domain · skipped</span>;
  const known = statusOf[str(data.email_verification) || str(data.email_certainty)];
  // With an address there, "not found" means nobody could check it.
  const status = data.email && (!known || known === "not found") ? "unverified" : known;
  return status ? <StatusChip status={status} /> : null;
}

/** Two lines: the thing, and a quieter one under it. */
function Lines({ top, sub, strong = false }: { top: ReactNode; sub?: ReactNode; strong?: boolean }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5 leading-[1.3]">
      <span className={`break-words ${strong ? "font-medium" : ""}`}>{top}</span>
      {sub && <span className="text-[13px] break-words text-kit-muted">{sub}</span>}
    </span>
  );
}

/** `split`: the title has its own column, so the email goes under the name and its column is only the status. */
function Cell({ col, data, split }: { col: LeadColumn; data: Row["data"]; split: boolean }) {
  if (col.kind === "person") return <Lines strong top={personName(data) || "—"} sub={split ? str(data.email) || "—" : str(data.title)} />;
  if (col.kind === "title") return <span className="line-clamp-2">{str(data.title) || none}</span>;
  if (col.kind === "company") {
    const domain = str(data.domain);
    // Older leads can hold a platform page (instagram.com, linktr.ee) as their domain: show it as the profile link it is.
    const platform = domain && isPlatformHost(siteHost(domain));
    return (
      <Lines
        top={str(data.company) || "—"}
        sub={
          platform ? (
            <a
              href={/^https?:\/\//i.test(domain) ? domain : `https://${domain}`}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className={link}
              title="A profile page, not the company's own site"
            >
              {siteHost(domain)} profile ↗
            </a>
          ) : (
            domain
          )
        }
      />
    );
  }
  if (col.kind === "email") {
    const status = emailStatus(data);
    const email = split ? "" : str(data.email);
    if (!status) return none;
    return (
      <span className="flex items-center gap-2.5">
        {email && <span className="min-w-0 truncate">{email}</span>}
        {status}
      </span>
    );
  }
  const value = str(data[col.key]);
  if (col.kind === "phone") {
    if (!value) {
      const why = { missing_input: "no LinkedIn or email · skipped", not_found: "not found" }[str(data.phone_type)];
      return why ? <span className="text-[13px] whitespace-nowrap text-kit-muted">{why}</span> : none;
    }
    // Numbers found before phone_verification existed (and typed-in ones) were never checked either.
    const verified = data.phone_verification === "verified";
    const type = str(data.phone_type);
    const kind = type && type !== "unknown" ? `${type.replaceAll("_", " ")} · ` : "";
    return (
      <span className="whitespace-nowrap">
        <Lines top={value} sub={kind + (verified ? "verified" : "unverified")} />
      </span>
    );
  }
  if (col.kind === "ai") {
    if (!value)
      return (
        <Chip tone="note" icon={Loader}>
          agent pending
        </Chip>
      );
    // A leading 1-5 score ("4 · social is 60% of revenue") renders as a badge plus the reason.
    const scored = value.match(/^([1-5])(?:\s*[·|:—–-]\s*|\s+|$)(.*)$/s);
    if (scored) {
      const [, score, why] = scored;
      return (
        <span className="flex items-center gap-2">
          <span
            className={`grid size-6 shrink-0 place-items-center rounded-[5px] border font-label text-[12px] font-medium ${
              Number(score) >= 4 ? "border-kit-accent-line bg-white text-kit-accent-ink" : "border-transparent bg-kit-soft text-kit-muted"
            }`}
          >
            {score}
          </span>
          {why && <span className="line-clamp-2">{why}</span>}
        </span>
      );
    }
    return <span className="line-clamp-2">{value}</span>;
  }
  if (/^https?:\/\//.test(value)) {
    const host = (value.match(/^https?:\/\/(?:www\.)?([^/?#]+)/i)?.[1] ?? "link").toLowerCase();
    return (
      <a href={value} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className={`whitespace-nowrap ${link}`}>
        {host.endsWith("linkedin.com") ? "LinkedIn" : host} ↗
      </a>
    );
  }
  return <span className="line-clamp-2">{value || none}</span>;
}

/** A lead on a phone: who, where, and the two things that change. The rest is in its panel. */
function PhoneRow({ row, scored, hasEmail, checked, onCheck, onOpen, selected }: { row: Row; scored: boolean; hasEmail: boolean; checked: boolean; onCheck: () => void; onOpen: () => void; selected: boolean }) {
  const { data } = row;
  const name = personName(data);
  const title = name || str(data.company) || str(data.email) || "—";
  const sub = name ? [str(data.title), str(data.company)].filter(Boolean).join(" · ") : str(data.domain);
  return (
    <ListRow
      selected={selected}
      onOpen={onOpen}
      icon={
        <span className="relative z-10 flex items-center">
          <label className="-my-3 -ml-4 cursor-pointer py-3 pr-3 pl-4">
            <Checkbox className="block" aria-label={`Select ${title}`} checked={checked} onChange={onCheck} />
          </label>
          {scored && <ScoreRing fit={row.icp} size={36} />}
        </span>
      }
      title={title}
      sub={
        <span className="flex flex-col gap-1.5">
          {sub && <span className="text-[14px]">{sub}</span>}
          <span className="flex flex-wrap items-center gap-1.5">
            {hasEmail && (emailStatus(data) ?? <span className="text-[13px]">no email yet</span>)}
            <StageChip stage={row.stage} />
          </span>
        </span>
      }
      actions={<ChevronRight aria-hidden className="pointer-events-none size-4 text-kit-muted" />}
    />
  );
}

/** `empty`: what to say when there are no rows, if not that the stage has none. */
export function LeadsTable({ tableId, columns, rows, fields, empty = "No rows at this stage." }: { tableId: string; columns: LeadColumn[]; rows: Row[]; fields: LeadField[]; empty?: ReactNode }) {
  const [picked, setSelected] = useState<Set<string>>(new Set());
  // Only ever leads on screen: an edit can take one out of the search or the stage while it's selected.
  const selected = new Set(rows.map((r) => r.id).filter((id) => picked.has(id)));
  // The lead open in the side panel.
  const [openId, setOpenId] = useState<string | null>(null);
  const open = rows.find((r) => r.id === openId);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  // On a phone the outcome is a toast, which leaves by itself.
  const [toast, setToast] = useState(false);
  const toggle = (id: string) => setSelected((s) => (s.has(id) ? new Set([...s].filter((x) => x !== id)) : new Set(s).add(id)));
  const all = rows.length > 0 && selected.size === rows.length;
  const toggleAll = () => setSelected(all ? new Set() : new Set(rows.map((r) => r.id)));
  // The Fit column appears once the workspace has an ICP (any row with a score).
  const scored = rows.some((r) => r.icp?.score !== null && r.icp?.score !== undefined);
  const split = columns.some((c) => c.kind === "title");

  // Deleting asks once more inline (no browser dialog), since it can't be undone.
  const [confirming, setConfirming] = useState(false);
  const act = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      const res = await fn();
      setResult(res);
      setToast(res.ok);
      setConfirming(false);
      if (res.ok) setSelected(new Set());
    });
  const move = (stage: string) => act(() => moveStage(tableId, [...selected], stage));
  const message = result?.ok ? result.message : undefined;

  return (
    <div className="flex flex-col">
      {selected.size > 0 ? (
        // On a phone it stays at the bottom of the screen, in reach however long the list is.
        <div className="max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:border-t max-md:border-kit-line max-md:bg-kit-surface max-md:pb-[env(safe-area-inset-bottom)] max-md:shadow-kit-dialog">
          <BulkBar
            count={selected.size}
            end={
              confirming ? (
                <>
                  <span className="text-[13px] max-md:basis-full">Delete {selected.size.toLocaleString("en")} {selected.size === 1 ? "lead" : "leads"} for good? Their sequences stop.</span>
                  <Button variant="danger" size="sm" loading={pending} icon={<Trash2 aria-hidden />} onClick={() => act(() => deleteRows(tableId, [...selected]))}>
                    Delete
                  </Button>
                  <Button variant="ghost" size="sm" disabled={pending} onClick={() => setConfirming(false)} autoFocus>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button variant="dangerGhost" size="sm" disabled={pending} icon={<Trash2 aria-hidden />} onClick={() => setConfirming(true)}>
                  Delete
                </Button>
              )
            }
          >
            <span>Move to</span>
            {STAGES.map((s) => (
              <Button key={s} size="sm" disabled={pending} onClick={() => move(s)}>
                {s}
              </Button>
            ))}
            {result && !result.ok && !pending && <Outcome className="basis-full">{result.error}</Outcome>}
          </BulkBar>
        </div>
      ) : (
        message && (
          <>
            <p role="status" className="hidden min-h-11 items-center border-b border-kit-line bg-kit-surface px-4 py-1.5 text-[14px] text-kit-text md:flex">
              {message}
            </p>
            {toast && (
              <div className="md:hidden">
                <Toast onClose={() => setToast(false)}>{message}</Toast>
              </div>
            )}
          </>
        )
      )}

      <Table label="Leads" minWidth={columns.length > 1 && rows.length > 0 ? 960 : undefined} className="hidden md:block">
        <TableHead>
          <Th className="w-10">
            <Checkbox className="block" aria-label="Select all" checked={all} onChange={toggleAll} />
          </Th>
          {scored && (
            <Th className="w-[68px] !pl-0" title="How well each lead fits your ideal customer. Hover a score for why.">
              Fit
            </Th>
          )}
          {columns.map((c) => (
            <Th key={c.key} title={c.prompt} className={c.kind === "ai" ? "!text-kit-accent-ink" : ""}>
              <span className="inline-flex items-center gap-1.5">
                {c.kind === "ai" && <Sparkles aria-hidden className="size-3.5" />}
                {c.name.replace(/_/g, " ").replace(/\burl\b/i, "").trim()}
              </span>
            </Th>
          ))}
          <Th>Stage</Th>
        </TableHead>
        <tbody>
          {rows.length === 0 && <TableEmpty colSpan={columns.length + (scored ? 3 : 2)}>{empty}</TableEmpty>}
          {rows.map((r) => (
            <Tr key={r.id} selected={selected.has(r.id) || openId === r.id} onOpen={() => setOpenId(r.id)}>
              {/* The checkbox cell selects; anywhere else on the row opens the lead. */}
              <Td onClick={(e) => e.stopPropagation()}>
                <Checkbox className="block" aria-label="Select row" checked={selected.has(r.id)} onChange={() => toggle(r.id)} />
              </Td>
              {scored && (
                <Td className="!pl-0" onClick={(e) => e.stopPropagation()}>
                  <ScoreRing fit={r.icp} />
                </Td>
              )}
              {columns.map((c) => (
                <Td key={c.key} className={`max-w-[300px] ${minWidth[c.kind] ?? ""}`}>
                  <Cell col={c} data={r.data} split={split} />
                </Td>
              ))}
              <Td>
                <StageChip stage={r.stage} />
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>

      <div className={`md:hidden ${selected.size > 0 ? "pb-40" : ""}`}>
        {rows.length === 0 ? (
          <div className="px-4 py-16 text-center text-[15px] text-kit-muted">{empty}</div>
        ) : (
          <>
            <div className="border-b border-kit-line bg-kit-head px-4 py-2.5">
              <Checkbox checked={all} onChange={toggleAll}>
                <span className="text-kit-muted">Select all</span>
              </Checkbox>
            </div>
            {rows.map((r) => (
              <PhoneRow
                key={r.id}
                row={r}
                scored={scored}
                hasEmail={columns.some((c) => c.kind === "email")}
                checked={selected.has(r.id)}
                selected={selected.has(r.id) || openId === r.id}
                onCheck={() => toggle(r.id)}
                onOpen={() => setOpenId(r.id)}
              />
            ))}
          </>
        )}
      </div>
      {open && <LeadPanel tableId={tableId} row={open} fields={fields} onClose={() => setOpenId(null)} />}
    </div>
  );
}
