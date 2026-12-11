import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "antigravity mcp". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("antigravity");

export default function Page() {
  return <AssistantLanding slug="antigravity" />;
}
