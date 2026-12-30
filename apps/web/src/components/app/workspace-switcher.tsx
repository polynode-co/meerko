"use client";

import { ChevronsUpDown, Plus, TriangleAlert } from "lucide-react";
import { startTransition, useActionState, useEffect, useState, useTransition } from "react";
import type { Workspace } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogFoot } from "@/components/ui/dialog";
import { TextInput } from "@/components/ui/field";
import { Menu, MenuDivider, MenuGroup, MenuItem } from "@/components/ui/menu";

const { createWorkspace, switchWorkspace } = actions;

/** The workspace's initial on yellow; `quiet` for the ones that aren't open. */
export function WorkspaceAvatar({ name, size = 28, quiet = false }: { name: string; size?: number; quiet?: boolean }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={`grid shrink-0 place-items-center rounded-kit-sm font-head text-[14px] font-bold ${quiet ? "bg-kit-soft text-kit-muted" : "bg-kit-accent text-kit-ink"}`}
    >
      {[...name.trim()][0]?.toUpperCase() ?? "M"}
    </span>
  );
}

/**
 * The sidebar's workspace block, which opens into a menu of the person's workspaces (one per brand) and "New
 * workspace". Switching moves this browser's session only; agents and other tabs stay where they are.
 */
export function WorkspaceSwitcher({
  workspace,
  workspaces,
  canCreate,
  warning,
  collapsed = false,
  onNavigate,
}: {
  workspace: string;
  workspaces: (Workspace & { current: boolean })[];
  /** False when signed in with an API key (self-hosting), which belongs to one workspace. */
  canCreate: boolean;
  /** One line under the name, e.g. when the mailbox needs reconnecting. It fits the block's height, so nothing moves. */
  warning: string | null;
  /** Only the initial, with the warning as a red dot. */
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [switching, start] = useTransition();
  // Done once the page shows the new workspace.
  const current = workspaces.find((w) => w.current)?.id;
  useEffect(() => setAdding(false), [current]);

  const switchTo = (id: string) => {
    const form = new FormData();
    form.set("workspace_id", id);
    start(() => switchWorkspace(form));
  };

  return (
    <div className="shrink-0 px-3.5 pt-3 pb-2">
      <Menu
        label={`Workspace: ${workspace}${warning ? `. ${warning}` : ""}`}
        menuLabel="Workspace"
        title={collapsed ? undefined : workspace}
        tip={
          collapsed && (
            <>
              {workspace}
              {warning && <span className="block text-[#fafafa]/75">{warning}</span>}
            </>
          )
        }
        busy={switching}
        side={collapsed ? "right" : "bottom"}
        align="start"
        width="w-64"
        look={`group flex min-h-10 w-full items-center gap-2.5 rounded-kit-sm pl-1 text-left transition-colors hover:bg-kit-nav-hover aria-expanded:bg-kit-nav-hover aria-busy:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-kit-ink ${collapsed ? "" : "pr-1.5"}`}
        trigger={
          <>
            <span className="relative">
              <WorkspaceAvatar name={workspace} />
              {collapsed && warning && <span aria-hidden className="absolute -top-1 -right-1 size-2.5 rounded-full border-2 border-white bg-kit-danger" />}
            </span>
            {!collapsed && (
              <>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-head text-[15px] leading-[1.25] font-semibold tracking-[-0.2px] text-kit-text">{workspace}</span>
                  {warning && <span className="-mr-1 text-[11px] leading-[1.25] font-medium tracking-[-0.2px] text-kit-danger">{warning}</span>}
                </span>
                <ChevronsUpDown aria-hidden className="-ml-1 size-3.5 shrink-0 text-kit-muted group-hover:text-kit-text" />
              </>
            )}
          </>
        }
      >
        {warning && (
          <>
            <MenuItem icon={<TriangleAlert aria-hidden />} danger href="/app/settings#mailboxes" onClick={onNavigate}>
              {warning}
            </MenuItem>
            <MenuDivider />
          </>
        )}
        <MenuGroup label="Workspaces">
          {workspaces.map((w) => (
            <MenuItem key={w.id} icon={<WorkspaceAvatar name={w.name} size={24} quiet={!w.current} />} checked={w.current} title={w.name} onClick={w.current ? undefined : () => switchTo(w.id)}>
              {w.name}
            </MenuItem>
          ))}
        </MenuGroup>
        {canCreate && (
          <>
            <MenuDivider />
            <MenuItem
              icon={
                <span aria-hidden className="grid size-6 place-items-center">
                  <Plus />
                </span>
              }
              onClick={() => setAdding(true)}
            >
              New workspace
            </MenuItem>
          </>
        )}
      </Menu>
      {adding && <NewWorkspaceDialog onClose={() => setAdding(false)} />}
    </div>
  );
}

function NewWorkspaceDialog({ onClose }: { onClose: () => void }) {
  const [state, dispatch, pending] = useActionState(createWorkspace, null);
  // By hand rather than with `action={…}`, which would empty the name after an error.
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => dispatch(data));
  };
  return (
    <Dialog title="New workspace" onClose={onClose}>
      <form onSubmit={submit}>
        <DialogBody>
          <TextInput
            name="name"
            label="Brand name"
            required
            maxLength={80}
            hint="Shares your plan and credits. Leads, mailboxes and sequences are separate."
            error={state && !state.ok && !pending ? state.error : undefined}
          />
        </DialogBody>
        <DialogFoot>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={pending}>
            {pending ? "Creating…" : "Create and switch"}
          </Button>
        </DialogFoot>
      </form>
    </Dialog>
  );
}
