import { ArrowRight, Bell, Bot, CircleCheck, Database, Mail, Pause, Send, Settings, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { drawnFor } from "@/components/app/drawn-for";
import { ConnectedAppsCard } from "@/components/app/connected-apps-card";
import { CrmCard } from "@/components/app/crm-card";
import { DigestCard } from "@/components/app/digest-card";
import { DisconnectMailbox } from "@/components/app/disconnect-mailbox";
import { MailboxConnect } from "@/components/app/mailbox-connect";
import { ResumeMailbox } from "@/components/app/resume-mailbox";
import { SendingModeCard } from "@/components/app/sending-mode-card";
import { SlackCard } from "@/components/app/slack-card";
import { TestEmail } from "@/components/app/test-email";
import { Page } from "@/components/app/ui";
import { ButtonLink, focusRing } from "@/components/ui/button";
import { Card, IconTile } from "@/components/ui/card";
import { Chip, StatusChip } from "@/components/ui/chip";
import { PageHeading } from "@/components/ui/heading";
import { Notice } from "@/components/ui/notice";
import { connectCtas } from "@/lib/assistant-pages";
import { load, mcpUrl } from "@/lib/meerko";
import { MovedToSettings } from "./moved";
import { headBand, row, rowSub, rowTitle, SectionHead, SectionNav } from "./parts";

// Ideal customer, API keys, provider keys, billing and the workspace moved to Settings (/app/workspace); old links to
// them are sent there.

type Search = { gmail_connected?: string; gmail_error?: string; billing?: string; billing_error?: string; connect?: string; email?: string; slack?: string };

/** How the Slack install ended (`?slack=`). */
const slackNotice: Record<string, { ok?: boolean; text: string }> = {
  connected: { ok: true, text: "Slack is connected. New replies and drafts will be posted to the channel you picked." },
  error: { ok: false, text: "Slack wasn't connected. Try Add to Slack again." },
  cancelled: { text: "The Slack install was cancelled." },
};

export default drawnFor(async function SettingsPage({ searchParams }: { searchParams: Promise<Search> }) {
  // The API's Gmail OAuth callback redirects back here with the outcome.
  // `?connect=gmail` (from Reconnect or the CLI; MCP never links it, #186) opens the mailbox form.
  const { gmail_connected, gmail_error, billing: paid, billing_error, connect, email, slack } = await searchParams;
  // Stripe now returns to Settings itself; this catches Checkout sessions started before that, and old links.
  if (paid || billing_error) {
    const q = new URLSearchParams({ ...(paid ? { billing: paid } : {}), ...(billing_error ? { billing_error } : {}) });
    redirect(`/app/workspace?${q}#billing`);
  }
  const [mailboxes, credits, apps, me, billing, connectOptions, slackState, sendingMode, crm] = await load((c) =>
    Promise.all([
      c.listMailboxes(),
      c.getCredits(),
      c.listConnectedApps(),
      c.me(),
      c.getBilling(),
      c.mailboxConnectOptions(),
      c.getSlack(),
      c.getSendingMode(),
      c.getCrm(),
    ]),
  );
  // Each owner's own setting, so only for a signed-in person.
  const digest = me.user ? await load((c) => c.getDigest()) : null;

  const sending = mailboxes.filter((m) => m.status === "active" && !m.heldAt);
  const today = sending.reduce((n, m) => n + m.effectiveLimit, 0);
  const balance = billing.enabled ? billing.balance : credits.enabled ? (credits.balance ?? 0) : null;
  const approve = sendingMode.sequence_emails === "approve" && sendingMode.reply_drafts === "approve";
  const meta = [
    `${mailboxes.length} ${mailboxes.length === 1 ? "mailbox" : "mailboxes"}`,
    `${apps.length} ${apps.length === 1 ? "agent" : "agents"}`,
    approve ? "approve before sending" : "sends on its own",
    balance !== null && `${balance.toLocaleString("en")} credits`,
  ]
    .filter(Boolean)
    .join(" · ");

  const nav: [string, string, LucideIcon, number?][] = [
    ["mailboxes", "Mailboxes", Mail, mailboxes.length],
    ["agent", "Your agent", Bot, apps.length],
    ["sending-mode", "Sending", Send],
    ["notifications", "Notifications", Bell],
    ["crm", "CRM", Database],
  ];

  return (
    <Page>
      <PageHeading
        title="Connections"
        meta={meta}
        actions={
          /* Keyed so Reconnect (a new ?email=) opens a fresh form. */
          <MailboxConnect key={`${connect}:${email}`} oauth={connectOptions.oauth} outlook={connectOptions.outlook} initialOpen={connect === "gmail"} initialEmail={email} />
        }
      />

      {gmail_connected && (
        <Notice tone="success">
          Mailbox connected. Meerko can now send from <span className="font-medium">{gmail_connected}</span>.
        </Notice>
      )}
      {gmail_error && <Notice tone="error">Mailbox not connected: {gmail_error}</Notice>}

      <MovedToSettings />

      <div className="grid gap-5 lg:grid-cols-[176px_minmax(0,1fr)] lg:gap-10">
        <SectionNav label="Connections" items={nav} />

        <div className="flex min-w-0 flex-col gap-9">
          <section id="mailboxes" className="scroll-mt-6">
            <SectionHead title="Mailboxes" note={mailboxes.length ? `${sending.length} sending · ${today.toLocaleString("en")}/day today` : undefined} />
            {/* A table's columns when the card is wide enough for them; otherwise each mailbox stacks. */}
            <Card className="@container">
              {mailboxes.length === 0 ? (
                <p className="px-[18px] py-[18px] text-[15px] leading-[1.55] text-kit-muted">
                  Connect the inbox you send from: Gmail, Google Workspace, Outlook, Microsoft 365, Zoho, Fastmail or any IMAP/SMTP provider.
                </p>
              ) : (
                <div className={`hidden @[740px]:flex ${headBand}`}>
                  <span className="flex-1">Mailbox</span>
                  <span className="w-[164px]">Status</span>
                  <span className="w-[152px]">Sending today</span>
                  <span className="w-[164px]" />
                </div>
              )}
              {mailboxes.map((m) => {
                const limit = m.rampDay ? `${m.effectiveLimit}/day` : `${m.dailyLimit}/day`;
                return (
                  <div key={m.id} className={`flex min-h-[70px] flex-wrap items-center gap-y-2.5 py-3.5 ${row}`}>
                    <span className="flex w-full min-w-0 items-start gap-3.5 @[740px]:w-auto @[740px]:flex-1 @[740px]:items-center">
                      <IconTile icon={Mail} />
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className={`break-words ${rowTitle}`}>{m.email}</span>
                        {m.heldAt ? (
                          <span className="text-[13px] leading-[1.45] break-words text-kit-danger">
                            Paused by Meerko: {m.holdDetail}. Its queued emails wait; your other mailboxes keep sending. Fix the cause, then resume it.
                          </span>
                        ) : m.lastError ? (
                          <span className="text-[13px] leading-[1.45] break-words text-kit-danger">{m.lastError}</span>
                        ) : (
                          (m.displayName || m.login || m.servers) && (
                            <span className={`break-words ${rowSub}`}>
                              {[m.displayName, m.servers && `via ${m.servers.imap.host}`, m.login && `signs in as ${m.login}`].filter(Boolean).join(" · ")}
                            </span>
                          )
                        )}
                      </span>
                    </span>
                    <span className="w-full @[740px]:w-[164px]">
                      {m.status !== "active" ? (
                        <StatusChip status="needs reconnecting" />
                      ) : (
                        <Chip tone={m.heldAt ? "note" : "success"} icon={m.heldAt ? Pause : CircleCheck}>
                          {m.heldAt ? "paused" : "connected"}
                        </Chip>
                      )}
                    </span>
                    <span className="flex flex-1 flex-col gap-0.5 @[740px]:w-[152px] @[740px]:flex-none">
                      <span className={rowTitle}>{m.status !== "active" ? "—" : limit}</span>
                      {m.status === "active" && m.rampDay && (
                        <>
                          <span className={`whitespace-nowrap ${rowSub}`}>
                            ramp day {m.rampDay}/21 → {m.dailyLimit}
                          </span>
                          <span aria-hidden className="mt-1 block h-1 w-full max-w-[150px] overflow-hidden rounded-full bg-kit-soft">
                            <span className="block h-full bg-kit-ink" style={{ width: `${Math.min(100, (m.rampDay / 21) * 100)}%` }} />
                          </span>
                        </>
                      )}
                    </span>
                    <TestEmail
                      mailboxId={m.id}
                      defaultTo={me.user?.email}
                      canSend={m.status === "active"}
                      className="@[740px]:w-[164px]"
                      before={
                        <>
                          {m.heldAt && <ResumeMailbox mailboxId={m.id} email={m.email} />}
                          {m.status === "error" && (
                            <ButtonLink href={`/app/settings?connect=gmail&email=${encodeURIComponent(m.email)}`} size="sm">
                              Reconnect
                            </ButtonLink>
                          )}
                        </>
                      }
                      after={<DisconnectMailbox mailboxId={m.id} email={m.email} limit={limit} />}
                    />
                  </div>
                );
              })}
            </Card>
          </section>

          {/* The arrow in the public pages' label is an icon here. */}
          <ConnectedAppsCard apps={apps} canManage={!!me.user} mcpUrl={mcpUrl()} connect={connectCtas.map((c) => ({ ...c, label: c.label.replace(/ →$/, "") }))} />

          <SendingModeCard mode={sendingMode} canManage={!!me.user} />

          <div className="grid gap-9 xl:grid-cols-2 xl:gap-5">
            <section id="notifications" className="min-w-0 scroll-mt-6">
              <SectionHead title="Notifications" />
              <Card>
                <SlackCard connection={slackState.connection} appAvailable={slackState.app_available} canManage={!!me.user} notice={slack ? slackNotice[slack] : undefined} />
                {digest?.eligible && <DigestCard enabled={digest.enabled} lastSentAt={digest.last_sent_at} />}
              </Card>
            </section>

            <CrmCard connection={crm} canManage={!!me.user} />
          </div>

          <Link
            href="/app/workspace"
            className={`flex items-center gap-3 rounded-kit border border-kit-line bg-kit-head px-4 py-3 text-[14px] leading-[1.45] text-kit-muted transition-colors hover:border-kit-dim hover:text-kit-text ${focusRing}`}
          >
            <Settings aria-hidden className="size-4 shrink-0" />
            <span className="flex-1">
              Ideal customer, API keys, provider keys{billing.enabled ? ", billing" : ""} and the workspace name are in <span className="font-medium text-kit-text">Settings</span>.
            </span>
            <ArrowRight aria-hidden className="size-4 shrink-0" />
          </Link>
        </div>
      </div>
    </Page>
  );
});
