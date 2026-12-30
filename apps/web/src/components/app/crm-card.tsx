"use client";

import { CircleOff, KeyRound, RefreshCw, TriangleAlert } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import type { CrmConnection } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { actionLink, divider, Outcome, rowSub, rowTitle, Section, StatusWord } from "@/app/app/settings/parts";
import { formatWhen } from "@/components/app/ui";
import { Button, focusRing } from "@/components/ui/button";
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
    <form action={save} className={`flex flex-col gap-5 ${connection ? divider : ""}`}>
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
      <div className="flex max-w-[490px] flex-col gap-[7px]">
        <div className="flex flex-col items-start gap-2.5 @min-[420px]:flex-row @min-[420px]:items-end">
          <TextInput label={tokenName} name="token" type="password" icon={<KeyRound />} required autoComplete="off" placeholder="Paste the key" aria-describedby="crm-key-note" />
          <Button type="submit" size="lg" variant="primary" loading={saving}>
            {saving ? "Checking…" : "Connect"}
          </Button>
        </div>
        <p id="crm-key-note" className={rowSub}>
          {provider === "hubspot" ? "Create it in HubSpot under Development → Keys → Service keys." : "Create it in Attio's developer settings."}
        </p>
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
    <Section
      id="crm"
      title="CRM"
      note="Leads Meerko emails go to your CRM as contacts, matched by email."
      actions={
        <a href="/docs/crm" className={`${actionLink} ${focusRing}`}>
          How it works →
        </a>
      }
    >
      {connection && (
        <>
          <div className="flex flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-3">
              <span className={rowTitle}>
                {NAMES[connection.provider]}
                {connection.accountName ? ` · ${connection.accountName}` : ""}
              </span>
              <StatusWord tone={!connection.autoSync ? "quiet" : connection.lastError ? "bad" : "good"} icon={!connection.autoSync ? CircleOff : connection.lastError ? TriangleAlert : RefreshCw}>
                {connection.autoSync ? "auto-sync on" : "manual only"}
              </StatusWord>
            </span>
            <span className={rowSub}>
              key ending in {connection.last4} · {connection.lastSyncedAt ? `synced ${formatWhen(connection.lastSyncedAt)}` : "nothing synced yet"}
            </span>
            {connection.lastError && <span className="text-[13px] leading-[1.45] break-words text-kit-danger">{connection.lastError}</span>}
          </div>
          {canManage && (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
              <Toggle on={connection.autoSync} disabled={pending} onClick={() => act(() => setCrmAutoSync(!connection.autoSync))} label={connection.autoSync ? "Turn auto-sync off" : "Turn auto-sync on"}>
                Auto-sync
              </Toggle>
              <span className="flex flex-wrap gap-1.5">
                <Button variant="filled" size="sm" disabled={pending} aria-expanded={replacing} onClick={() => setReplacing((r) => !r)}>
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

      {canManage && (!connection || replacing) && form}
      {!connection && !canManage && <p className={rowSub}>Sign in with your account, not an API key, to connect one.</p>}

      {saved && <Outcome ok={saved.ok}>{saved.ok ? saved.message : saved.error}</Outcome>}
      {result && <Outcome ok={result.ok}>{result.text}</Outcome>}
      {leaving && (
        <ConfirmDialog title="Stop pushing leads to the CRM?" confirm="Disconnect" onClose={() => setLeaving(false)} onConfirm={() => act(removeCrm)}>
          Contacts already there stay.
        </ConfirmDialog>
      )}
    </Section>
  );
}
