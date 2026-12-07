import type { Metadata } from "next";
import { Callout, citer, GuideShell, H2, Sample } from "@/components/lookout/docs/guide";
import type { Source } from "@/components/lookout/docs/guide";
import { mcp } from "@/lib/docs";
import { mcpUrl } from "@/lib/meerko";
import { site } from "@/lib/site";
import { instantlySources } from "@/lib/sources";

// Targets "instantly mcp" (polynode-co/strategy#72). Instantly's facts are from its developer docs (MCP introduction, quickstart,
// tools and authentication) and its help center articles on MCP, Claude and ChatGPT, all checked 30 Nov 2026.
export const metadata: Metadata = {
  title: "Instantly MCP: What It Does, and an Open-Source Cold Email Engine Your Agent Runs | Meerko",
  description:
    "What the Instantly MCP server does in Claude, ChatGPT and Cursor, how to connect it, what still happens in Instantly, and Meerko as an open-source option that sends from your own inbox.",
  alternates: { canonical: "/guides/instantly-mcp" },
};

const S = {
  intro: { label: "Instantly developer docs: MCP introduction", url: "https://developer.instantly.ai/mcp/introduction" },
  quickstart: { label: "Instantly developer docs: MCP quickstart", url: "https://developer.instantly.ai/mcp/quickstart" },
  tools: { label: "Instantly developer docs: MCP available tools", url: "https://developer.instantly.ai/mcp/tools" },
  auth: { label: "Instantly developer docs: MCP authentication", url: "https://developer.instantly.ai/mcp/authentication" },
  help: {
    label: "Instantly Help Center: Instantly MCP",
    url: "https://help.instantly.ai/en/articles/12980002-instantly-mcp-model-context-protocol",
  },
  claude: { label: "Instantly Help Center: Instantly connector in Claude", url: "https://help.instantly.ai/en/articles/17636629-instantly-connector-in-claude" },
  chatgpt: { label: "Instantly Help Center: Instantly plugin in ChatGPT", url: "https://help.instantly.ai/en/articles/17595989-instantly-plugin-in-chatgpt" },
  pricing: instantlySources.pricing,
} satisfies Record<string, Source>;
const sources: Source[] = Object.values(S);
const Cite = citer(sources);

const link = "text-accent hover:underline";

const rows: [label: string, instantly: string, meerko: string][] = [
  ["Server", "Hosted at mcp.instantly.ai", "Hosted at api.meerko.ai/mcp, or self-hosted"],
  ["Sign-in", "Instantly API key, or Instantly sign-in in Claude and ChatGPT", "OAuth (Google sign-in)"],
  ["Sending", "Instantly campaigns, from the email accounts in your Instantly workspace", "Multi-step sequences from your own Gmail, Outlook or IMAP mailbox"],
  ["Lead data", "Leads you add; Instantly's lead database is a separate Instantly Credits plan", "People and company search, with work emails found and verified"],
  ["Replies", "Read, reply to and forward emails; campaign analytics", "Watches your inbox, labels replies, stops the sequence, drafts answers you approve"],
  ["Source code", "Closed", "Open source (AGPL-3.0)"],
];

