"use client";

import posthog from "posthog-js";
import { isListedServer, LISTING_CLICKED, OFFICIAL_LISTINGS, OWN_SERVER_STEPS, type ListedClient, type ListingLocation } from "@/lib/official-listings";

/** Sends `official_listing_clicked`. For links that have their own markup (the onboarding, the checklist). */
export function captureListingClick(client: ListedClient, location: ListingLocation) {
  if (posthog.__loaded) posthog.capture(LISTING_CLICKED, { client, location });
}

/**
 * A link to Meerko's listing in an AI client's directory: opens in a new tab and counts the click. The listings only
 * connect Meerko Cloud, so when `mcpUrl` (this install's) is another address it opens the steps for that one instead.
 */
export function ListingLink({ client, mcpUrl, location, className, children }: { client: ListedClient; mcpUrl: string; location: ListingLocation; className?: string; children: React.ReactNode }) {
  const listed = isListedServer(mcpUrl);
  return (
    <a
      href={listed ? OFFICIAL_LISTINGS[client] : OWN_SERVER_STEPS[client]}
      target="_blank"
      rel="noopener"
      onClick={listed ? () => captureListingClick(client, location) : undefined}
      className={className}
    >
      {children}
    </a>
  );
}
