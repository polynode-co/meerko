"use client";

import { Upload } from "lucide-react";
import { startTransition, useActionState, useState } from "react";
import { actions } from "@/components/app/act";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { Dialog, DialogBody, DialogFoot } from "@/components/ui/dialog";
import { Select, TextInput } from "@/components/ui/field";
import { FileDrop } from "@/components/ui/file-drop";
import { Outcome } from "@/components/ui/notice";

const { importCsv } = actions;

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
  // The file the last answer is about: picking another one starts over.
  const [answered, setAnswered] = useState(true);
  const failed = state && !state.ok && answered ? state : null;
  // By hand rather than with `action={…}`, which would drop the picked file after an error.
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setAnswered(true);
    startTransition(() => dispatch(data));
  };
  return (
    <Dialog title="Import CSV" onClose={onClose}>
      <form onSubmit={submit}>
        <DialogBody>
          <FileDrop name="file" title="Choose a CSV file" hint="header row · up to 10,000 rows" accept=".csv,text/csv" required onFile={() => setAnswered(false)} />
          <div className="flex flex-col gap-1.5 text-[13px]">
            <p>Names like these are recognised, in English, Spanish, French and German. Any others become columns too.</p>
            <p className="flex flex-wrap gap-1.5">
              {["first_name", "last_name", "company", "email"].map((c) => (
                <code key={c} className="rounded-[4px] bg-kit-soft px-1.5 py-0.5 font-label text-[12px] text-kit-muted">
                  {c}
                </code>
              ))}
            </p>
          </div>
          <TextInput name="name" label="Table name" placeholder="Defaults to the file name" />
          {failed && !pending && <Outcome>{failed.error}</Outcome>}
          {failed?.columns && (
            <Select name="emailColumn" label="Email column" defaultValue={failed.guess} hint="The columns in your file.">
              {failed.columns.map((c, i) => (
                <option key={i} value={i}>
                  {c || `Column ${i + 1}`}
                </option>
              ))}
              <option value="none">None, this file has no emails</option>
            </Select>
          )}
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
