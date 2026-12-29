import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { SitePage } from "@/components/site/page";
import { MarketingTop } from "@/components/site/page-top";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "404: This page could not be found." };

/** Any address that isn't a page. */
export default function NotFound() {
  return (
    <SitePage>
      <div className="pb-16 lg:pb-24">
        <MarketingTop center label="404" title="This page could not be found." lead="The address may be mistyped, or the page may have moved.">
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink href="/" variant="primary" trailing={<ArrowRight aria-hidden />}>
              Go to the home page
            </ButtonLink>
            <ButtonLink href="/docs">Read the docs</ButtonLink>
          </div>
        </MarketingTop>
      </div>
    </SitePage>
  );
}
