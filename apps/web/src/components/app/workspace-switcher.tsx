"use client";

import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import type { Workspace } from "@meerko/sdk";
import { createWorkspace, switchWorkspace } from "@/app/app/actions";
import { Button } from "@/components/ui/button";
import { capsLabel } from "@/components/ui/card";
import { TextInput } from "@/components/ui/field";
import { menuPanel, menuRow, useDismiss } from "@/components/ui/menu";

/** The workspace's initial on yellow. */
export function WorkspaceAvatar({ name, size = 26 }: { name: string; size?: number }) {
  return (
    <span aria-hidden style={{ width: size, height: size }} className="grid shrink-0 place-items-center rounded-[7px] bg-kit-accent font-head text-[14px] font-bold text-kit-ink">
      {name.trim().charAt(0).toUpperCase() || "M"}
    </span>
  );
}

/**
 * The sidebar's workspace block, which opens into a list of the person's workspaces (one per brand) and a form for a
 * new one. Switching moves this browser's session only; agents and other tabs stay where they are.
 */
export function WorkspaceSwitcher({
  workspace,
  workspaces,
  canCreate,
  warning,
}: {
  workspace: string;
  workspaces: (Workspace & { current: boolean })[];
  /** False when signed in with an API key (self-hosting), which belongs to one workspace. */
  canCreate: boolean;
  /** One line under the name, e.g. when the mailbox needs reconnecting. It fits the block's height, so nothing moves. */
  warning: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [created, create, creating] = useActionState(createWorkspace, null);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useDismiss(open, () => setOpen(false), root, trigger);
  // Done once the page shows another workspace, picked or new.
  const current = workspaces.find((w) => w.current)?.id;
  useEffect(() => {
    setOpen(false);
    setAdding(false);
  }, [current]);

  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title={workspace}
        className="group flex h-[52px] w-full items-center gap-2.5 px-3.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-kit-ink"
      >
        <WorkspaceAvatar name={workspace} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[14px] leading-[1.25] font-semibold text-kit-text">{workspace}</span>
          {warning && <span className="truncate text-[11px] leading-[1.25] font-medium text-kit-danger">{warning}</span>}
        </span>
        <ChevronsUpDown aria-hidden className="size-[15px] shrink-0 text-kit-muted group-hover:text-kit-text" />
      </button>

      {open && (
        <div className={`absolute inset-x-2 top-full z-50 mt-0.5 ${menuPanel}`}>
          <span aria-hidden className={`px-1.5 pt-1.5 pb-1 ${capsLabel}`}>
            Workspaces
          </span>
          <ul aria-label="Workspaces" className="flex max-h-64 flex-col gap-0.5 overflow-y-auto">
            {workspaces.map((w) => (
              <li key={w.id}>
                {w.current ? (
                  <span aria-current="true" className={`${menuRow} hover:bg-transparent`}>
                    <Check aria-label="Current:" className="text-kit-success" />
                    <span className="truncate font-semibold">{w.name}</span>
                  </span>
                ) : (
                  <form action={switchWorkspace}>
                    <input type="hidden" name="workspace_id" value={w.id} />
                    <button title={w.name} className={menuRow}>
                      <span aria-hidden className="size-[15px] shrink-0" />
                      <span className="truncate">{w.name}</span>
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>

          {canCreate && (
            <div className="border-t border-kit-line pt-1">
              {adding ? (
                <form action={create} className="flex flex-col gap-2.5 p-2">
                  <TextInput name="name" autoFocus required maxLength={80} placeholder="Brand name" aria-label="New workspace name" error={created && !created.ok ? created.error : undefined} />
                  <span className="text-[13px] leading-[1.45] text-kit-muted">Shares your plan and credits. Leads, mailboxes and sequences are separate.</span>
                  <Button type="submit" variant="primary" size="sm" full loading={creating}>
                    {creating ? "Creating…" : "Create and switch"}
                  </Button>
                </form>
              ) : (
                <button type="button" onClick={() => setAdding(true)} className={menuRow}>
                  <Plus aria-hidden className="text-kit-muted" /> New workspace
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
