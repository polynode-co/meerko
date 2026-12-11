import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "grok connectors" and "grok mcp". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("grok");

export default function Page() {
  return <AssistantLanding slug="grok" />;
}
