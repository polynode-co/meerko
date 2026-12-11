import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "gemini mcp" and "gemini connectors". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("gemini");

export default function Page() {
  return <AssistantLanding slug="gemini" />;
}
