import { LightFooter } from "../home/footer";
import { Cubes } from "../home/parts";
import { siteFonts } from "./fonts";
import { SiteHeader } from "./header";
import css from "./site.module.css";

/**
 * A public page: the header, the glow behind it, the page and the footer. Every colour and font below comes from here
 * (site.module.css). `glow` is "article" for pages that are mostly text: it fades sooner.
 */
export function SitePage({ glow = "marketing", children }: { glow?: "marketing" | "article"; children: React.ReactNode }) {
  return (
    <div className={`${css.site} ${siteFonts} relative min-h-dvh`}>
      <div aria-hidden className={`${css.glow} pointer-events-none absolute inset-x-0 top-0 overflow-hidden ${glow === "article" ? "h-[340px] lg:h-[420px]" : "h-[400px] lg:h-[560px]"}`}>
        <Cubes id="cubes-site" />
      </div>
      <SiteHeader />
      <main className="relative">{children}</main>
      <LightFooter />
    </div>
  );
}
