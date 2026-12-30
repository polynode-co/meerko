"use client";

import { ChevronsUpDown, LayoutGrid, Sparkles } from "lucide-react";
import { captureListingClick } from "@/components/analytics/listing-link";
import { BrandLogo } from "@/components/ui/brand";
import { Menu, MenuDivider, MenuGroup, MenuItem } from "@/components/ui/menu";
import type { ConnectAgent } from "@/lib/connect-agents";

const LABEL = "Connect your agent";

/** The sidebar's "Connect your agent": one row per main AI agent, straight to its listing or its setup steps. */
export function ConnectMenu({ agents, collapsed = false }: { agents: ConnectAgent[]; collapsed?: boolean }) {
  const groups = [
    { label: "Opens Meerko in", rows: agents.filter((a) => a.listing) },
    { label: "Setup steps", rows: agents.filter((a) => !a.listing) },
  ].filter((g) => g.rows.length > 0);
  return (
    <div className="shrink-0 px-3.5 pt-1 pb-2">
      <Menu
        label={LABEL}
        tip={collapsed && LABEL}
        side={collapsed ? "right" : "bottom"}
        align="start"
        look="group flex h-9 w-full items-center gap-2.5 rounded-kit-sm border border-kit-line-strong bg-white pl-[3px] text-left text-[14px] font-medium text-kit-text transition-colors hover:border-kit-text aria-expanded:border-kit-text focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-kit-ink"
        trigger={
          <>
            <span aria-hidden className="grid size-7 shrink-0 place-items-center text-kit-accent-ink">
              <Sparkles className="size-4" />
            </span>
            {!collapsed && (
              <>
                {/* A narrow sidebar has no room for "your". */}
                <span className="@container min-w-0 flex-1">
                  <span className="block truncate @max-[136px]:text-[12.5px] @max-[136px]:tracking-[-0.2px]">
                    Connect <span className="@max-[136px]:hidden">your </span>agent
                  </span>
                </span>
                <ChevronsUpDown aria-hidden className="mr-[5px] -ml-2 size-3.5 shrink-0 text-kit-muted group-hover:text-kit-text" />
              </>
            )}
          </>
        }
      >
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
          All agents
        </MenuItem>
      </Menu>
    </div>
  );
}
