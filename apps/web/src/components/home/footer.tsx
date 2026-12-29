import Image from "next/image";
import { FREE_CREDITS } from "@/lib/pricing";
import { site } from "@/lib/site";
import { CookieSettingsButton } from "../analytics/cookie-banner";
import { ANTWORK_URL, directory } from "../lookout/kit";
import css from "./home.module.css";
import { Dot, Rule, Ticks, h3 } from "./parts";

/**
 * The home page's light footer: the same links, lookout scene and legal line as the site's footer (LkLandscapeFooter),
 * in this page's style. The scene is that footer's drawing without its night sky (public/landing/lookout-ink.webp:
 * black ink on a clear background, 1584×442), coloured from --accent.
 */
export function LightFooter() {
  return (
    <footer className="overflow-hidden bg-white">
      <div className="flex flex-col items-center gap-6 px-5 pt-10 sm:px-10">
        <Rule />
        <p className={`${css.mono} relative mt-6 inline-flex min-h-10 items-center gap-3 px-3.5 py-2 text-[12px] leading-[1.7] text-(--accent-ink)`}>
          <Ticks />
          <Dot size={10} />
          Always on the lookout for your next customer
        </p>
        <div className="relative w-full max-w-[1200px] border border-black/12 bg-white">
          <Ticks />
          {/* Each cell draws its top and left line; the box clips the outer ones. */}
          <nav aria-label="Footer" className="overflow-hidden">
            <ul className="-mt-px -ml-px grid grid-cols-2 lg:grid-cols-4">
              {directory.map(([name, caption, href]) => (
                <li key={name} className="border-t border-l border-black/[0.07]">
                  <a href={href} className="group flex h-full flex-col gap-1.5 px-4 py-5 transition hover:bg-(--accent-soft) focus-visible:bg-(--accent-soft) sm:px-7 sm:py-6">
                    <span className={`${h3} max-sm:text-[20px]`}>{name}</span>
                    <span className={`${css.mono} text-[12px] leading-[1.5] text-black/60 group-hover:text-(--accent-ink)`}>{caption}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
      {/* Anchored right, so the colony stays in view when a narrow screen cuts the savanna. */}
      <div className="flex justify-end">
        <div className={`${css.sceneGlow} relative aspect-[1584/600] w-full min-w-[820px] shrink-0`}>
          <div className="absolute inset-x-0 bottom-0 aspect-[1584/442]">
            <span aria-hidden className="absolute top-[24.9%] left-[64.9%] h-[13.1%] w-[6.9%] rounded-t-full bg-(--accent)" />
            <svg aria-hidden className="absolute size-0">
              <filter id="scene-ink" colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
                <feFlood className={css.sceneInk} />
                <feComposite in2="SourceAlpha" operator="in" />
              </filter>
            </svg>
            <Image src="/landing/lookout-ink.webp" alt="" fill sizes="max(100vw, 820px)" style={{ filter: "url(#scene-ink)" }} />
          </div>
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-[22%] bg-linear-to-t from-white to-transparent" />
          {/* The pin sits over the lookout on the rock. */}
          <a href={site.signupUrl} className="group absolute bottom-[73%] left-[87.9%] hidden -translate-x-1/2 flex-col items-center gap-1 whitespace-nowrap md:flex">
            <span className={`${css.mono} text-[12px] leading-[1.5] text-(--accent-ink)`}>Start</span>
            <span className="text-[17px] leading-[1.18] tracking-[-0.1px] underline-offset-4 group-hover:underline">Free · {FREE_CREDITS} credits</span>
            <span aria-hidden className="mt-1 h-0 w-0 border-x-[7px] border-t-[10px] border-x-transparent border-t-(--accent-line)" />
          </a>
        </div>
      </div>
      <div className={`${css.mono} px-5 pt-3 pb-7 text-[12px] leading-[1.7] text-black/65 sm:px-10`}>
        <div className="mx-auto flex max-w-[1200px] flex-col gap-x-8 gap-y-2 lg:flex-row lg:justify-between">
          <span>
            Meerko · Made by the{" "}
            <a href={ANTWORK_URL} className="underline decoration-black/30 underline-offset-4 hover:text-[#0a0a0a] hover:decoration-(--accent-line)">
              Antwork
            </a>{" "}
            team · AGPL-3.0
          </span>
          <span className="flex flex-wrap items-center gap-x-6">
            <CookieSettingsButton className="underline-offset-4 hover:text-[#0a0a0a] hover:underline" />
            <span>© {new Date().getFullYear()} Polynode Technologies S.L.</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
