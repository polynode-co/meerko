import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "gemini cli mcp". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("gemini-cli");

export default function Page() {
  return <AssistantLanding slug="gemini-cli" />;
}
