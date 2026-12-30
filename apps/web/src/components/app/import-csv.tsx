"use client";

import { Upload } from "lucide-react";
import { startTransition, useActionState, useState } from "react";
import { importCsv } from "@/app/app/actions";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { Dialog, DialogBody, DialogFoot } from "@/components/ui/dialog";
import { TextInput } from "@/components/ui/field";
import { FileDrop } from "@/components/ui/file-drop";
import { Outcome } from "@/components/ui/notice";

/** Opens a small form: a CSV with a header row becomes a new table, and the browser goes to it. */
export function ImportCsv({ variant = "outline", className }: { variant?: ButtonVariant; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} icon={<Upload aria-hidden />} onClick={() => setOpen(true)} className={className}>
        Import CSV
      </Button>
      {open && <ImportDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function ImportDialog({ onClose }: { onClose: () => void }) {
  const [state, dispatch, pending] = useActionState(importCsv, null);
  // By hand rather than with `action={…}`, which would drop the picked file after an error.
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => dispatch(data));
  };
  return (
    <Dialog title="Import CSV" onClose={onClose}>
      <form onSubmit={submit}>
        <DialogBody>
          <FileDrop name="file" title="Choose a CSV file" hint="header row · up to 10,000 rows" accept=".csv,text/csv" required />
          <div className="flex flex-col gap-1.5 text-[13px]">
            <p>Recognised columns. Any others become columns too.</p>
            <p className="flex flex-wrap gap-1.5">
              {["first_name", "last_name", "company", "email"].map((c) => (
                <code key={c} className="rounded-[4px] bg-kit-soft px-1.5 py-0.5 font-label text-[12px] text-kit-muted">
                  {c}
                </code>
              ))}
            </p>
          </div>
          <TextInput name="name" label="Table name" placeholder="Defaults to the file name" />
          {state && !state.ok && "columns" in state && state.columns.length > 0 && (
            <label className="flex flex-col gap-1.5 text-[13px]">
              <span className="font-medium">Email column</span>
              <select
                name="emailColumn"
                required
                defaultValue=""
                className="h-9 rounded-[6px] border border-kit-border bg-kit-surface px-2.5 text-[13px] text-kit-ink outline-none focus:border-kit-ink"
              >
                <option value="" disabled>
                  Choose the column with email addresses…
                </option>
                {state.columns.map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>
            </label>
          )}
          {state && !state.ok && !pending && <Outcome>{state.error}</Outcome>}
        </DialogBody>
        <DialogFoot>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={pending} icon={<Upload aria-hidden />}>
            {pending ? "Importing…" : "Import"}
          </Button>
        </DialogFoot>
      </form>
    </Dialog>
  );
}
