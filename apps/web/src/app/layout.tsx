import type { Metadata } from "next";
import { DM_Mono, Fustat, Inter } from "next/font/google";
import { CookieBanner } from "@/components/analytics/cookie-banner";
import { SignupAttribution } from "@/components/analytics/signup-attribution";
import { FREE_CREDITS } from "@/lib/pricing";
import { site } from "@/lib/site";
import { SITE_ICONS } from "@/lib/site-icons";
import "./globals.css";

// The kit's fonts: Fustat for headings, Inter for text, DM Mono for small labels.
const fustat = Fustat({ subsets: ["latin"], variable: "--font-fustat" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const dmMono = DM_Mono({ subsets: ["latin"], variable: "--font-dm-mono", weight: ["400", "500"] });

const SHARE_ALT = `Meerko: your AI finds your next customers and emails them from your inbox. ${FREE_CREDITS} free credits.`;

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  // Says what the home page's headline says (Iker, 2026-12-30); the description keeps "AI sales agent" and "AI SDR" for search.
  title: "Meerko: your AI finds and emails your next customers",
  description:
    "Meerko is an open-source AI sales agent (AI SDR): find leads, send cold email from your own Gmail or Outlook and catch every reply, from Claude, ChatGPT or your coding agent.",
  icons: SITE_ICONS,
  // The share card, drawn in docs/design/share-image.html. Social sites don't render SVG previews, so it's a JPEG. They
  // keep their copy per address: a new drawing needs a new file name.
  openGraph: {
    type: "website",
    siteName: "Meerko",
    title: "Meerko: your AI finds and emails your next customers",
    description: "An AI SDR you run from Claude, ChatGPT or your coding agent: find leads, send from your own Gmail or Outlook, catch every reply. Open source.",
    images: [{ url: "/og/meerko-light.jpg", width: 1200, height: 630, alt: SHARE_ALT }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Meerko: your AI finds and emails your next customers",
    description: "An AI SDR you run from Claude, ChatGPT or your coding agent: find leads, send from your own Gmail or Outlook, catch every reply. Open source.",
    images: [{ url: "/og/meerko-light.jpg", alt: SHARE_ALT }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fustat.variable} ${dmMono.variable} ${inter.variable}`}>
      <body id="top">
        {children}
        <CookieBanner />
        <SignupAttribution />
      </body>
    </html>
  );
}
