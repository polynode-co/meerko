"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { startTransition, useActionState, useState, useTransition } from "react";
import { actions } from "@/components/app/act";
import { Button, IconButton, type ButtonVariant } from "@/components/ui/button";
import { Dialog, DialogBody, DialogFoot } from "@/components/ui/dialog";
import { errorClass, TextInput } from "@/components/ui/field";
import { Outcome } from "@/components/ui/notice";
import { deleteQuestion } from "@/lib/delete-question";

const { createTable, deleteTable, renameTable } = actions;

/** "New table": a name, then the browser opens the empty table to add leads to. */
export function NewTable({ variant = "outline", className }: { variant?: ButtonVariant; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} icon={<Plus aria-hidden />} onClick={() => setOpen(true)} className={className}>
        New table
      </Button>
      {open && <NewTableDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function NewTableDialog({ onClose }: { onClose: () => void }) {
  const [state, dispatch, pending] = useActionState(createTable, null);
  // By hand rather than with `action={…}`, which would empty the name after an error.
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => dispatch(data));
  };
  return (
    <Dialog title="New table" onClose={onClose}>
      <form onSubmit={submit}>
        <DialogBody>
          <TextInput name="name" label="Table name" required maxLength={120} />
          {state && !state.ok && !pending && <Outcome>{state.error}</Outcome>}
        </DialogBody>
        <DialogFoot>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={pending}>
            {pending ? "Creating…" : "Create"}
          </Button>
        </DialogFoot>
      </form>
    </Dialog>
  );
}

/**
 * Rename and delete for one table in the list. Both ask inline (no browser dialog); delete says which leads and
 * sequences go with it, and is refused while a sequence is sending to the table. `data-editing` tells the row to make room.
 */
export function TableRowActions({ tableId, name, rowCount, sequences }: { tableId: string; name: string; rowCount: number; sequences: string[] }) {
  const [mode, setMode] = useState<"idle" | "rename" | "delete">("idle");
  // Which question was just closed: its button gets the focus back.
  const [closed, setClosed] = useState<"rename" | "delete">();
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const open = (next: "rename" | "delete") => (setValue(name), setError(undefined), setMode(next));
  const close = () => {
    if (mode !== "idle") setClosed(mode);
    setMode("idle");
  };
  const onKeyDown = (e: React.KeyboardEvent) => e.key === "Escape" && !pending && close();

  if (mode === "rename") {
    return (
      <form
        data-editing
        onKeyDown={onKeyDown}
        className="flex flex-wrap items-center justify-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await renameTable(tableId, value);
            if (res.ok) close();
            else setError(res.error);
          });
        }}
      >
        <TextInput value={value} onChange={(e) => setValue(e.target.value)} autoFocus required maxLength={120} aria-label="New name" aria-invalid={error ? true : undefined} wrapClassName="!w-[200px] max-xl:grow" className="!min-h-9 !px-2.5 !py-1" />
        <Button type="submit" variant="primary" size="sm" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        <Button variant="ghost" size="sm" onClick={close}>
          Cancel
        </Button>
        {error && (
          <span role="alert" className={`w-full text-right ${errorClass}`}>
            {error}
          </span>
        )}
      </form>
    );
  }
  if (mode === "delete") {
    return (
      <span data-editing onKeyDown={onKeyDown} className="flex flex-wrap items-center justify-end gap-2">
        <span role={error ? "alert" : undefined} className={`min-w-0 break-words ${error ? errorClass : "text-[13px] text-kit-muted"}`}>
          {error ?? deleteQuestion("it", rowCount, sequences)}
        </span>
        <Button
          variant="danger"
          size="sm"
          loading={pending}
          icon={<Trash2 aria-hidden />}
          onClick={() =>
            start(async () => {
              const res = await deleteTable(tableId);
              if (!res.ok) setError(res.error);
            })
          }
        >
          {pending ? "Deleting…" : "Delete"}
        </Button>
        <Button variant="ghost" size="sm" onClick={close} autoFocus>
          Cancel
        </Button>
      </span>
    );
  }
  return (
    <span className="flex items-center justify-end gap-2">
      <IconButton label={`Rename ${name}`} title="Rename" icon={<Pencil aria-hidden />} onClick={() => open("rename")} autoFocus={closed === "rename"} />
      <IconButton
        label={`Delete ${name}`}
        title="Delete"
        icon={<Trash2 aria-hidden />}
        onClick={() => open("delete")}
        autoFocus={closed === "delete"}
        className="hover:!bg-kit-danger-soft hover:!text-kit-danger"
      />
    </span>
  );
}
