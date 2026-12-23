"use client";

import posthog from "posthog-js";
import { LISTING_CLICKED, OFFICIAL_LISTINGS, type ListedClient, type ListingLocation } from "@/lib/official-listings";

/** Sends `official_listing_clicked`. For links that have their own markup (the onboarding, the checklist). */
export function captureListingClick(client: ListedClient, location: ListingLocation) {
  if (posthog.__loaded) posthog.capture(LISTING_CLICKED, { client, location });
}

/** A link to Meerko's listing in an AI client's directory: opens in a new tab and counts the click. */
export function ListingLink({ client, location, className, children }: { client: ListedClient; location: ListingLocation; className?: string; children: React.ReactNode }) {
  return (
    <a href={OFFICIAL_LISTINGS[client]} target="_blank" rel="noopener" onClick={() => captureListingClick(client, location)} className={className}>
      {children}
    </a>
  );
}
