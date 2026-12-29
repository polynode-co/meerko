import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { HomeLanding } from "@/components/home/landing";
import { proPrices } from "@/lib/pricing";
import { site } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Only facts we can stand behind: no ratings or reviews until there are real ones.
const app = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Meerko",
  description: "The open-source AI sales agent: find leads, enrich them, send cold email from your own Gmail or Outlook and catch every reply, from Claude, ChatGPT or your coding agent.",
  url: site.url,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  license: "https://www.gnu.org/licenses/agpl-3.0.html",
  sameAs: [site.githubUrl],
  offers: [
    { "@type": "Offer", name: "Self-hosted", price: "0", priceCurrency: "USD" },
    { "@type": "Offer", name: "Pro", price: String(proPrices.month), priceCurrency: "USD" },
  ],
};

export default function Home() {
  return (
    <>
      <HomeLanding />
      {/* No FAQPage here: the questions moved to /pricing, and FAQ markup must match questions shown on the page. */}
      <JsonLd data={app} />
    </>
  );
}
