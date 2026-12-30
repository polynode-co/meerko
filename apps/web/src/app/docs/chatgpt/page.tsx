import { MessageSquare } from "lucide-react";
import { CodeBlock } from "@/components/site/code-block";
import { DocsShell, docsMetadata } from "@/components/site/docs-shell";
import { C, Callout, H2, L, ListingL, Step } from "@/components/site/prose";
import { ChatGptOwnServer } from "@/components/site/own-server";
import { strong } from "@/components/site/type";
import { mcpUrl } from "@/lib/meerko";
import { isListedServer } from "@/lib/official-listings";

export const metadata = docsMetadata("chatgpt", "Connect Meerko to ChatGPT | Meerko docs");

export default function Page() {
  const listed = isListedServer(mcpUrl());
  return (
    <DocsShell
      slug="chatgpt"
      h1="Connect Meerko to ChatGPT"
      lead={
        <p>
          Add Meerko to ChatGPT {listed ? "from its plugin directory" : "as a custom MCP server"} and run your outbound from a ChatGPT conversation: find leads, send sequences from
          your own inbox and answer replies. No terminal, no API key.
        </p>
      }
      toc={[
        ["add", "Add Meerko"],
        ["sign-in", "Sign in"],
        ["use", "Use it in a conversation"],
        ["manage", "Disconnect"],
      ]}
    >
      <Step n={1} id="add" title="Add Meerko">
        {listed ? (
          <>
            <p>
              <ListingL client="chatgpt">Connect ChatGPT to Meerko</ListingL>: Meerko&apos;s listing in ChatGPT&apos;s plugin directory
              opens. Connect it there. There is no URL to paste.
            </p>
            <p>
              Your plan and, on a work account, your workspace&apos;s policies decide which plugins you can add; if you can&apos;t add
              Meerko, ask your ChatGPT admin.
            </p>
          </>
        ) : (
          <ChatGptOwnServer />
        )}
      </Step>

      <Step n={2} id="sign-in" title="Sign in">
        <p>
          ChatGPT sends you to Meerko&apos;s sign-in: continue with Google, check what ChatGPT will be able to do, and click{" "}
          <strong className={strong}>Allow</strong>. The connection then shows up under{" "}
          <L href="/app/settings#agent">Connections → Your agent</L> in Meerko.
        </p>
      </Step>

      <Step n={3} id="use" title="Use it in a conversation">
        <p>
          Start a new conversation, type <C>@</C> and pick Meerko, then ask in plain language:
        </p>
        <CodeBlock
          title="ChatGPT"
          lines={[
            { text: "› @Meerko find 20 heads of growth at Series A fintechs in Spain and verify their emails", tone: "accent" },
            { text: "● Meerko · Find people, then Find and verify emails", tone: "muted" },
          ]}
        />
        <Callout icon={MessageSquare}>
          <p>
            Tools that send email or delete data are marked as such, so ChatGPT asks before it runs them: starting a sequence, sending a
            test email, approving a reply draft. Nothing goes out until you confirm. See the{" "}
            <L href="/docs/mcp-tools">MCP tools reference</L>.
          </p>
        </Callout>
        <p>
          First time? Connect the inbox you send from: ask ChatGPT to &quot;connect my Gmail to Meerko&quot; and open the link it gives you,
          or follow <L href="/docs/mailboxes">Mailboxes</L>.
        </p>
      </Step>

      <H2 id="manage">Disconnect</H2>
      <p>
        Remove Meerko in ChatGPT Plugins, or revoke ChatGPT&apos;s access in Meerko under{" "}
        <L href="/app/settings#agent">Connections → Your agent</L>.
      </p>
    </DocsShell>
  );
}
