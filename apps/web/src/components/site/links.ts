import { site } from "@/lib/site";

/** "Made by the Antwork team" (Polynode's other product), tagged so Antwork's analytics see where the visit came from. */
export const ANTWORK_URL = "https://antwork.io/?utm_source=meerko&utm_medium=referral&utm_campaign=footer";

/** The footer's links. */
export const directory: [name: string, caption: string, href: string][] = [
  ["Claude", "Claude for sales", "/claude"],
  ["ChatGPT", "ChatGPT for sales", "/chatgpt"],
  ["Perplexity", "The Meerko connector", "/perplexity"],
  ["Mistral", "Vibe · Le Chat", "/mistral"],
  ["Docs", "Quick start · MCP tools", site.docsUrl],
  ["Guides", "Cold email · deliverability", "/guides"],
  ["Integrations", "Gmail · Outlook · Slack", "/integrations"],
  ["Pricing", "Free · or $49 a month", site.pricingUrl],
  ["GitHub", "Open source · AGPL-3.0", site.githubUrl],
  ["Alternatives", "Clay · Apollo · Instantly", "/alternatives"],
  ["Privacy", "How we handle your data", "/privacy"],
  ["Terms", "The small print", "/terms"],
];

/** The header's links. */
export const navLinks: [name: string, href: string][] = [
  ["Product", "/#product"],
  ["Docs", site.docsUrl],
  ["Guides", "/guides"],
  ["Pricing", site.pricingUrl],
  ["GitHub", site.githubUrl],
];
