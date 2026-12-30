"use client";

import { EyeOff, FilePenLine, KeyRound, Plus } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import type { ApiKey } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { band, headBand, Outcome, row, rowSub, rowTitle, SectionHead } from "@/app/app/settings/parts";
import { formatWhen } from "@/components/app/ui";
import { Button, focusRing } from "@/components/ui/button";
import { capsLabel, Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { RadioCard } from "@/components/ui/choice";
import { CopyButton } from "@/components/ui/copy";
import { Details } from "@/components/ui/details";
import { ConfirmDialog, Dialog, DialogBody, DialogFoot } from "@/components/ui/dialog";
import { labelClass, TextInput } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

const { createApiKey, revokeApiKey } = actions;

const SCOPES = [
  { value: "full", name: "Full access", note: "everything in this workspace" },
  { value: "replies", name: "Drafts only", note: "read replies, save drafts · for an AI that Autopilot starts" },
] as const;

/** The list's columns, once its card is wide enough. Narrower, a key takes two lines. */
const columns = "@2xl:grid-cols-[minmax(0,1fr)_142px_132px_110px_72px]";

/** Keys for the CLI, MCP server and scripts. A new key is shown once; Meerko keeps only its prefix. */
export function ApiKeysCard({ keys, apiUrl, canManage, cloud }: { keys: ApiKey[]; apiUrl: string; canManage: boolean; /** Meerko Cloud, whose customers have no copy of the code to run commands in. */ cloud: boolean }) {
  const [created, create, creating] = useActionState(createApiKey, null);
  const [revoking, startRevoke] = useTransition();
  const [error, setError] = useState<string>();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState<ApiKey>();
  // The last key the person closed the reveal dialog on, so it isn't shown again.
  const [seen, setSeen] = useState<string>();
  const newKey = created?.ok && created.key && created.key !== seen ? created.key : null;
  const command = newKey && (cloud ? `curl ${apiUrl}/v1/me -H "Authorization: Bearer ${newKey}"` : `pnpm meerko login --key ${newKey} --url ${apiUrl}`);
  const newName = newKey ? keys.find((k) => newKey.startsWith(k.prefix))?.name : undefined;
  const closeReveal = () => (setSeen(newKey ?? undefined), setOpen(false));

  return (
    <section id="api-keys" className="scroll-mt-6">
      <SectionHead title="API keys" note="only for scripts and tools you run · your AI signs in without one">
        {canManage && (
          <Button size="sm" icon={<Plus />} onClick={() => setOpen(true)}>
            Create key
          </Button>
        )}
      </SectionHead>
      <Card className="@container">
        {keys.length > 0 && (
          <div className={`hidden @2xl:grid ${columns} ${headBand}`}>
            <span>Name</span>
            <span>Scope</span>
            <span>Key</span>
            <span>Last used</span>
          </div>
        )}
        {keys.length === 0 && <p className="px-[18px] py-3.5 text-[15px] leading-[1.5] text-kit-muted">No API keys yet.</p>}
        {keys.map((k) => (
          <div key={k.id} className={`grid min-h-[52px] grid-cols-[minmax(0,1fr)_auto] items-center gap-y-1.5 py-2.5 ${columns} ${row}`}>
            <span className={`truncate ${rowTitle}`}>{k.name}</span>
            <span className="@max-2xl:justify-self-end">
              <Chip tone={k.scope === "replies" ? "info" : "neutral"} icon={k.scope === "replies" ? FilePenLine : KeyRound}>
                {k.scope === "replies" ? "drafts only" : "full access"}
              </Chip>
            </span>
            <span className={`flex min-w-0 gap-1.5 @2xl:contents ${rowSub}`}>
              <span className="truncate font-label text-[13px] text-kit-muted">{k.prefix}…</span>
              <span aria-hidden className="@2xl:hidden">
                ·
              </span>
              <span className="text-[13px] whitespace-nowrap text-kit-muted">{k.lastUsedAt ? `used ${formatWhen(k.lastUsedAt)}` : "never used"}</span>
            </span>
            {canManage && (
              <Button
                variant="ghost"
                size="sm"
                className="justify-self-end"
                disabled={revoking}
                onClick={() => setAsking(k)}
                aria-label={`Revoke ${k.name}`}
              >
                Revoke
              </Button>
            )}
          </div>
        ))}
        {error && (
          <Outcome ok={false} className={band}>
            {error}
          </Outcome>
        )}
        {!canManage && <p className={`${band} ${rowSub}`}>Sign in with your account, not an API key, to create or revoke keys.</p>}
      </Card>

      {asking && (
        <ConfirmDialog
          title={`Revoke "${asking.name}"?`}
          confirm="Revoke"
          onClose={() => setAsking(undefined)}
          onConfirm={() =>
            startRevoke(async () => {
              const res = await revokeApiKey(asking.id);
              setError(res.ok ? undefined : res.error);
            })
          }
        >
          Anything using it stops working.
        </ConfirmDialog>
      )}

      {open && !newKey && (
        <Dialog title="Create API key" onClose={() => setOpen(false)} width={520}>
          <form action={create}>
            <DialogBody>
              <TextInput label="Name" name="name" required maxLength={100} placeholder="laptop or claude-code" />
              <fieldset className="flex flex-col gap-2">
                <legend className={`${labelClass} mb-1.5`}>What it can do</legend>
                {SCOPES.map((s) => (
                  <RadioCard key={s.value} name="scope" value={s.value} defaultChecked={s.value === "full"} note={s.note}>
                    {s.name}
                  </RadioCard>
                ))}
              </fieldset>
              {created && !created.ok && <Notice tone="error">{created.error}</Notice>}
            </DialogBody>
            <DialogFoot>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={creating}>
                {creating ? "Creating…" : "Create key"}
              </Button>
            </DialogFoot>
          </form>
        </Dialog>
      )}

      {newKey && command && (
        <Dialog title={newName ? `Key created: ${newName}` : "Key created"} onClose={closeReveal} width={560}>
          <DialogBody>
            <Notice icon={EyeOff}>
              <span className="font-medium text-kit-accent-ink">Copy it now. It won&apos;t be shown again.</span>
            </Notice>
            <Secret label="API key" value={newKey} />
            {cloud ? (
              <>
                <p>
                  Paste it into the script or tool that asks for it. What it can do is in the{" "}
                  <a href="/docs/api" target="_blank" rel="noopener" className={`rounded-sm font-medium text-kit-text underline underline-offset-2 ${focusRing}`}>
                    API docs
                  </a>
                  .
                </p>
                <Details>
                  <Secret label="Check that it works, in a terminal" value={command} />
                </Details>
              </>
            ) : (
              <Secret label="Sign in to the command line · run it in your copy of the Meerko code" value={command} />
            )}
          </DialogBody>
          <DialogFoot>
            <Button variant="primary" onClick={closeReveal}>
              Done
            </Button>
          </DialogFoot>
        </Dialog>
      )}
    </section>
  );
}

/** The kit's CopyField, but wrapping: all of the key is in sight the one time it's shown. */
function Secret({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className={capsLabel}>{label}</span>
      <div className="flex items-start gap-3 rounded-kit border border-kit-line bg-kit-head px-3.5 py-[11px]">
        <code className="min-w-0 flex-1 font-label text-[13px] leading-[1.45] break-all text-kit-text">{value}</code>
        <CopyButton text={value} />
      </div>
    </div>
  );
}
