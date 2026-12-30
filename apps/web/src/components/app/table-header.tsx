"use client";

import { Check, CloudUpload, Ellipsis, Phone, Send, Sparkles, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { ButtonLink, IconButton } from "@/components/ui/button";
import { PageHeading } from "@/components/ui/heading";
import { Menu, MenuDivider, MenuItem, menuRow } from "@/components/ui/menu";
import { AddLead, AddLeadDialog } from "./add-lead";
import { CRM_NAMES, CrmSyncButton, useCrmSync, type CrmProvider } from "./crm-sync-button";
import { DeleteTable } from "./delete-table";
import { EnrichButton, FIT_TITLE, PHONE_TITLE, PhoneButton, useFindEmails, useFindPhones } from "./enrich-button";
import { RunLine } from "./leads-notes";

/**
 * The top of a lead table: its name, what can be done with it, and a line for each run. On a phone everything but
 * "New sequence" is in a menu; both share the runs, so either can start one and see how it goes.
 */
export function TableHeader({
  tableId,
  name,
  meta,
  rowCount,
  sequences,
  scored,
  canFindEmails,
  canFindPhones,
  crm,
  extraColumns,
}: {
  tableId: string;
  name: string;
  meta: string;
  rowCount: number;
  /** The names of the sequences that go with the table. */
  sequences: string[];
  scored: boolean;
  canFindEmails: boolean;
  canFindPhones: boolean;
  crm?: CrmProvider;
  extraColumns: { key: string; name: string }[];
}) {
  const emails = useFindEmails(tableId, scored);
  const phones = useFindPhones(tableId);
  const sync = useCrmSync(tableId, crm);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<"no" | "ask" | "cancelled">("no");
  const [refused, setRefused] = useState<string>();
  const menu = useRef<HTMLDivElement>(null);
  // The menu's items go away with it, so its button takes the focus first: a dialog gives it back there.
  const fromMenu = (fn: () => void) => () => {
    menu.current?.querySelector("button")?.focus();
    fn();
  };
  const ask = () => (setRefused(undefined), setDeleting("ask"));
  const cancel = () => {
    setRefused(undefined);
    setDeleting("cancelled");
    // On a phone the question came from the menu. On a desktop this is hidden, and the bin takes the focus.
    menu.current?.querySelector("button")?.focus();
  };
  const confirm = deleting === "ask" && (
    <DeleteTable tableId={tableId} rowCount={rowCount} sequences={sequences} refused={!!refused} onError={setRefused} onCancel={cancel} />
  );
  const newSequence = (className = "") => (
    <ButtonLink href={`/app/sequences/new?table=${tableId}`} variant="primary" marked full={!!className} icon={<Send aria-hidden />} className={className}>
      New sequence
    </ButtonLink>
  );

  return (
    <>
      <PageHeading
        eyebrow={
          <>
            <Link href="/app/leads">Leads</Link> /
          </>
        }
        title={name}
        meta={meta}
        actions={
          <>
            <div className="hidden flex-wrap items-center gap-2 md:flex">
              {canFindEmails && <EnrichButton emails={emails} />}
              {canFindPhones && <PhoneButton running={phones.running} finding={phones.run?.state === "running"} onClick={phones.ask} />}
              {crm && <CrmSyncButton provider={crm} running={sync.running} onClick={sync.start} />}
              <AddLead variant="secondary" tableId={tableId} extraColumns={extraColumns} />
              {newSequence()}
              {confirm || <IconButton label="Delete table" size="md" icon={<Trash2 aria-hidden />} onClick={ask} autoFocus={deleting === "cancelled"} />}
            </div>
            <div className="flex w-[48rem] max-w-full flex-col gap-3 md:hidden">
              <div ref={menu} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">{newSequence("w-full")}</div>
                <Menu trigger={<Ellipsis aria-hidden />} label="Table actions">
                  {canFindEmails && (
                    <>
                      <MenuItem icon={<Sparkles aria-hidden />} disabled={emails.running} onClick={fromMenu(emails.ask)}>
                        Find & verify emails
                      </MenuItem>
                      {scored && (
                        // Stays open: the tick is for the line above it.
                        <div role="none" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            role="menuitemcheckbox"
                            aria-checked={emails.goodFitsOnly}
                            tabIndex={-1}
                            title={FIT_TITLE}
                            disabled={emails.running}
                            onClick={() => emails.setGoodFitsOnly(!emails.goodFitsOnly)}
                            className={`${menuRow} !text-[13px] text-kit-muted`}
                          >
                            <span aria-hidden className={`grid size-[18px] shrink-0 place-items-center rounded-[5px] border [&_svg]:!size-3 ${emails.goodFitsOnly ? "border-kit-ink bg-kit-ink text-white" : "border-kit-line-strong bg-white"}`}>
                              {emails.goodFitsOnly && <Check strokeWidth={3} />}
                            </span>
                            Fit 70+ only
                          </button>
                        </div>
                      )}
                    </>
                  )}
                  {canFindPhones && (
                    <div role="none" title={PHONE_TITLE}>
                      <MenuItem icon={<Phone aria-hidden />} disabled={phones.running} onClick={fromMenu(phones.ask)}>
                        Find phones
                      </MenuItem>
                    </div>
                  )}
                  {crm && (
                    <MenuItem icon={<CloudUpload aria-hidden />} disabled={sync.running} onClick={fromMenu(sync.start)}>
                      Sync to {CRM_NAMES[crm]}
                    </MenuItem>
                  )}
                  <MenuItem icon={<UserPlus aria-hidden />} onClick={fromMenu(() => setAdding(true))}>
                    Add lead
                  </MenuItem>
                  <MenuDivider />
                  <MenuItem icon={<Trash2 aria-hidden />} danger onClick={fromMenu(ask)}>
                    Delete table
                  </MenuItem>
                </Menu>
              </div>
              {confirm}
            </div>
          </>
        }
      />
      {adding && <AddLeadDialog tableId={tableId} extraColumns={extraColumns} onClose={() => setAdding(false)} />}
      {emails.question}
      {phones.question}
      <RunLine run={emails.run} />
      <RunLine run={phones.run} />
      <RunLine run={sync.run} />
      {refused && <RunLine run={{ state: "failed", text: refused }} />}
    </>
  );
}
