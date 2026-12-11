import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "windsurf mcp". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("windsurf");

export default function Page() {
  return <AssistantLanding slug="windsurf" />;
}
