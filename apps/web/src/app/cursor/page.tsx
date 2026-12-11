import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "cursor mcp". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("cursor");

export default function Page() {
  return <AssistantLanding slug="cursor" />;
}
