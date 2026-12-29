import { ArrowRight } from "lucide-react";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/meerko";
import type { ListingLocation } from "@/lib/official-listings";
import { site } from "@/lib/site";
import { ListingLink } from "../analytics/listing-link";
import { HeaderBar } from "../home/header-bar";
import { Ticks } from "../home/parts";
import { LogoMark } from "../ui/brand";
import { navLinks } from "./links";
import css from "./site.module.css";

/** The header of every public page, fixed over the glow. `listing` names the page in the "Connect Claude" click event. */
export async function SiteHeader({ listing = "header" }: { listing?: ListingLocation }) {
  // A saved session means signed in; /app re-checks it.
  const signedIn = !!(await cookies()).get(SESSION_COOKIE)?.value;
  return (
    <HeaderBar>
      <div className={`${css.display} relative flex h-full items-center justify-between px-5 text-[#0a0a0a] sm:px-8`}>
        <a href="/" aria-label="Meerko home" className="flex items-center gap-2 lg:pl-6 xl:w-[351px]">
          <LogoMark size={32} />
          <span className="text-[26px] leading-none tracking-[-1px]">meerko</span>
        </a>
        <nav aria-label="Main" className="hidden items-center gap-6 lg:flex">
          {navLinks.map(([name, href]) => (
            <a key={name} href={href} className="text-[15px] tracking-[-0.1px] text-[#0a0a0a]/80 transition hover:text-[#0a0a0a]">
              {name}
            </a>
          ))}
        </nav>
        <div className="flex items-center justify-end gap-3 text-[14px] tracking-[-0.1px] xl:w-[351px]">
          {!signedIn && (
            <a href={site.signupUrl} className="hidden px-1.5 whitespace-nowrap hover:underline sm:inline">
              Log in
            </a>
          )}
          <ListingLink client="claude" location={listing} className="mr-2 hidden px-1.5 whitespace-nowrap hover:underline sm:inline lg:hidden xl:inline">
            Connect Claude
          </ListingLink>
          <a href={signedIn ? "/app" : site.signupUrl} className="group relative flex h-11 items-center gap-3 bg-[#f5f4f3] pr-4 pl-[5px] text-[16px] whitespace-nowrap transition hover:bg-[#ebeae8] lg:h-[50px] lg:text-[17px]">
            <Ticks />
            <span className="relative grid size-[34px] place-items-center bg-(--accent) lg:size-10">
              <Ticks />
              <ArrowRight aria-hidden className="size-[18px] transition group-hover:translate-x-0.5" strokeWidth={1.75} />
            </span>
            {signedIn ? "Open app" : "Start free"}
          </a>
        </div>
      </div>
    </HeaderBar>
  );
}
