import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "claude code mcp". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("claude-code");

export default function Page() {
  return <AssistantLanding slug="claude-code" />;
}
