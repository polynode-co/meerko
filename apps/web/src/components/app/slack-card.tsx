"use client";

import { CircleOff, TriangleAlert } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import type { SlackConnection } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { Outcome, rowSub, rowTitle, StatusWord } from "@/app/app/settings/parts";
import { formatWhen } from "@/components/app/ui";
import { Button, focusRing } from "@/components/ui/button";
import { Details } from "@/components/ui/details";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextInput } from "@/components/ui/field";

const { installSlack, removeSlack, saveSlackWebhook, testSlack } = actions;

/**
 * Settings → Slack and digest: posts new replies and the AI's drafts to a Slack channel. With the Meerko Slack app,
 * drafts carry Approve and Discard buttons and `/meerko` shows what's waiting; a pasted incoming webhook only posts.
 * Rendered as a row of the "Slack and digest" section.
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
  const [tone, icon, status] = !connection?.enabled ? (["quiet", CircleOff, "off"] as const) : connection.lastError ? (["bad", TriangleAlert, "failing"] as const) : (["good", undefined, "connected"] as const);

  return (
    <div id="slack" className="flex scroll-mt-6 flex-col gap-4">
      {connection ? (
        <>
          <div className="flex flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-3">
              <span className={rowTitle}>Slack</span>
              <StatusWord tone={tone} icon={icon}>
                {status}
              </StatusWord>
            </span>
            <span className={`break-words ${rowSub}`}>
              {where} · {connection.kind === "app" ? "Meerko Slack app" : "posts only"} · {connection.lastPostedAt ? `posted ${formatWhen(connection.lastPostedAt)}` : "nothing posted yet"}
            </span>
            {connection.lastError && <span className="text-[13px] leading-[1.45] break-words text-kit-danger">{connection.lastError}</span>}
          </div>
          {canManage && (
            <span className="flex flex-wrap gap-1.5">
              <Button size="sm" variant="filled" disabled={pending} onClick={() => act(testSlack)}>
                Send test
              </Button>
              {!connection.enabled && connection.kind === "app" && (
                <Button size="sm" variant="filled" disabled={pending} onClick={install}>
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
        </>
      ) : (
        <>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className={rowTitle}>Slack</span>
            <span className={rowSub}>
              New replies and drafts in a channel{appAvailable ? ", approved right there" : ""}.{" "}
              <a href="/docs/slack" className={`rounded-sm font-medium text-kit-text underline-offset-2 hover:underline ${focusRing}`}>
                How it works
              </a>
            </span>
          </span>
          {canManage && appAvailable && (
            <Button size="lg" variant="primary" className="self-start" disabled={pending} onClick={install}>
              Add to Slack
            </Button>
          )}
          {canManage && appAvailable && !webhookOpen && (
            <button type="button" onClick={() => setWebhookOpen(true)} className={`self-start rounded-sm text-left underline-offset-2 hover:text-kit-text hover:underline ${rowSub} ${focusRing}`}>
              Or connect one channel by its web address (posts only, no buttons)
            </button>
          )}
          {canManage && webhookOpen && (
            <>
              <form action={save} className="flex max-w-[490px] flex-col items-start gap-2.5 @min-[420px]:flex-row @min-[420px]:items-end">
                <TextInput name="url" type="url" required label="The channel's web address, from Slack" placeholder="https://hooks.slack.com/services/…" />
                <Button type="submit" size="lg" variant={appAvailable ? "filled" : "primary"} loading={saving}>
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
        </>
      )}

      {notice &&
        (notice.ok === undefined ? (
          <p role="status" className="text-[14px] leading-5 text-kit-muted">
            {notice.text}
          </p>
        ) : (
          <Outcome ok={notice.ok}>{notice.text}</Outcome>
        ))}
      {saved && <Outcome ok={saved.ok}>{saved.ok ? saved.message : saved.error}</Outcome>}
      {result && <Outcome ok={result.ok}>{result.text}</Outcome>}
      {connection && !canManage && <p className={rowSub}>Sign in with your account, not an API key, to set this up.</p>}
    </div>
  );
}
