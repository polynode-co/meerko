import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "meta muse". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("muse");

export default function Page() {
  return <AssistantLanding slug="muse" />;
}
