import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "hermes agent mcp". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("hermes");

export default function Page() {
  return <AssistantLanding slug="hermes" />;
}
