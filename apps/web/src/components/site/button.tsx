import type { ReactNode } from "react";
import { mcpUrl } from "@/lib/meerko";
import type { ListedClient, ListingLocation } from "@/lib/official-listings";
import { ListingLink } from "../analytics/listing-link";
import { buttonClass, type ButtonVariant } from "../ui/button";

/** The kit's button as the link to Meerko's listing in an AI client's directory. Every other button is ui/button.tsx. */
export function ListingButton({
  client,
  location,
  variant = "accent",
  icon,
  trailing,
  children,
}: {
  client: ListedClient;
  location: ListingLocation;
  variant?: ButtonVariant;
  icon?: ReactNode;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  return (
    <ListingLink client={client} mcpUrl={mcpUrl()} location={location} className={buttonClass(variant)}>
      {icon}
      {children}
      {trailing}
    </ListingLink>
  );
}
