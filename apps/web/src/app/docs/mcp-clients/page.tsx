import { CodeBlock } from "@/components/site/code-block";
import { DocsShell, docsMetadata } from "@/components/site/docs-shell";
import { C, Fields, H2, L, ListingL } from "@/components/site/prose";
import { numbers, strong } from "@/components/site/type";
import { PerplexityOwnServer } from "@/components/site/own-server";
import { mcpUrl } from "@/lib/meerko";
import { isListedServer, OWN_SERVER_STEPS } from "@/lib/official-listings";
import { PLUGIN_SKILLS_GITHUB } from "@/lib/perplexity-plugin";
import { docsSources } from "@/lib/sources";

export const metadata = docsMetadata("mcp-clients", "Connect Meerko to Perplexity, Muse, Mistral Vibe and Gemini CLI");

export default function Page() {
  const url = mcpUrl();
  const listed = isListedServer(url);
  return (
    <DocsShell
      slug="mcp-clients"
      h1="Connect any MCP client"
      lead={
        <p>
          Meerko&apos;s MCP server is a remote server that signs you in with OAuth, the way the MCP spec describes. Any client that supports
          remote servers and OAuth can connect with just the URL. Using Claude? <ListingL client="claude">Connect Claude to Meerko</ListingL>{" "}
          {listed ? (
            <>opens Meerko&apos;s plugin page in Claude: press Add, then sign in.</>
          ) : (
            <>
              has the steps for this server&apos;s address, as do <L href={OWN_SERVER_STEPS.chatgpt}>ChatGPT</L> and{" "}
              <L href="#perplexity">Perplexity</L>.
            </>
          )}{" "}
          More in <L href="/claude">Claude for sales</L>,{" "}
          <L href="/chatgpt">ChatGPT for sales</L>, <L href="/perplexity">Perplexity</L> and <L href="/mistral">Mistral Vibe</L>, and each
          client has its own page: <L href="/cursor">Cursor</L>, <L href="/vscode">VS Code</L>, <L href="/gemini">Gemini</L>,{" "}
          <L href="/grok">Grok</L>, <L href="/n8n">n8n</L>, <L href="/make">Make</L> and <L href="/integrations">more</L>.
        </p>
      }
      toc={[
        ["values", "What every client needs"],
        ["gemini", "Gemini CLI"],
        ["perplexity", "Perplexity"],
        ["muse", "Muse (Meta)"],
        ["mistral", "Mistral Vibe"],
        ["config", "Clients with a JSON config"],
      ]}
    >
      <H2 id="values">What every client needs</H2>
      <Fields
        head={["Setting", "Value"]}
        rows={[
          ["transport", "Streamable HTTP (often just called http)"],
          ["url", url],
          [
            "auth",
            <>
              OAuth, discovered from the server. Clients register themselves and open your browser to sign in. Without OAuth support, send{" "}
              <C>Authorization: Bearer mk_…</C> with an <L href="/docs/api-keys">API key</L>.
            </>,
          ],
        ]}
      />

      <H2 id="gemini">Gemini CLI</H2>
      <p>
        Add the server, then sign in from inside Gemini CLI with <C>/mcp auth meerko</C> (
        <L href={docsSources.geminiMcp.url}>Gemini CLI&apos;s MCP docs</L>):
      </p>
      <CodeBlock
        title="bash"
        code={`gemini mcp add --scope user --transport http meerko ${url}`}
        lines={[{ text: `$ gemini mcp add --scope user --transport http meerko ${url}` }]}
      />

      <H2 id="perplexity">Perplexity</H2>
      {listed ? (
        <p>
          <ListingL client="perplexity">Connect Perplexity to Meerko</ListingL>: Meerko&apos;s listing in Perplexity&apos;s connector
          directory opens. Connect it there, then continue with Google on Meerko&apos;s page, check what Perplexity will be able to do, and
          click <strong className={strong}>Allow</strong>. There is no URL to paste. More in{" "}
          <L href="/perplexity">Meerko for Perplexity</L>.
        </p>
      ) : (
        <PerplexityOwnServer />
      )}
      <p>
        Then name the connector in your request: <C>Using Meerko, find 5 CTOs at fintechs in Spain</C>.
      </p>

      <H2 id="muse">Muse (Meta)</H2>
      <p>
        Muse is available in the US and Canada (<L href={docsSources.museAvailability.url}>Meta&apos;s announcement</L>). Add Meerko as a
        custom connector by asking for it, and Muse guides you through it (
        <L href={docsSources.museConnectors.url}>Meta&apos;s help page</L>). Send Muse: <C>Add my Meerko connector: {url}</C>
      </p>
      <p>
        Then open the sign-in link Muse gives you, continue with Google and click <strong className={strong}>Allow</strong>. Meta doesn&apos;t
        review custom connectors, and asks you to grant access to them with caution.
      </p>

      <H2 id="mistral">Mistral Vibe</H2>
      <p>
        Mistral Vibe was called Le Chat. Add Meerko as a custom connector at <L href="https://chat.mistral.ai">chat.mistral.ai</L>, or see{" "}
        <L href="/mistral">Meerko for Mistral Vibe</L> for what to ask once it&apos;s connected:
      </p>
      <ol className={numbers}>
        <li>
          In the left sidebar, open <strong className={strong}>Context</strong>, then <strong className={strong}>Connectors</strong>.
        </li>
        <li>
          Click <strong className={strong}>New connector</strong> (top right) and choose <strong className={strong}>Add custom connector</strong>.
        </li>
        <li>
          Under <strong className={strong}>1. Details</strong>, set <strong className={strong}>Server</strong> to this URL and{" "}
          <strong className={strong}>Title</strong> to <C>Meerko</C>. The <strong className={strong}>Description</strong> is optional, for
          example <C>Find leads, verify emails and send sequences from your own mailbox</C>.
        </li>
      </ol>
      <CodeBlock title="Server URL" code={url} lines={[{ text: url }]} />
      <ol start={4} className={numbers}>
        <li>
          Under <strong className={strong}>2. Authentication</strong>, leave <strong className={strong}>Authentication Method</strong> on{" "}
          <strong className={strong}>Auto-detect</strong>: it finds Meerko&apos;s OAuth.
        </li>
        <li>
          Click <strong className={strong}>Add connector</strong>, then continue with Google on Meerko&apos;s page and click{" "}
          <strong className={strong}>Allow</strong>.
        </li>
        <li>
          In a new chat, ask: <C>find 5 CTOs at fintechs in Spain</C>.
        </li>
      </ol>
      <p>
        The connectors list has the tabs <strong className={strong}>My connectors</strong>, <strong className={strong}>Shared with me</strong>{" "}
        and <strong className={strong}>All</strong>. A connector that still needs sign-in shows under{" "}
        <strong className={strong}>Needs attention</strong> with a warning icon: click it to finish signing in. On first open, Vibe may show a{" "}
        <strong className={strong}>New Connectors, powered by MCP</strong> dialog, whose <strong className={strong}>View Connectors</strong>{" "}
        button leads to the same page. Adding a custom connector needs an admin; on the Free, Pro and Student plans the account owner is the
        admin (<L href={docsSources.mistralConnectors.url}>Mistral&apos;s docs</L>).
      </p>
      <p>
        Vibe also has <strong className={strong}>Skills</strong> under Context. Meerko&apos;s skills are{" "}
        <L href={PLUGIN_SKILLS_GITHUB}>SKILL.md files on GitHub</L>: per <L href={docsSources.mistralSkills.url}>Mistral&apos;s docs</L>, click{" "}
        <strong className={strong}>New Skill</strong> under <strong className={strong}>Context</strong> →{" "}
        <strong className={strong}>Skills</strong> and paste one in.
      </p>

      <H2 id="config">Clients with a JSON config</H2>
      <p>
        Most clients read an <C>mcpServers</C> object. The key for the URL varies: Cursor uses <C>url</C>, Gemini CLI uses{" "}
        <C>httpUrl</C>. Check your client&apos;s docs for the file and the key.
      </p>
      <CodeBlock
        title="mcp.json"
        lines={[{ text: "{" }, { text: '  "mcpServers": {' }, { text: `    "meerko": { "url": "${url}" }` }, { text: "  }" }, { text: "}" }]}
      />
    </DocsShell>
  );
}
