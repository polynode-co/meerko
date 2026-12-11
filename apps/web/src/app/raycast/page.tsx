import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "raycast mcp". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("raycast");

export default function Page() {
  return <AssistantLanding slug="raycast" />;
}
