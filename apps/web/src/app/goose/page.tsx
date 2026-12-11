import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "goose mcp". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("goose");

export default function Page() {
  return <AssistantLanding slug="goose" />;
}
