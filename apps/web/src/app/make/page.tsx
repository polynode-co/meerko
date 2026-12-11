import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// Make's MCP Client app. Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("make");

export default function Page() {
  return <AssistantLanding slug="make" />;
}
