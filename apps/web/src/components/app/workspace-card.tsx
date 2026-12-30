"use client";

import { useActionState } from "react";
import { actions } from "@/components/app/act";
import { Outcome, rowSub, Section } from "@/app/app/settings/parts";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/field";

const { renameWorkspace } = actions;

/** Settings → Workspace: this brand's name. Owners can rename it. */
export function WorkspaceCard({ id, name, canManage }: { id: string; name: string; canManage: boolean }) {
  const [state, rename, renaming] = useActionState(renameWorkspace, null);
  return (
    <Section id="workspace" title="Workspace" note="One per brand · all share one plan and credit balance">
      <form action={rename} className="flex max-w-[480px] flex-wrap items-end gap-2.5">
        <input type="hidden" name="workspace_id" value={id} />
        <TextInput name="name" defaultValue={name} required maxLength={80} disabled={!canManage} label="Workspace name" wrapClassName="@min-[380px]:!w-auto @min-[380px]:flex-1" />
        {canManage && (
          <Button type="submit" size="lg" variant="primary" loading={renaming}>
            {renaming ? "Saving…" : "Rename"}
          </Button>
        )}
        {state && (
          <Outcome ok={state.ok} className="w-full">
            {state.ok ? state.message : state.error}
          </Outcome>
        )}
        {!canManage && <p className={`w-full ${rowSub}`}>Only the workspace&apos;s owner can rename it.</p>}
      </form>
    </Section>
  );
}
