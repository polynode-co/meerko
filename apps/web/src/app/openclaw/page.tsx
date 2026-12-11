import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "openclaw mcp". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("openclaw");

export default function Page() {
  return <AssistantLanding slug="openclaw" />;
}
