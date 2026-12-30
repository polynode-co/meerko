import { MessageSquare } from "lucide-react";
import { CodeBlock } from "@/components/site/code-block";
import { DocsShell, docsMetadata } from "@/components/site/docs-shell";
import { C, Callout, H2, L, ListingL, Step } from "@/components/site/prose";
import { bullets, strong } from "@/components/site/type";
import { skillCount } from "@/lib/assistant-kit";
import { CLAUDE_PLUGIN_SERVER, CLAUDE_PLUGIN_SLASH_COMMANDS } from "@/lib/claude-plugin";
import { mcp } from "@/lib/docs";
import { site } from "@/lib/site";
import { mcpUrl } from "@/lib/meerko";
import { ClaudeOwnServer } from "@/components/site/own-server";
import { isListedServer } from "@/lib/official-listings";
import { docsSources } from "@/lib/sources";

export const metadata = docsMetadata("claude", "Connect Meerko to Claude (web, desktop and mobile) | Meerko docs");

export default function Page() {
  const url = mcpUrl();
  const listed = isListedServer(url);
  return (
    <DocsShell
      slug="claude"
      h1="Connect Meerko to Claude"
      lead={
        <p>
          Add Meerko to Claude {listed ? "from the Claude Directory" : "as a custom connector"} and run your outbound from a normal Claude chat: find leads, write and send sequences from
          your own inbox, and answer replies. Works in Claude on the web and the desktop app, and the connection follows you to the mobile
          apps. No terminal, no API key.
        </p>
      }
      toc={[
        ["add", "Add Meerko"],
        ["sign-in", "Sign in"],
        ["use", "Use it in a chat"],
        ["manage", "Disconnect"],
        ["claude-code-plugin", "Claude Code plugin"],
        ["data", "Data sources and opt-out"],
      ]}
    >
      <Step n={1} id="add" title="Add Meerko">
        {listed ? (
          <p>
            <ListingL client="claude">Connect Claude to Meerko</ListingL>: Meerko&apos;s plugin page opens in Claude. Press{" "}
            <strong className={strong}>Add</strong>. There is no URL to paste. The plugin is the connection plus {skillCount} skills: find-leads,
            first-customers, write-sequence, triage-replies and pipeline.
          </p>
        ) : (
          <ClaudeOwnServer />
        )}
      </Step>

      <Step n={2} id="sign-in" title="Sign in">
        <p>
          Claude sends you to Meerko&apos;s sign-in: continue with Google, check what Claude will be able to do, and click{" "}
          <strong className={strong}>Allow</strong>. Claude keeps the sign-in and renews it on its own. The connection then shows up under{" "}
          <L href="/app/settings#agent">Settings → Your AI</L> in Meerko.
        </p>
      </Step>

      <Step n={3} id="use" title="Use it in a chat">
        <p>
          In a chat, click <strong className={strong}>+</strong> at the bottom left, open <strong className={strong}>Connectors</strong>{" "}
          and make sure Meerko is on. Then ask in plain language:
        </p>
        <CodeBlock
          title="Claude"
          lines={[
            { text: "› Find 20 heads of growth at Series A fintechs in Spain and verify their emails", tone: "accent" },
            { text: "● Meerko · Find people, then Find and verify emails", tone: "muted" },
          ]}
        />
        <Callout icon={MessageSquare}>
          <p>
            Claude asks before it runs anything that sends email or deletes data: starting a sequence, sending a test email, approving a
            reply draft. Nothing goes out until you say yes. Every tool and what it does is in the{" "}
            <L href="/docs/mcp-tools">MCP tools reference</L> ({mcp.tools.length} tools).
          </p>
        </Callout>
        <p>
          First time? Connect the inbox you send from: ask Claude to &quot;connect my Gmail to Meerko&quot; and open the link it gives you,
          or follow <L href="/docs/mailboxes">Mailboxes</L>.
        </p>
      </Step>

      <H2 id="manage">Disconnect</H2>
      <p>
        Turn Meerko off for one chat from the <strong className={strong}>+ → Connectors</strong> menu, remove it under{" "}
        {listed && (
          <>
            <L href={docsSources.claudePlugins.url}>Customize → Plugins</L> (or{" "}
          </>
        )}
        <strong className={strong}>Customize → Connectors</strong>
        {listed && " if you added it as a connector)"}, or revoke Claude&apos;s access in Meerko under{" "}
        <L href="/app/settings#agent">Settings → Your AI</L>. Using Claude Code instead? See <L href="/docs/claude-code">Claude Code</L>.
      </p>

      <H2 id="claude-code-plugin">Claude Code plugin</H2>
      <p>
        In Claude Code, Meerko also installs as a plugin: the same server plus its workflows as skills (<C>/meerko:find-leads</C> and the
        others). Type these in Claude Code, then sign in to <C>{CLAUDE_PLUGIN_SERVER}</C> from <C>/mcp</C>:
      </p>
      <CodeBlock
        title="claude"
        code={CLAUDE_PLUGIN_SLASH_COMMANDS.join("\n")}
        lines={CLAUDE_PLUGIN_SLASH_COMMANDS.map((text) => ({ text: `› ${text}`, tone: "accent" as const }))}
      />
      <p>
        Prefer one command? <C>claude mcp add --transport http --scope user meerko {url}</C> adds just the server. Both are in the{" "}
        <L href="/docs/claude-code#plugin">Claude Code setup</L>.
      </p>

      {/* The Claude Directory's policy check asks for this (polynode-co/meerko#92); the plugin README and /privacy#recipients say the same. */}
      <H2 id="data">Data sources, legal basis and opt-out</H2>
      <p>
        Meerko returns named people&apos;s work emails, so here is where they come from and how a person opts out. The same facts are in the <L href="/privacy#recipients">privacy policy</L>.
      </p>
      <ul className={bullets}>
        <li>
          <strong className={strong}>Sources.</strong> Lead search and email finding run on{" "}
          <L href={docsSources.icypeas.url}>Icypeas</L>, a B2B data provider. A data provider a workspace connects with its own API key
          (on Pro, or self-hosted) also finds emails or phone numbers for that workspace. Users can also import their own leads (a CSV,
          say). Meerko keeps no database of people of its own: it stores only the leads a user&apos;s searches and imports
          put into their workspace, until they delete them or close their account.
        </li>
        <li>
          <strong className={strong}>Legal basis.</strong> The Meerko user who holds the leads, and sends the emails, is the controller
          of that data; on Meerko Cloud, Polynode Technologies, S.L. processes it on their instructions. B2B prospecting relies on the
          sender&apos;s legitimate interest (GDPR Art. 6(1)(f)), and a person can object to it at any time (Art. 21).
        </li>
        <li>
          <strong className={strong}>If you&apos;re listed.</strong> To be removed at the source, use{" "}
          <L href={docsSources.icypeasOptOut.url}>Icypeas&apos;s opt-out form</L>. To ask a Meerko user
          about the data they hold on you, contact them, or write to <L href={`mailto:${site.contactEmail}`}>{site.contactEmail}</L> and
          we&apos;ll pass your request on.
        </li>
        <li>
          <strong className={strong}>If you got an email sent through Meerko.</strong> Every sequence email ends with an unsubscribe
          link and carries a one-click <C>List-Unsubscribe</C> header. Either one puts your address on the sending workspace&apos;s
          do-not-email list: its sequences to you stop at once, and from any of its mailboxes it can&apos;t put you in another sequence or
          send you a reply. Replying stops that workspace&apos;s sequences to you, and a short opt-out reply (&quot;unsubscribe&quot;,
          &quot;remove me&quot;, in English, Spanish, French or German) also puts you on the list.
        </li>
      </ul>
    </DocsShell>
  );
}
