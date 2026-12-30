import { Sparkles } from "lucide-react";
import { CodeBlock } from "@/components/site/code-block";
import { DocsShell, docsMetadata } from "@/components/site/docs-shell";
import { C, Callout, H2, H3, L, Step } from "@/components/site/prose";
import { bullets, strong } from "@/components/site/type";
import { mcp } from "@/lib/docs";
import { CLAUDE_PLUGIN_GITHUB, CLAUDE_PLUGIN_ID, CLAUDE_PLUGIN_SERVER, CLAUDE_PLUGIN_SHELL_COMMAND, CLAUDE_PLUGIN_SLASH_COMMANDS } from "@/lib/claude-plugin";
import { mcpUrl } from "@/lib/meerko";
import { site } from "@/lib/site";
import { docsSources } from "@/lib/sources";

// Targets "mcp servers for claude code" (140/mo) and the long tail around it (DataForSEO, Oct 2026).
export const metadata = docsMetadata("claude-code", "Meerko MCP server for Claude Code: setup guide");

const sh = (title: string, cmds: string[]) => (
  <CodeBlock title={title} code={cmds.join("\n")} lines={cmds.map((t, i) => ({ text: i === 0 ? `$ ${t}` : t }))} />
);

export default function Page() {
  const url = mcpUrl();
  return (
    <DocsShell
      slug="claude-code"
      h1="Add the Meerko MCP server to Claude Code"
      lead={
        <p>
          Meerko runs as a hosted MCP server, so Claude Code gets the same tools you do: search and enrich leads, run sequences from your
          Gmail and work the replies. One command, then you sign in with your browser. No API key, nothing to install.
        </p>
      }
      toc={[
        ["add", "Add the server"],
        ["sign-in", "Sign in"],
        ["commands", "Try a command"],
        ["manage", "Check, sign out, remove"],
        ["other-ways", "Other ways to connect"],
        ["support", "Support"],
      ]}
    >
      <Callout icon={Sparkles}>
        <p>
          Fastest way: run the command below and sign in. Then copy the first prompt from the <L href="/#step-ask">homepage</L>, add your
          website and paste it into Claude Code.
        </p>
      </Callout>

      <Step n={1} id="add" title="Add the server">
        {sh("bash", [`claude mcp add --transport http --scope user meerko ${url}`])}
        <p>
          <C>--scope user</C> makes Meerko available in every project, not just this one (
          <L href={docsSources.claudeCodeMcp.url}>Claude Code&apos;s MCP docs</L>).
        </p>
        <H3 id="plugin">Or install the Claude Code plugin</H3>
        <p>
          The Meerko plugin adds the same server plus {mcp.prompts.length} skills, one per workflow below, that Claude Code can pick on its
          own when you ask for one of them. Type these in Claude Code:
        </p>
        <CodeBlock
          title="claude"
          code={CLAUDE_PLUGIN_SLASH_COMMANDS.join("\n")}
          lines={CLAUDE_PLUGIN_SLASH_COMMANDS.map((text) => ({ text: `› ${text}`, tone: "accent" as const }))}
        />
        {sh("Or from your shell", [CLAUDE_PLUGIN_SHELL_COMMAND])}
        <p>
          The plugin&apos;s server shows up in <C>/mcp</C> as <C>{CLAUDE_PLUGIN_SERVER}</C>: sign in to it the same way. If you already added
          Meerko with <C>claude mcp add</C>, Claude Code keeps that server and doesn&apos;t connect it twice (
          <L href={docsSources.claudeCodePlugins.url}>Claude Code&apos;s plugin docs</L>). The plugin&apos;s files are in{" "}
          <L href={CLAUDE_PLUGIN_GITHUB}>integrations/claude-plugin</L>. It connects to Meerko Cloud; for a{" "}
          <L href="/docs/self-hosting">self-hosted</L> server, use the <C>claude mcp add</C> command with your own URL.
        </p>
      </Step>

      <Step n={2} id="sign-in" title="Sign in">
        <p>
          In Claude Code, run <C>/mcp</C>, pick <C>meerko</C> and choose to authenticate. Your browser opens Meerko&apos;s sign-in: continue
          with Google, check what Claude Code will be able to do, and click <strong className={strong}>Allow</strong>. Claude Code stores
          the sign-in and renews it on its own.
        </p>
        <p>
          The app then shows up under <L href="/app/settings#agent">Connections → Your agent</L>, where you can disconnect it at any time.
        </p>
      </Step>

      <Step n={3} id="commands" title="Try a command">
        <p>
          Ask in plain language, or use a Meerko command. Claude Code lists MCP prompts as <C>/mcp__meerko__…</C>. Anything that emails
          someone waits for your OK.
        </p>
        <CodeBlock
          title="claude"
          lines={[
            { text: "› /mcp__meerko__find-leads heads of growth at Series A fintechs in Spain", tone: "accent" },
            { text: "● meerko · find_leads, then enrich_rows", tone: "muted" },
          ]}
        />
        <dl className="flex flex-col">
          {mcp.prompts.map((p) => (
            <div key={p.name} className="flex flex-col gap-1 border-b border-(--line) py-3">
              <dt className="font-mono text-[13px] leading-6 break-words text-(--accent-ink)">/mcp__meerko__{p.name}</dt>
              <dd className="text-[15px] leading-6 text-(--text-muted)">{p.description}</dd>
            </div>
          ))}
        </dl>
        <p>
          With the <L href="#plugin">plugin</L>, the same workflows are also skills: <C>/meerko:{mcp.prompts[0]?.name}</C> and the others
          under <C>/meerko:</C>, or just describe what you want and Claude Code picks the skill.
        </p>
      </Step>

      <H2 id="manage">Check, sign out, remove</H2>
      <ul className={bullets}>
        <li>
          <C>/mcp</C> shows whether <C>meerko</C> is connected, with its {mcp.tools.length} tools. Every tool is described in the{" "}
          <L href="/docs/mcp-tools">MCP tools reference</L>.
        </li>
        <li>
          To sign out, choose <strong className={strong}>Clear authentication</strong> for <C>meerko</C> in <C>/mcp</C>, or disconnect
          Claude Code in Connections, under Your agent.
        </li>
        <li>
          To remove it: <C>claude mcp remove meerko</C>, or <C>claude plugin uninstall {CLAUDE_PLUGIN_ID}</C> for the plugin.
        </li>
      </ul>

      <H2 id="other-ways">Other ways to connect</H2>
      <H3>With an API key</H3>
      <p>
        On a <L href="/docs/self-hosting">self-hosted</L> server without Google or email sign-in, send an{" "}
        <L href="/docs/api-keys">API key</L> instead of signing in:
      </p>
      {sh("bash", [`claude mcp add --transport http --scope user meerko ${url} \\`, '    --header "Authorization: Bearer mk_…"'])}
      <H3>As a local server</H3>
      <p>
        The MCP server also runs on your machine from a clone of the repo (Node 20+ and pnpm). It uses the sign-in or key the{" "}
        <L href="/docs/cli">CLI</L> saved, so log in once with <C>pnpm meerko login</C>, then:
      </p>
      {sh("bash", [`git clone ${site.githubUrl} ~/meerko && cd ~/meerko && pnpm install`, "claude mcp add --scope user meerko -- npx tsx ~/meerko/packages/mcp/src/index.ts"])}

      {/* The Claude plugin's supportUrl points here (scripts/claude-plugin.mts): keep the id. */}
      <H2 id="support">Support</H2>
      <p>
        For help with Meerko, the MCP server or the Claude plugin, write to <L href={`mailto:${site.contactEmail}`}>{site.contactEmail}</L>.
        To report a bug or ask for a feature, open an issue on <L href={`${site.githubUrl}/issues`}>GitHub</L>.
      </p>
    </DocsShell>
  );
}
