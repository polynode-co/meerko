import { mcpUrl } from "@/lib/meerko";
import { docsSources } from "@/lib/sources";
import { CodeBlock } from "./code-block";
import { C, Callout, L } from "./prose";
import { numbers, strong } from "./type";

// How to add a Meerko server the official listings don't connect (self-hosted) to the clients that have a listing.
// The docs show these in place of the listing when lib/official-listings.ts isListedServer is false.

const B = ({ children }: { children: React.ReactNode }) => <strong className={strong}>{children}</strong>;

function ServerUrl() {
  const url = mcpUrl();
  return <CodeBlock title="Server URL" code={url} lines={[{ text: url }]} />;
}

/** These apps call the server from their maker's cloud, so an address only this machine can reach never connects. */
function PublicAddress({ name }: { name: string }) {
  return (
    <Callout>
      <p>
        {name} connects from the internet, so the address has to be public and use <C>https://</C>: a <C>localhost</C> one won&apos;t
        work. See <L href="/docs/self-hosting#production">Running it in production</L>, or use{" "}
        <L href="/docs/claude-code">Claude Code</L> or <L href="/docs/codex-cursor">Codex or Cursor</L>, which connect from your own
        machine.
      </p>
    </Callout>
  );
}

export function ClaudeOwnServer() {
  return (
    <>
      <p>
        This Meerko server isn&apos;t Meerko Cloud, so add it to Claude as a custom connector (
        <L href={docsSources.claudeConnectors.url}>Claude&apos;s help page</L>), with this address:
      </p>
      <ServerUrl />
      <ol className={numbers}>
        <li>
          Open <L href="https://claude.ai/customize/connectors">Claude&apos;s connectors page</L>, click <B>+ Add</B>, then{" "}
          <B>Add custom connector</B>.
        </li>
        <li>
          Paste the address and click <B>Continue</B>.
        </li>
        <li>
          Under <B>Sign-in method</B>, keep <B>OAuth</B>. If this server has no Google or email sign-in, choose <B>API key</B>, paste an{" "}
          <L href="/docs/api-keys">API key</L> and send it as <B>Authorization: Bearer</B>.
        </li>
        <li>
          Click <B>Add</B>.
        </li>
      </ol>
      <p>
        On Team and Enterprise, an owner adds it first under <B>Organization settings → Connectors</B>: <B>Add</B>, then{" "}
        <B>Custom → Web</B>. Everyone else then clicks <B>Connect</B> on the connectors page. The Free plan allows one custom connector.
        Claude only reaches servers on the standard HTTPS port, 443.
      </p>
      <PublicAddress name="Claude" />
    </>
  );
}

export function ChatGptOwnServer() {
  return (
    <>
      <p>
        This Meerko server isn&apos;t Meerko Cloud, so add it to ChatGPT as a custom MCP server (
        <L href={docsSources.chatgptCustomMcp.url}>OpenAI&apos;s help page</L>), with this address:
      </p>
      <ServerUrl />
      <ol className={numbers}>
        <li>
          In ChatGPT on the web, open <B>Plugins</B>, click the plus button and choose <B>Add custom MCP server</B>.
        </li>
        <li>
          Name it <C>Meerko</C> and paste the address under <B>Connection</B>.
        </li>
        <li>
          For authentication, choose OAuth. It needs Google or email sign-in <L href="/docs/self-hosting">set up on this server</L>.
        </li>
        <li>
          Tick <B>I understand and want to continue</B> and click <B>Create as a plugin</B>.
        </li>
      </ol>
      <p>
        OpenAI offers custom MCP servers on ChatGPT Business, Enterprise and Edu. On Business, only admins and owners can add one; on
        Enterprise and Edu, admins can also let other members do it.
      </p>
      <PublicAddress name="ChatGPT" />
    </>
  );
}

export function PerplexityOwnServer() {
  return (
    <>
      <p>
        This Meerko server isn&apos;t Meerko Cloud, so add it to Perplexity as a custom connector (
        <L href={docsSources.perplexityConnectors.url}>Perplexity&apos;s help page</L>), with this address:
      </p>
      <ServerUrl />
      <ol className={numbers}>
        <li>
          Open <L href="https://www.perplexity.ai/computer/plugins">Plugins</L> in Perplexity&apos;s sidebar, choose{" "}
          <B>Add custom → Add MCP connector</B>, then <B>Remote</B>.
        </li>
        <li>
          Name it <C>Meerko</C> and paste the address under <B>MCP server URL</B>.
        </li>
        <li>
          Under <B>Advanced</B>, set <B>Authentication</B> to <B>OAuth</B> and <B>Transport</B> to <B>Streamable HTTP</B>. If this server
          has no Google or email sign-in, choose <B>API Key</B> and paste an <L href="/docs/api-keys">API key</L>.
        </li>
        <li>
          Tick the acknowledgement and click <B>Add as plugin</B> (or <B>Add</B>), then <B>Connect</B>. Sign in on Meerko&apos;s page and
          click <B>Allow</B>.
        </li>
      </ol>
      <p>In an organization, an admin has to let members add custom connectors first.</p>
      <PublicAddress name="Perplexity" />
    </>
  );
}
