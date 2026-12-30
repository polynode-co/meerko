"use client";

import { UserPlus } from "lucide-react";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { actions } from "@/components/app/act";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { capsLabel } from "@/components/ui/card";
import { Dialog, DialogBody, DialogFoot } from "@/components/ui/dialog";
import { TextInput } from "@/components/ui/field";
import { Outcome } from "@/components/ui/notice";

const { addLead } = actions;

interface Target {
  /** Without it, the lead goes into a new "My leads" table. */
  tableId?: string;
  /** The table's own columns (beyond name, email, company and title), so their placeholders get a value. */
  extraColumns?: { key: string; name: string }[];
}

/** One person, typed in: for a referral, someone met at an event, or a test send to yourself. */
export function AddLead({ variant = "outline", className, ...target }: Target & { variant?: ButtonVariant; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} icon={<UserPlus aria-hidden />} onClick={() => setOpen(true)} className={className}>
        Add lead
      </Button>
      {open && <AddLeadDialog {...target} onClose={() => setOpen(false)} />}
    </>
  );
}

export function AddLeadDialog({ tableId, extraColumns = [], onClose }: Target & { onClose: () => void }) {
  const [state, dispatch, pending] = useActionState(addLead, null);
  const form = useRef<HTMLFormElement>(null);
  // After a successful add, clear the form for the next person and keep it open.
  useEffect(() => {
    if (!state?.ok) return;
    form.current?.reset();
    form.current?.querySelector<HTMLInputElement>("[name=first_name]")?.focus();
  }, [state]);
  const error = state && !state.ok && !pending ? state.error : undefined;
  // The email is the only field that's checked; its errors go under it.
  const emailError = error && /^(Add their|That) email/.test(error) ? error : undefined;

  // Submitted by hand rather than with `action={…}`, which would empty the form after an error too.
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => dispatch(data));
  };

  return (
    <Dialog title="Add lead" onClose={onClose} width={520}>
      <form ref={form} onSubmit={submit} noValidate>
        {tableId && <input type="hidden" name="tableId" value={tableId} />}
        <DialogBody>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput name="first_name" label="First name" />
            <TextInput name="last_name" label="Last name" />
            <TextInput name="email" type="email" required label="Email (required)" placeholder="name@company.com" error={emailError} wrapClassName="sm:col-span-2" />
            <TextInput name="company" label="Company" />
            <TextInput name="title" label="Job title" />
          </div>
          {extraColumns.length > 0 && (
            <div className="flex flex-col gap-3 border-t border-kit-line pt-4">
              <span className={capsLabel}>Table columns</span>
              <div className="grid gap-4 sm:grid-cols-2">
                {extraColumns.map((c) => (
                  <TextInput key={c.key} name={`col:${c.key}`} label={c.name} />
                ))}
              </div>
            </div>
          )}
          {!tableId && <p className="text-[13px]">They go into a new table called “My leads”.</p>}
          {state?.ok && !pending && <Outcome ok>{state.message}</Outcome>}
          {error && !emailError && <Outcome>{error}</Outcome>}
        </DialogBody>
        <DialogFoot>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" variant="primary" loading={pending} icon={<UserPlus aria-hidden />}>
            {pending ? "Adding…" : "Add"}
          </Button>
        </DialogFoot>
      </form>
    </Dialog>
  );
}
