import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "openai dots". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("openai-dots");

export default function Page() {
  return <AssistantLanding slug="openai-dots" />;
}
