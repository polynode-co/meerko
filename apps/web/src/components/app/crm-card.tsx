"use client";

import { CircleOff, RefreshCw } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import type { CrmConnection } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { band, Outcome, rowSub, rowTitle, SectionHead } from "@/app/app/settings/parts";
import { formatWhen } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Card, headLink } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Toggle } from "@/components/ui/choice";
import { Details } from "@/components/ui/details";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextInput } from "@/components/ui/field";
import { Segmented } from "@/components/ui/tabs";

const { connectCrm, removeCrm, setCrmAutoSync } = actions;

const NAMES = { hubspot: "HubSpot", attio: "Attio" } as const;

/** Settings → CRM: pushes the leads Meerko contacts to HubSpot or Attio, matched by email. */
export function CrmCard({ connection, canManage }: { connection: CrmConnection | null; canManage: boolean }) {
  const [saved, save, saving] = useActionState(connectCrm, null);
  const [provider, setProvider] = useState<"hubspot" | "attio">("hubspot");
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; text: string }>();
  const [replacing, setReplacing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const tokenName = provider === "hubspot" ? "HubSpot service key" : "Attio API key";

  const act = (fn: () => Promise<{ ok: true; message?: string } | { ok: false; error: string }>) =>
    start(async () => {
      const res = await fn();
      setResult(res.ok ? { ok: true, text: res.message ?? "Done" } : { ok: false, text: res.error });
    });

  const form = (
    <form action={save} className="flex flex-col gap-3 px-[18px] py-3.5">
      <Segmented
        name="provider"
        label="CRM"
        value={provider}
        onChange={(v) => setProvider(v as typeof provider)}
        options={[
          { value: "hubspot", label: NAMES.hubspot },
          { value: "attio", label: NAMES.attio },
        ]}
      />
      <p className={rowSub}>
        {provider === "hubspot"
          ? "Paste a key from HubSpot: create it in HubSpot under Development → Keys → Service keys."
          : "Paste a key from Attio: create it in Attio's developer settings."}
      </p>
      <div className="flex gap-2">
        <TextInput name="token" type="password" required autoComplete="off" placeholder={tokenName} aria-label={tokenName} wrapClassName="flex-1" />
        <Button type="submit" loading={saving}>
          {saving ? "Checking…" : "Connect"}
        </Button>
      </div>
      <Details>
        <p>
          {provider === "hubspot"
            ? "Give the service key these scopes: contacts read and write, plus crm.schemas.contacts.read. A private app token works too."
            : "Give the API key read-write access to records and read access to objects."}
        </p>
      </Details>
    </form>
  );

  return (
    <section id="crm" className="min-w-0 scroll-mt-6">
      <SectionHead title="CRM">
        <a href="/docs/crm" className={headLink}>
          How it works →
        </a>
      </SectionHead>
      <Card>
        {connection && (
          <>
            <div className="flex flex-col gap-1.5 border-b border-kit-line px-[18px] py-3.5 last:border-0">
              <span className={`flex flex-wrap items-center gap-2 ${rowTitle}`}>
                {NAMES[connection.provider]}
                {connection.accountName ? ` · ${connection.accountName}` : ""}
                <Chip tone={!connection.autoSync ? "neutral" : connection.lastError ? "note" : "success"} icon={connection.autoSync ? RefreshCw : CircleOff}>
                  {connection.autoSync ? "auto-sync on" : "manual only"}
                </Chip>
              </span>
              <span className={rowSub}>
                key ending in {connection.last4} · {connection.lastSyncedAt ? `synced ${formatWhen(connection.lastSyncedAt)}` : "nothing synced yet"}
              </span>
              {connection.lastError && <span className="text-[13px] leading-[1.45] break-words text-kit-danger">{connection.lastError}</span>}
            </div>
            {canManage && (
              <div className="flex min-h-[60px] flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-kit-line px-[18px] py-3 last:border-0">
                <Toggle on={connection.autoSync} disabled={pending} onClick={() => act(() => setCrmAutoSync(!connection.autoSync))} label={connection.autoSync ? "Turn auto-sync off" : "Turn auto-sync on"}>
                  Auto-sync
                </Toggle>
                <span className="flex flex-wrap gap-1">
                  <Button variant={connection.lastError ? "outline" : "ghost"} size="sm" disabled={pending} aria-expanded={replacing} onClick={() => setReplacing((r) => !r)}>
                    Replace key
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pending}
                    onClick={() => setLeaving(true)}
                  >
                    Disconnect
                  </Button>
                </span>
              </div>
            )}
          </>
        )}

        {!connection && <p className="px-[18px] pt-3.5 text-[14px] leading-[1.45] text-kit-muted">Leads Meerko emails go to your CRM as contacts, matched by email.</p>}
        {canManage && (!connection || replacing) && form}
        {!connection && !canManage && <p className={`px-[18px] py-3 ${rowSub}`}>Sign in with your account, not an API key, to connect one.</p>}

        {saved && (
          <Outcome ok={saved.ok} className={band}>
            {saved.ok ? saved.message : saved.error}
          </Outcome>
        )}
        {result && (
          <Outcome ok={result.ok} className={band}>
            {result.text}
          </Outcome>
        )}
      </Card>
      {leaving && (
        <ConfirmDialog title="Stop pushing leads to the CRM?" confirm="Disconnect" onClose={() => setLeaving(false)} onConfirm={() => act(removeCrm)}>
          Contacts already there stay.
        </ConfirmDialog>
      )}
    </section>
  );
}
