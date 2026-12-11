import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "claude duet". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("claude-duet");

export default function Page() {
  return <AssistantLanding slug="claude-duet" />;
}
