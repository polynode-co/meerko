import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "n8n mcp". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("n8n");

export default function Page() {
  return <AssistantLanding slug="n8n" />;
}
