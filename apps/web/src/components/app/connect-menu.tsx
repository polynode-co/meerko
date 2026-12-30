"use client";

import { ChevronsUpDown, LayoutGrid, Settings, Sparkles } from "lucide-react";
import { captureListingClick } from "@/components/analytics/listing-link";
import { BrandLogo } from "@/components/ui/brand";
import { Menu, MenuDivider, MenuGroup, MenuItem } from "@/components/ui/menu";
import type { ConnectAgent, ConnectedAi } from "@/lib/connect-agents";

const CONNECT = "Connect your AI";

/**
 * The sidebar's "Connect your AI": one row per main AI, straight to its listing or its setup steps. Once one is
 * connected the button names it ("Claude connected", "Claude +1"), and the menu offers the rest.
 */
export function ConnectMenu({ agents, connected, collapsed = false, onNavigate }: { agents: ConnectAgent[]; connected: ConnectedAi[]; collapsed?: boolean; onNavigate?: () => void }) {
  const [first, ...others] = connected;
  const rest = agents.filter((a) => !connected.some((c) => c.brand === a.brand));
  const groups = (
    first
      ? [{ label: "Add another", rows: rest }]
      : [
          { label: "Opens Meerko in", rows: rest.filter((a) => a.listing) },
          { label: "Setup steps", rows: rest.filter((a) => !a.listing) },
        ]
  ).filter((g) => g.rows.length > 0);
  const label = first ? `${connected.map((c) => c.name).join(", ")} connected` : CONNECT;
  return (
    <div className="shrink-0 px-3.5 pt-1 pb-2">
      <Menu
        label={label}
        tip={collapsed && label}
        title={others.length > 0 ? label : undefined}
        side={collapsed ? "right" : "bottom"}
        align="start"
        look="group flex h-9 w-full items-center gap-2.5 rounded-kit-sm border border-kit-line-strong bg-white pl-[3px] text-left text-[14px] font-medium text-kit-text transition-colors hover:border-kit-text aria-expanded:border-kit-text focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-kit-ink"
        trigger={
          <>
            <span aria-hidden className="relative grid size-7 shrink-0 place-items-center text-kit-accent-ink">
              {first?.brand ? <BrandLogo brand={first.brand} /> : <Sparkles className="size-4" />}
              {first && <span className="absolute right-0.5 bottom-0.5 size-2 rounded-full bg-kit-success ring-2 ring-white" />}
            </span>
            {!collapsed && (
              <>
                {/* A narrow sidebar has less room for it. */}
                <span className="@container min-w-0 flex-1">
                  <span className="block truncate @max-[136px]:text-[12.5px] @max-[136px]:tracking-[-0.2px]">
                    {!first ? CONNECT : others.length > 0 ? `${first.name} +${others.length}` : `${first.name} connected`}
                  </span>
                </span>
                <ChevronsUpDown aria-hidden className="mr-[5px] -ml-2 size-3.5 shrink-0 text-kit-muted group-hover:text-kit-text" />
              </>
            )}
          </>
        }
      >
        {first && (
          <>
            <MenuItem icon={<Settings aria-hidden />} href="/app/settings#agent" onClick={onNavigate}>
              {others.length > 0 ? "See your connected AIs" : `See ${first.name} in Settings`}
            </MenuItem>
            <MenuDivider />
          </>
        )}
        {groups.map(({ label, rows }) => (
          <div key={label} role="none" className="flex flex-col gap-0.5">
            <MenuGroup label={label}>
              {rows.map(({ name, brand, href, listing }) => (
                <MenuItem key={name} icon={<BrandLogo brand={brand} />} href={href} newTab onClick={listing && (() => captureListingClick(listing, "sidebar"))}>
                  {name}
                </MenuItem>
              ))}
            </MenuGroup>
            <MenuDivider />
          </div>
        ))}
        <MenuItem icon={<LayoutGrid aria-hidden className="!size-4" />} href="/integrations" newTab>
          All AIs
        </MenuItem>
      </Menu>
    </div>
  );
}
