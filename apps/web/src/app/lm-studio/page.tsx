import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "lm studio mcp". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("lm-studio");

export default function Page() {
  return <AssistantLanding slug="lm-studio" />;
}
