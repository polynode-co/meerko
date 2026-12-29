import { LightFooter } from "../home/footer";
import { Glow } from "../ui/glow";
import { SiteHeader } from "./header";
import css from "./site.module.css";

/** A public page: the header, the glow behind it, the page and the footer. `glow` is "article" for pages that are mostly text: it fades sooner. */
export function SitePage({ glow = "marketing", children }: { glow?: "marketing" | "article"; children: React.ReactNode }) {
  return (
    <div className={`light ${css.site} relative isolate min-h-dvh`}>
      <Glow size="hero" className={glow === "article" ? "h-[340px]! lg:h-[420px]!" : ""} />
      <SiteHeader />
      <main className="relative">{children}</main>
      <LightFooter />
    </div>
  );
}
