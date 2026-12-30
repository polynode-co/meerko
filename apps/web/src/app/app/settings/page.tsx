import { Bell, Bot, Building2, CircleCheck, CreditCard, Database, KeyRound, Mail, Pause, Send, Target, Wrench } from "lucide-react";
import type { ReactNode } from "react";
import { ApiKeysCard } from "@/components/app/api-keys-card";
import { BillingCard } from "@/components/app/billing-card";
import { drawnFor } from "@/components/app/drawn-for";
import { ConnectedAppsCard } from "@/components/app/connected-apps-card";
import { CrmCard } from "@/components/app/crm-card";
import { DigestCard } from "@/components/app/digest-card";
import { DisconnectMailbox } from "@/components/app/disconnect-mailbox";
import { IcpCard } from "@/components/app/icp-card";
import { MailboxConnect } from "@/components/app/mailbox-connect";
import { ProviderKeysCard } from "@/components/app/provider-keys-card";
import { ResumeMailbox } from "@/components/app/resume-mailbox";
import { SectionNav, type NavGroup } from "@/components/app/section-nav";
import { SendingModeCard } from "@/components/app/sending-mode-card";
import { SlackCard } from "@/components/app/slack-card";
import { TestEmail } from "@/components/app/test-email";
import { Page } from "@/components/app/ui";
import { WorkspaceCard } from "@/components/app/workspace-card";
import { ButtonLink } from "@/components/ui/button";
import { capsLabel, Card, IconTile } from "@/components/ui/card";
import { Chip, StatusChip } from "@/components/ui/chip";
import { PageHeading } from "@/components/ui/heading";
import { Notice } from "@/components/ui/notice";
import { connectCtas } from "@/lib/assistant-pages";
import { mailLogo } from "@/lib/connection-logos";
import { countryName } from "@/lib/country-name";
import { load, mcpUrl, publicApiUrl } from "@/lib/meerko";
import { headBand, row, rowSub, rowTitle, SectionHead } from "./parts";

