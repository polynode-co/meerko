"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useState, useTransition, type ReactNode } from "react";
import { actions } from "@/components/app/act";
import { band, Outcome, row, rowSub, rowTitle, SectionHead, sectionText } from "@/app/app/settings/parts";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, TextInput } from "@/components/ui/field";

const { removeProviderKey, saveProviderKey } = actions;

type ProviderKey = { provider: string; last4: string; createdAt: string };

const PROVIDERS = [
  { id: "icypeas", name: "Icypeas", role: "searches, email and phone finding" },
  { id: "firecrawl", name: "Firecrawl", role: "second try at missed emails" },
  { id: "generect", name: "Generect", role: "last try at missed emails" },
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
    <section id="provider-keys" className="scroll-mt-6">
      <SectionHead title={title} />
      <div className={sectionText}>{children}</div>
      <Card className="@container">
        {PROVIDERS.map((p) => {
          const k = stored.get(p.id);
          return (
            <div key={p.id} className={`flex min-h-[52px] flex-wrap items-center gap-y-2 py-2.5 @2xl:flex-nowrap ${row}`}>
              <span className="flex min-w-0 flex-1 flex-col @2xl:flex-row @2xl:items-center @2xl:gap-3.5">
                <span className={`shrink-0 @2xl:w-[110px] ${rowTitle}`}>{p.name}</span>
                <span className="min-w-0 flex-1 text-[13px] leading-[1.45] text-kit-muted @2xl:text-[14px]">{p.role}</span>
                <span className={`shrink-0 text-[13px] leading-[1.45] ${k ? "text-kit-text" : "text-kit-muted"}`}>{k ? `…${k.last4} · ${locked ? "paused on Free" : "no credits charged"}` : "not set"}</span>
              </span>
              {k &&
                (confirming === p.id ? (
                  <span className="flex flex-wrap items-center gap-1.5 text-[13px] text-kit-text @max-2xl:w-full">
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

        {!locked && (
          <form action={save} className={`flex flex-col items-start gap-2 bg-kit-head !py-3.5 @2xl:flex-row @2xl:flex-wrap ${band}`}>
            <Select name="provider" defaultValue="icypeas" aria-label="Provider" wrapClassName="@2xl:!w-[150px]">
              {PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <TextInput name="key" type="password" required minLength={8} autoComplete="off" spellCheck={false} placeholder="Paste the API key" aria-label="API key" wrapClassName="@2xl:flex-1" />
            <Button type="submit" loading={saving}>
              {saving ? "Checking…" : stored.size ? "Save key" : "Add key"}
            </Button>
            <p className={`@2xl:basis-full ${rowSub}`}>replaces the stored key for that provider · checked with the provider first, at no cost</p>
          </form>
        )}

        {saved?.ok && saved.message && (
          <Outcome ok className={band}>
            {saved.message}
          </Outcome>
        )}
        {(saved && !saved.ok) || removeError ? (
          <Outcome ok={false} className={band}>
            {saved && !saved.ok ? saved.error : removeError}
          </Outcome>
        ) : null}
      </Card>
    </section>
  );
}
