import { AssistantLanding } from "@/components/assistant/assistant-landing";
import { assistantMetadata } from "@/lib/assistant-pages";

// "vscode mcp" and "copilot mcp". Its target queries are in lib/client-pages.ts.
export const metadata = assistantMetadata("vscode");

export default function Page() {
  return <AssistantLanding slug="vscode" />;
}
