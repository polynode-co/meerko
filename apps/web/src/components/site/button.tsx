import { ArrowRight } from "lucide-react";
import type { ListedClient, ListingLocation } from "@/lib/official-listings";
import { ListingLink } from "../analytics/listing-link";

const looks = {
  primary: "bg-[#141414] text-white hover:bg-black",
  secondary: "border border-(--line-strong) bg-white text-(--ink) hover:bg-(--surface)",
  accent: "bg-(--accent) text-(--ink) hover:brightness-95",
};

/** A link that looks like a button. `listing` makes it the link to Meerko's listing in that AI client's directory. */
export function ButtonLink({
  href,
  listing,
  look = "primary",
  arrow = true,
  icon,
  className = "",
  children,
}: {
  href?: string;
  listing?: { client: ListedClient; location: ListingLocation };
  look?: keyof typeof looks;
  arrow?: boolean;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const cls = `inline-flex min-h-10 items-center justify-center gap-2.5 rounded-[10px] px-4 py-2 text-[14px] leading-5 font-medium transition ${looks[look]} ${className}`;
  const inside = (
    <>
      {icon}
      {children}
      {arrow && <ArrowRight aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />}
    </>
  );
  if (listing)
    return (
      <ListingLink {...listing} className={cls}>
        {inside}
      </ListingLink>
    );
  return (
    <a href={href} className={cls}>
      {inside}
    </a>
  );
}
