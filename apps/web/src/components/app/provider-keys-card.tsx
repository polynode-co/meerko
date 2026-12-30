"use client";

import { KeyRound, Trash2 } from "lucide-react";
import { useActionState, useState, useTransition, type ReactNode } from "react";
import { actions } from "@/components/app/act";
import { divider, Outcome, rowSub, rows, rowTitle, Section } from "@/app/app/settings/parts";
import { Button, IconButton } from "@/components/ui/button";
import { Select, TextInput } from "@/components/ui/field";

const { removeProviderKey, saveProviderKey } = actions;

type ProviderKey = { provider: string; last4: string; createdAt: string };

const PROVIDERS = [
  { id: "icypeas", name: "Icypeas", role: "Searches, email and phone finding" },
  { id: "firecrawl", name: "Firecrawl", role: "Second try at missed emails" },
  { id: "generect", name: "Generect", role: "Last try at missed emails" },
] as const;

/** Your own Icypeas/Firecrawl/Generect keys. The API checks a key with the provider before storing it, encrypted; only the last 4 come back. */
/** `locked`: Meerko Cloud on Free, where own keys are a Pro feature. Stored keys show as paused and can be removed. */
export function ProviderKeysCard({ keys, title, locked = false, children }: { keys: ProviderKey[]; title: string; locked?: boolean; children: ReactNode }) {
  const [saved, save, saving] = useActionState(saveProviderKey, null);
  const [removing, startRemove] = useTransition();
  const [confirming, setConfirming] = useState<string>();
  const [removeError, setRemoveError] = useState<string>();
  const stored = new Map(keys.map((k) => [k.provider, k]));

  return (
    <Section id="provider-keys" title={title} note={children}>
      <div className={rows}>
        {PROVIDERS.map((p) => {
          const k = stored.get(p.id);
          return (
            <div key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={rowTitle}>{p.name}</span>
                <span className={rowSub}>{p.role}</span>
              </span>
              <span className={`text-right text-[13px] leading-[1.45] ${k ? "font-medium text-kit-text" : "text-kit-muted"}`}>{k ? `…${k.last4} · ${locked ? "paused on Free" : "no credits charged"}` : "not set"}</span>
              {k &&
                (confirming === p.id ? (
                  <span className="flex w-full flex-wrap items-center justify-end gap-1.5 text-[13px] text-kit-text">
                    <span className="mr-1">Remove the {p.name} key?</span>
                    <Button
                      variant="danger"
                      size="sm"
                      loading={removing}
                      onClick={() =>
                        startRemove(async () => {
                          const res = await removeProviderKey(p.id);
                          setRemoveError(res.ok ? undefined : res.error);
                          setConfirming(undefined);
                        })
                      }
                    >
                      {removing ? "Removing…" : "Remove"}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirming(undefined)}>
                      Cancel
                    </Button>
                  </span>
                ) : (
                  <IconButton label={`Remove the ${p.name} key`} icon={<Trash2 />} onClick={() => setConfirming(p.id)} />
                ))}
            </div>
          );
        })}
      </div>

      {!locked && (
        <form action={save} className={`flex flex-col gap-[7px] ${divider}`}>
          <div className="flex flex-col items-start gap-x-2.5 gap-y-4 @min-[520px]:flex-row @min-[520px]:items-end">
            <Select label="Provider" name="provider" defaultValue="icypeas" wrapClassName="@min-[520px]:!w-[150px] @min-[520px]:shrink-0">
              {PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <TextInput label="API key" name="key" type="password" icon={<KeyRound />} required minLength={8} autoComplete="off" spellCheck={false} placeholder="Paste the API key" aria-describedby="provider-key-note" />
            <Button type="submit" size="lg" variant="primary" loading={saving}>
              {saving ? "Checking…" : stored.size ? "Save key" : "Add key"}
            </Button>
          </div>
          <p id="provider-key-note" className={rowSub}>
            Replaces the stored key for that provider · checked with the provider first, at no cost
          </p>
        </form>
      )}

      {saved?.ok && saved.message && <Outcome ok>{saved.message}</Outcome>}
      {(saved && !saved.ok) || removeError ? <Outcome ok={false}>{saved && !saved.ok ? saved.error : removeError}</Outcome> : null}
    </Section>
  );
}
