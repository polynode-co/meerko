import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { HomeLanding } from "@/components/home/landing";
import { FREE_CREDITS, proPrices } from "@/lib/pricing";
import { site } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Pro's price for one paid month or year (UN/CEFACT unit codes). */
const proOffer = (name: string, price: number, unitCode: "MON" | "ANN") => ({
  "@type": "Offer",
  name,
  price: String(price),
  priceCurrency: "USD",
  priceSpecification: { "@type": "UnitPriceSpecification", price: String(price), priceCurrency: "USD", unitCode, billingIncrement: 1 },
});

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
    { "@type": "Offer", name: "Free start", description: `${FREE_CREDITS} credits, once, and 1 mailbox on Meerko Cloud. No card needed.`, price: "0", priceCurrency: "USD" },
    proOffer("Pro, paid monthly", proPrices.month, "MON"),
    proOffer("Pro, paid yearly", proPrices.year, "ANN"),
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
