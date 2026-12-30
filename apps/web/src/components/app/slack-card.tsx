"use client";

import { CircleCheck, CircleOff, TriangleAlert } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import type { SlackConnection } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { band, Outcome, rowSub, rowTitle } from "@/app/app/settings/parts";
import { formatWhen } from "@/components/app/ui";
import { Button, focusRing } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Details } from "@/components/ui/details";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextInput } from "@/components/ui/field";

const { installSlack, removeSlack, saveSlackWebhook, testSlack } = actions;

/**
 * Settings → Slack and digest: posts new replies and the AI's drafts to a Slack channel. With the Meerko Slack app,
 * drafts carry Approve and Discard buttons and `/meerko` shows what's waiting; a pasted incoming webhook only posts.
 * Rendered as a block inside the Notifications card.
 */
export function SlackCard({
  connection,
  appAvailable,
  canManage,
  notice,
}: {
  connection: SlackConnection | null;
  appAvailable: boolean;
  canManage: boolean;
  /** How the Slack install ended, when Slack has just sent the browser back. Without `ok` it's neither good nor bad. */
  notice?: { ok?: boolean; text: string };
}) {
  const [saved, save, saving] = useActionState(saveSlackWebhook, null);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; text: string }>();
  const [webhookOpen, setWebhookOpen] = useState(!appAvailable);
  const [leaving, setLeaving] = useState(false);

  const act = (fn: () => Promise<{ ok: true; message?: string } | { ok: false; error: string }>) =>
    start(async () => {
      const res = await fn();
      setResult(res.ok ? { ok: true, text: res.message ?? "Done" } : { ok: false, text: res.error });
    });
  const install = () =>
    start(async () => {
      const res = await installSlack();
      if (res.ok) window.location.href = res.url;
      else setResult({ ok: false, text: res.error });
    });

  const where = connection?.kind === "app" ? `#${connection.channelName ?? "channel"} in ${connection.teamName ?? "Slack"}` : "one channel";
  const [tone, icon, status] = !connection?.enabled ? (["neutral", CircleOff, "off"] as const) : connection.lastError ? (["note", TriangleAlert, "failing"] as const) : (["success", CircleCheck, "connected"] as const);

  return (
    <div id="slack" className="scroll-mt-6 border-b border-kit-line last:border-0">
      {connection ? (
        <div className="flex flex-col gap-1.5 px-[18px] py-3.5">
          <span className={`flex items-center gap-2 ${rowTitle}`}>
            Slack
            <Chip tone={tone} icon={icon}>
              {status}
            </Chip>
          </span>
          <span className={`break-words ${rowSub}`}>
            {where} · {connection.kind === "app" ? "Meerko Slack app" : "posts only"} · {connection.lastPostedAt ? `posted ${formatWhen(connection.lastPostedAt)}` : "nothing posted yet"}
          </span>
          {connection.lastError && <span className="text-[13px] leading-[1.45] break-words text-kit-danger">{connection.lastError}</span>}
          {canManage && (
            <span className="mt-1 flex flex-wrap gap-1.5">
              <Button size="sm" disabled={pending} onClick={() => act(testSlack)}>
                Send test
              </Button>
              {!connection.enabled && connection.kind === "app" && (
                <Button size="sm" disabled={pending} onClick={install}>
                  Reconnect
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={() => setLeaving(true)}
              >
                Disconnect
              </Button>
            </span>
          )}
          {leaving && <ConfirmDialog title="Stop posting to Slack?" confirm="Disconnect" onClose={() => setLeaving(false)} onConfirm={() => act(removeSlack)} />}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 px-[18px] py-3.5">
          <div className="flex items-center gap-4">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className={rowTitle}>Slack</span>
              <span className={rowSub}>
                New replies and drafts in a channel{appAvailable ? ", approved right there" : ""}.{" "}
                <a href="/docs/slack" className={`rounded-sm underline underline-offset-2 hover:text-kit-text ${focusRing}`}>
                  How it works
                </a>
              </span>
            </span>
            {canManage && appAvailable && (
              <Button size="sm" disabled={pending} onClick={install}>
                Add to Slack
              </Button>
            )}
          </div>
          {canManage && appAvailable && !webhookOpen && (
            <button type="button" onClick={() => setWebhookOpen(true)} className={`self-start rounded-sm text-left underline-offset-2 hover:text-kit-text hover:underline ${rowSub} ${focusRing}`}>
              Or connect one channel by its web address (posts only, no buttons)
            </button>
          )}
          {canManage && webhookOpen && (
            <>
              <form action={save} className="flex items-end gap-2">
                <TextInput name="url" type="url" required label="The channel's web address, from Slack" placeholder="https://hooks.slack.com/services/…" wrapClassName="flex-1" />
                <Button type="submit" loading={saving}>
                  {saving ? "Connecting…" : "Connect"}
                </Button>
              </form>
              <Details>
                <p>
                  Slack calls it an incoming webhook.{" "}
                  <a href="https://api.slack.com/messaging/webhooks" target="_blank" rel="noreferrer" className={`rounded-sm text-kit-text underline underline-offset-2 ${focusRing}`}>
                    Create one in Slack
                  </a>{" "}
                  for the channel you want, then copy its URL here.
                </p>
              </Details>
            </>
          )}
          {!canManage && <p className={rowSub}>Sign in with your account, not an API key, to set this up.</p>}
        </div>
      )}

      {notice &&
        (notice.ok === undefined ? (
          <p role="status" className={`text-[14px] leading-5 text-kit-muted ${band}`}>
            {notice.text}
          </p>
        ) : (
          <Outcome ok={notice.ok} className={band}>
            {notice.text}
          </Outcome>
        ))}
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
      {connection && !canManage && <p className={`${band} ${rowSub}`}>Sign in with your account, not an API key, to set this up.</p>}
    </div>
  );
}
