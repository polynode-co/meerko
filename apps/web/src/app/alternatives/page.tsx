import type { Metadata } from "next";
import Image from "next/image";
import { ArrowLink, Card, CardGrid, LinkCard, Section, SectionHead } from "@/components/site/marketing";
import { SitePage } from "@/components/site/page";
import { MarketingTop } from "@/components/site/page-top";
import { h3 } from "@/components/site/type";
import { LogoMark } from "@/components/ui/brand";
import { alternatives, versusPages } from "@/lib/content";

export const metadata: Metadata = {
  title: "Open-Source Alternatives to Clay, Apollo, Instantly & lemlist | Meerko",
  description: "How Meerko, the open-source AI sales agent, compares with Clay, Apollo, Instantly, Reply.io, lemlist, Smartlead, Hunter, Lusha, Oxygen, Mailshake, Woodpecker, Snov.io, GMass, ZoomInfo, Seamless.AI, RocketReach, Salesloft and Outreach.io on price and features, from each vendor's own pages.",
  alternates: { canonical: "/alternatives" },
};

// Every vendor Meerko is compared with, then the head-to-heads between two of them.
export default function AlternativesHub() {
  return (
    <SitePage>
      <MarketingTop
        crumbs={[["Home", "/"], ["Alternatives", "/alternatives"]]}
        title="Open-source alternatives"
        lead="Meerko next to the tools it replaces, using only what each vendor states on its own pages, with links."
      />
      <Section rule={false}>
        <CardGrid>
          {alternatives.map((a) => (
            <Card
              key={a.slug}
              href={`/alternatives/${a.slug}`}
              cta="Compare"
              lead={
                <span className="flex items-center gap-2.5">
                  {!a.listTitle && (
                    <>
                      <LogoMark size={26} />
                      <span className="sr-only">Meerko</span>
                      <span className="text-[13px] leading-5 text-(--text-muted)">vs</span>
                    </>
                  )}
                  <Image src={a.logo} alt="" width={22} height={22} className="size-[22px] object-contain" />
                  <span className={h3}>{a.listTitle ?? a.name}</span>
                </span>
              }
            >
              {a.summary}
            </Card>
          ))}
        </CardGrid>
      </Section>
      <Section>
        <SectionHead title="Head-to-head" />
        <CardGrid>
          {versusPages.map((v) => (
            <LinkCard key={v.slug} href={`/compare/${v.slug}`} title={v.title}>
              {v.summary}
            </LinkCard>
          ))}
        </CardGrid>
        <ArrowLink href="/guides" className="mt-6 lg:mt-12">
          Read the outbound guides
        </ArrowLink>
      </Section>
    </SitePage>
  );
}
