import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "cline mcp". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("cline");

export default function Page() {
  return <AssistantLanding slug="cline" />;
}