// Settings, all of it on one page: what Meerko is connected to, then everything else. Its `#` sections are linked from
// emails already sent, the docs and the MCP tools, so they keep their ids. /app/workspace, where half of them used to
// be, redirects here (next.config.ts), and a browser keeps the `#` through that.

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
  const [mailboxes, credits, apps, me, billing, connectOptions, slackState, sendingMode, crm, keys, apiKeys, icp] = await load((c) =>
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
      c.listProviderKeys(),
      c.listApiKeys(),
      c.getIcp(),
    ]),
  );
  // Each owner's own setting, so only for a signed-in person.
  const digest = me.user ? await load((c) => c.getDigest()) : null;

  const sending = mailboxes.filter((m) => m.status === "active" && !m.heldAt);
  const today = sending.reduce((n, m) => n + m.effectiveLimit, 0);
  const balance = billing.enabled ? billing.balance : credits.enabled ? (credits.balance ?? 0) : null;
  const meta = [
    me.workspace.name,
    billing.enabled && `${billing.plan === "free" ? "Free" : "Pro"} plan`,
    `${mailboxes.length} ${mailboxes.length === 1 ? "mailbox" : "mailboxes"}`,
    balance !== null && `${balance.toLocaleString("en")} credits`,
  ]
    .filter(Boolean)
    .join(" · ");
  const providerKeys = billing.enabled ? "Provider keys" : "Credits & keys";

  const groups: NavGroup[] = [
    {
      label: "Connections",
      items: [
        { id: "mailboxes", name: "Mailboxes", icon: <Mail aria-hidden />, count: mailboxes.length },
        { id: "agent", name: "Your AI", icon: <Bot aria-hidden />, count: apps.length },
        { id: "notifications", name: "Slack and digest", icon: <Bell aria-hidden /> },
        { id: "crm", name: "CRM", icon: <Database aria-hidden /> },
      ],
    },
    {
      label: "General",
      items: [
        { id: "icp", name: "Ideal customer", icon: <Target aria-hidden /> },
        { id: "sending-mode", name: "Sending", icon: <Send aria-hidden /> },
        ...(billing.enabled ? [{ id: "billing", name: "Plan & credits", icon: <CreditCard aria-hidden /> }] : []),
        ...(me.user ? [{ id: "workspace", name: "Workspace", icon: <Building2 aria-hidden /> }] : []),
        { id: "api-keys", name: "API keys", icon: <KeyRound aria-hidden />, count: apiKeys.length },
        { id: "provider-keys", name: providerKeys, icon: <Wrench aria-hidden /> },
      ],
    },
  ];

  return (
    <Page>
      <PageHeading
        title="Settings"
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

      <div className="grid gap-5 lg:grid-cols-[176px_minmax(0,1fr)] lg:gap-10">
        <SectionNav label="Settings" groups={groups} />

        {/* On a phone the bar and the row of links stay on top, so a link to a part stops below them (on top of the page's own scroll padding). */}
        <div className="flex min-w-0 flex-col gap-12 max-lg:[&_[id]]:scroll-mt-11">
          <Part label="Connections">
            <section id="mailboxes" className="scroll-mt-6">
              <SectionHead title="Mailboxes" note={mailboxes.length ? `${sending.length} sending · ${today.toLocaleString("en")}/day today` : undefined} />
              {/* A table's columns when the card is wide enough for them; otherwise each mailbox stacks. */}
              <Card className="@container">
                {mailboxes.length === 0 ? (
                  <p className="px-[18px] py-[18px] text-[15px] leading-[1.55] text-kit-muted">
                    Connect the inbox you send from: Gmail, Google Workspace, Outlook, Microsoft 365, Zoho, Fastmail or any other email provider.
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
                  // What's wrong with it takes the place of these.
                  const about = m.heldAt || m.lastError ? "" : [m.displayName, m.servers && `via ${m.servers.imap.host}`, m.login && `signs in as ${m.login}`].filter(Boolean).join(" · ");
                  return (
                    <div key={m.id} className={`flex min-h-[70px] flex-wrap items-center gap-y-2.5 py-3.5 ${row}`}>
                      <span className="flex w-full min-w-0 items-start gap-3.5 @[740px]:w-auto @[740px]:flex-1 @[740px]:items-center">
                        <IconTile icon={Mail} {...mailLogo(m, `${m.email} ${about}`)} />
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span className={`break-words ${rowTitle}`}>{m.email}</span>
                          {m.heldAt ? (
                            <span className="text-[13px] leading-[1.45] break-words text-kit-danger">
                              Paused by Meerko: {m.holdDetail}. Its queued emails wait; your other mailboxes keep sending. Fix the cause, then resume it.
                            </span>
                          ) : m.lastError ? (
                            <span className="text-[13px] leading-[1.45] break-words text-kit-danger">{m.lastError}</span>
                          ) : (
                            about && <span className={`break-words ${rowSub}`}>{about}</span>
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
                        after={<DisconnectMailbox mailbox={{ id: m.id, email: m.email, provider: m.provider, servers: m.servers }} limit={limit} />}
                      />
                    </div>
                  );
                })}
              </Card>
            </section>

            {/* The arrow in the public pages' label is an icon here. */}
            <ConnectedAppsCard apps={apps} canManage={!!me.user} mcpUrl={mcpUrl()} connect={connectCtas.map((c) => ({ ...c, label: c.label.replace(/ →$/, "") }))} />

            <div className="grid gap-9 xl:grid-cols-2 xl:gap-5">
              <section id="notifications" className="min-w-0 scroll-mt-6">
                <SectionHead title="Slack and digest" />
                <Card>
                  <SlackCard connection={slackState.connection} appAvailable={slackState.app_available} canManage={!!me.user} notice={slack ? slackNotice[slack] : undefined} />
                  {digest?.eligible && <DigestCard enabled={digest.enabled} lastSentAt={digest.last_sent_at} />}
                </Card>
              </section>

              <CrmCard connection={crm} canManage={!!me.user} />
            </div>
          </Part>

          <Part label="General">
            <IcpCard icp={icp} countries={(icp?.countries ?? []).map(countryName).join(", ")} />

            <SendingModeCard mode={sendingMode} canManage={!!me.user} />

            {billing.enabled && <BillingCard billing={billing} canManage={me.user?.role === "owner"} paid={paid} error={billing_error} />}

            {me.user && <WorkspaceCard id={me.workspace.id} name={me.workspace.name} canManage={me.user.role === "owner"} />}

            {/* `billing` is only on in Meerko Cloud. */}
            <ApiKeysCard keys={apiKeys} apiUrl={publicApiUrl()} canManage={!!me.user} cloud={billing.enabled} />

            <ProviderKeysCard keys={keys} title={billing.enabled ? "Provider keys" : "Credits & provider keys"} locked={billing.enabled && billing.plan === "free"}>
              {billing.enabled && billing.plan === "free" ? (
                <>
                  Your own keys are a Pro feature on Meerko Cloud; on Free, lookups run on Meerko&apos;s keys and your credits. Upgrade in <a href="#billing" className="rounded-sm text-kit-text underline underline-offset-2">Plan &amp; credits</a>, or{" "}
                  <a href="/docs/self-hosting" className="rounded-sm text-kit-text underline underline-offset-2">
                    self-host Meerko
                  </a>{" "}
                  to use your own keys for free.
                </>
              ) : billing.enabled ? (
                "Your own keys run lookups with no Meerko credits charged."
              ) : credits.enabled ? (
                <>
                  Balance <span className="font-semibold text-kit-text">{(credits.balance ?? 0).toLocaleString("en")} credits</span>. Found emails cost 5,
                  verifications 1, search results 1, phone numbers 40; misses are free. Your own keys skip credits.
                </>
              ) : (
                "Credits are off on this install: searches and enrichment use your own provider keys."
              )}
            </ProviderKeysCard>
          </Part>
        </div>
      </div>
    </Page>
  );
});

/** A group of Settings' sections under its name, the same as in the links beside them. */
function Part({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-9">
      <span aria-hidden className={`-mb-5 border-b border-kit-line pb-2 ${capsLabel}`}>
        {label}
      </span>
      {children}
    </div>
  );
}
