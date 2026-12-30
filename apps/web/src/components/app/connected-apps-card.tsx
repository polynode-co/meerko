"use client";

import { ArrowUpRight, Bot } from "lucide-react";
import { useState, useTransition } from "react";
import type { ConnectedApp } from "@meerko/sdk";
import { actions } from "@/components/app/act";
import { band, Outcome, row, rowSub, rowTitle, SectionHead } from "@/app/app/settings/parts";
import { ListingLink } from "@/components/analytics/listing-link";
import { formatWhen } from "@/components/app/ui";
import { Button, buttonClass } from "@/components/ui/button";
import { capsLabel, Card, headLink, IconTile } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy";
import { ConfirmDialog } from "@/components/ui/dialog";
import type { ListedClient } from "@/lib/official-listings";

const { disconnectApp } = actions;

/** Connections → Your agent: agents and the CLI that signed in with OAuth. Disconnecting ends their access at once. */
export function ConnectedAppsCard({
  apps,
  canManage,
  mcpUrl,
  connect = [],
}: {
  apps: ConnectedApp[];
  canManage: boolean;
  /** This install's MCP address, shown under the list. */
  mcpUrl: string;
  /** Ways in: Meerko's listings in Claude's and ChatGPT's directories, or the steps for this install's own address. */
  connect?: { label: string; client: ListedClient }[];
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [asking, setAsking] = useState<ConnectedApp>();
  return (
    <section id="agent" className="scroll-mt-6">
      <SectionHead title="Your agent" note="signed in over MCP">
        <a href="/docs/claude-code" className={headLink}>
          Setup guides →
        </a>
      </SectionHead>
      <Card>
        {apps.length === 0 && <p className="border-b border-kit-line px-[18px] py-3.5 text-[15px] leading-[1.5] text-kit-muted last:border-0">No agent connected yet.</p>}
        {apps.map((a) => (
          <div key={a.id} className={`flex flex-wrap items-center gap-y-2 py-3 ${row}`}>
            <span className="flex min-w-0 items-center gap-3.5 max-sm:w-full sm:flex-1">
              <IconTile icon={Bot} />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className={rowTitle}>{a.name}</span>
                <span className={`break-words ${rowSub}`}>
                  by {a.userEmail} · connected {formatWhen(a.createdAt)}
                </span>
              </span>
            </span>
            <span className="flex items-center gap-2 text-[13px] text-kit-muted max-sm:flex-1 max-sm:pl-12">
              {a.lastUsedAt && <span aria-hidden className="size-[7px] rounded-full bg-kit-success" />}
              {a.lastUsedAt ? `used ${formatWhen(a.lastUsedAt)}` : "never used"}
            </span>
            {canManage && (
              <Button
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={() => setAsking(a)}
                aria-label={`Disconnect ${a.name}`}
              >
                Disconnect
              </Button>
            )}
          </div>
        ))}
        {connect.length > 0 && (
          <div className={`flex flex-wrap gap-2 first:border-0 ${band}`}>
            {connect.map((c) => (
              <ListingLink key={c.client} client={c.client} mcpUrl={mcpUrl} location="settings" className={buttonClass(c.client === "claude" && apps.length === 0 ? "accent" : "outline", "sm")}>
                <ArrowUpRight aria-hidden /> {c.label}
              </ListingLink>
            ))}
          </div>
        )}
        <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 bg-kit-head first:border-0 ${band}`}>
          <span className={`${capsLabel} max-sm:basis-full`}>MCP address</span>
          <code tabIndex={0} className="min-w-0 flex-1 overflow-x-auto font-label text-[13px] whitespace-nowrap text-kit-text [scrollbar-width:thin]">
            {mcpUrl}
          </code>
          <CopyButton text={mcpUrl} />
        </div>
        {error && (
          <Outcome ok={false} className={band}>
            {error}
          </Outcome>
        )}
      </Card>
      {asking && (
        <ConfirmDialog
          title={`Disconnect ${asking.name}?`}
          confirm="Disconnect"
          onClose={() => setAsking(undefined)}
          onConfirm={() =>
            start(async () => {
              const res = await disconnectApp(asking.id);
              setError(res.ok ? undefined : res.error);
            })
          }
        >
          It loses access to this workspace right away.
        </ConfirmDialog>
      )}
    </section>
  );
}