export default function Page() {
  return (
    <GuideShell
      slug="instantly-mcp"
      eyebrow="Guide · AI agents"
      h1="Instantly MCP: what it does, and an open-source cold email engine your agent runs"
      description={metadata.description as string}
      lead={
        <p>
          Instantly MCP is Instantly&apos;s hosted MCP server, at <code className="font-mono text-fg">mcp.instantly.ai</code>: it lets an
          AI assistant such as Claude, ChatGPT or Cursor manage your Instantly workspace, from creating and pausing campaigns to adding
          leads, reading replies and pulling analytics. You connect it with an Instantly API key, or by signing in to Instantly, and the
          campaigns still send from Instantly. If you&apos;d rather your agent ran the whole thing on open-source code, Meerko finds the
          leads, sends the sequence from your own inbox and watches for replies.
        </p>
      }
      toc={[
        ["what", "What the Instantly MCP server does"],
        ["connect", "How to connect Instantly MCP"],
        ["instantly", "What still happens in Instantly"],
        ["compare", "Instantly MCP and Meerko side by side"],
        ["meerko", "How to do it with Meerko"],
      ]}
      sources={sources}
      faq={[
        [
          "Does Instantly have an MCP server?",
          "Yes. Instantly hosts one at mcp.instantly.ai. Most MCP clients connect with an Instantly API v2 key sent in the Authorization header; in Claude you can add it as a custom connector and sign in to Instantly instead, and ChatGPT has an Instantly plugin.",
        ],
        [
          "What can the Instantly MCP server do?",
          "Instantly's developer docs say it exposes the full Instantly V2 API, one tool per endpoint: email accounts and warmup, campaigns and subsequences, leads and lead lists, reading and replying to emails, analytics, webhooks, enrichment and workspace settings.",
        ],
        [
          "Is the Instantly MCP server free?",
          "Instantly's help center says the MCP server is free with your Instantly subscription; you need an account with API access. Sending and lead credits follow your Instantly plans.",
        ],
        [
          "Does Instantly MCP send from my own inbox?",
          "Campaigns send through Instantly, from the email accounts connected to your Instantly workspace. Meerko sends sequences directly from the Gmail, Outlook or IMAP mailbox you connect to it.",
        ],
        [
          "Is there an open-source alternative to Instantly MCP?",
          "Meerko is an open-source MCP server (AGPL-3.0) for outbound: it finds leads, finds and verifies work emails, sends sequences from your own mailbox and watches for replies. Self-host it for free, or use Meerko Cloud, which starts free with 200 credits.",
        ],
        [
          "Can I use Instantly MCP and Meerko together?",
          "Yes. An assistant can have several MCP servers connected and use the tools of each in one conversation, though you'd normally send a given sequence from one of them.",
        ],
      ]}
    >
      <H2 id="what">What the Instantly MCP server does</H2>
      <p>
        Instantly&apos;s developer docs describe the server as exposing the full Instantly V2 API as MCP tools, auto-generated from the API
        spec, so each tool maps to one endpoint and is named like <code className="font-mono text-fg">list_campaigns</code> or{" "}
        <code className="font-mono text-fg">create_lead</code>.<Cite s={S.tools} /> The categories include:
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>Email accounts: warmup settings, pausing and resuming accounts, and account health checks.</li>
        <li>Campaigns and subsequences: create, activate, pause, duplicate and bulk-manage them.</li>
        <li>Leads: leads, lead lists and labels, bulk imports, and moving leads between campaigns.</li>
        <li>Emails: list, reply to, forward and verify emails, and count unread ones.</li>
        <li>Analytics: campaign performance, daily breakdowns, inbox placement and warmup metrics.</li>
        <li>Webhooks, enrichment, custom tags, the blocklist and workspace settings.</li>
      </ul>
      <p>
        Instantly&apos;s help center describes a narrower set for agent workflows, 31 tools across campaigns, leads, email, analytics and
        accounts, and suggests designing an agent&apos;s prompts around the tools each automation needs.<Cite s={S.help} /> Its example
        prompts are things like &quot;Pause all active campaigns&quot;, &quot;Add these 10 leads to my &apos;Cold Email&apos;
        campaign&quot; and &quot;How many unread emails do I have?&quot;.<Cite s={S.quickstart} />
      </p>

      <H2 id="connect">How to connect Instantly MCP</H2>
      <p>
        In Claude, Instantly&apos;s help center has you add a custom connector under Customize → Connectors with this URL, then sign in to
        your Instantly account; no API key is needed. On Claude Team or Enterprise, an admin adds the connector first.
        <Cite s={S.claude} />
      </p>
      <Sample title="Instantly MCP connector URL">https://mcp.instantly.ai</Sample>
      <p>
        In ChatGPT, Instantly has a plugin: search for Instantly under Plugins, install it and authorize your Instantly account.
        <Cite s={S.chatgpt} /> For Cursor, n8n and other MCP clients, create an API v2 key under Settings → Integrations → API Keys,
        choosing the scopes your workflows need, and point the client at{" "}
        <code className="font-mono text-fg">https://mcp.instantly.ai/mcp</code>.<Cite s={S.quickstart} />
      </p>
      <p>
        Instantly recommends sending the key in the <code className="font-mono text-fg">Authorization</code> header (or{" "}
        <code className="font-mono text-fg">x-instantly-api-key</code>), because a key put in the URL path, as in{" "}
        <code className="font-mono text-fg">/mcp/YOUR_API_KEY</code>, may be recorded in server logs.<Cite s={S.auth} /> The assistant can
        only do what the key permits, so treat it like a password and give it the narrowest scopes that work.<Cite s={S.help} />
      </p>

      <H2 id="instantly">What still happens in Instantly</H2>
      <p>
        The MCP server works your Instantly account; it doesn&apos;t replace it. You need an Instantly subscription with API access, and
        Instantly&apos;s help center says the server comes free with it.<Cite s={S.help} /> The campaigns your assistant builds run on
        Instantly, from the email accounts in your Instantly workspace, under your plan&apos;s sending limits. Instantly&apos;s 450M+ lead
        database is sold separately, through an Instantly Credits plan.<Cite s={S.pricing} /> Instantly&apos;s plans are on our{" "}
        <a href="/alternatives/instantly" className={link}>Instantly alternative</a> page, and how it compares with Smartlead is in{" "}
        <a href="/compare/instantly-vs-smartlead" className={link}>Instantly vs Smartlead</a>; Smartlead&apos;s own server is in the{" "}
        <a href="/guides/smartlead-mcp" className={link}>Smartlead MCP guide</a>.
      </p>

      <H2 id="compare">Instantly MCP and Meerko side by side</H2>
      <p>
        Both servers let an assistant run cold email from a chat; they differ in where the sending and the data live. Meerko is our
        product, so read its column with that in mind.
      </p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[640px] text-left text-[15px]">
          <thead className="bg-raised font-mono text-xs tracking-[0.08em] text-muted uppercase">
            <tr>
              <th className="px-4 py-3 font-normal" />
              <th className="px-4 py-3 font-normal">
                Instantly MCP
                <Cite s={S.intro} />
              </th>
              <th className="px-4 py-3 font-normal">Meerko</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, instantly, meerko]) => (
              <tr key={label} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-3.5 font-semibold text-fg">{label}</th>
                <td className="px-4 py-3.5">{instantly}</td>
                <td className="px-4 py-3.5">{meerko}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Instantly is built for volume: unlimited email accounts with warmup on its outreach plans,<Cite s={S.pricing} /> and inbox placement
        and warmup analytics in the same platform.<Cite s={S.tools} /> Meerko&apos;s
        case is the other end: the code is open, you can run it on your own infrastructure with every lead in your own Postgres, it sends
        from the mailbox you already use, and it keeps sending and checking for replies after you close the chat.
      </p>

      <H2 id="meerko">How to do it with Meerko</H2>
      <ol className="flex list-decimal flex-col gap-1.5 pl-6">
        <li>
          <a href={site.signupUrl} className={link}>Sign up</a> with Google. The Free plan has 200 credits and one mailbox.
        </li>
        <li>
          Add Meerko to your assistant as a custom connector with this URL. Step by step:{" "}
          <a href="/docs/claude" className={link}>Claude</a>, <a href="/docs/chatgpt" className={link}>ChatGPT</a> or{" "}
          <a href="/docs/claude-code" className={link}>Claude Code</a>.
        </li>
      </ol>
      <Sample title="Meerko MCP server URL">{mcpUrl()}</Sample>
      <ol start={3} className="flex list-decimal flex-col gap-1.5 pl-6">
        <li>
          Connect the mailbox you send from: Gmail with an app password, Outlook with Sign in with Microsoft, or any IMAP and SMTP inbox (
          <a href="/docs/mailboxes" className={link}>Mailboxes</a>).
        </li>
        <li>Ask for the list, the sequence and the replies in plain language:</li>
      </ol>
      <Sample title="Claude or ChatGPT">
        {
          "› Find 30 heads of marketing at B2B SaaS companies in the UK with 20 to 100 employees, and verify their work emails.\n› Write a 3-step sequence for them and show me a preview. Don't start it yet.\n› Go through this week's replies and draft answers for the interested ones."
        }
      </Sample>
      <p>
        Meerko gives the assistant {mcp.tools.length} tools, all listed in the{" "}
        <a href="/docs/mcp-tools" className={link}>MCP tools reference</a>; how sequences send and stop is in{" "}
        <a href="/docs/sequences" className={link}>Sequences</a>. A found email costs 5 credits, a verification 1 and a search result 1;
        sending, replies and drafts don&apos;t use credits. Each mailbox sends up to 50 emails a day by default. For the assistant-specific
        pages, see <a href="/claude" className={link}>Claude for sales</a> and <a href="/chatgpt" className={link}>ChatGPT for sales</a>.
      </p>
      <Callout>
        <p>
          Meerko marks the tools that send real email (<code className="font-mono text-fg">send_test_email</code>,{" "}
          <code className="font-mono text-fg">start_sequence</code> and <code className="font-mono text-fg">approve_emails</code>) as
          destructive, so your assistant asks before running them, and by default reply drafts wait for your approval.
        </p>
      </Callout>
    </GuideShell>
  );
}
