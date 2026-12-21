import type { Metadata } from "next";
import { Callout, citer, GuideShell, H2, Sample } from "@/components/lookout/docs/guide";
import type { Source } from "@/components/lookout/docs/guide";
import { mcp } from "@/lib/docs";
import { mcpUrl } from "@/lib/meerko";
import { site } from "@/lib/site";

// Targets "zoominfo mcp" (polynode-co/strategy#87). ZoomInfo's facts are from its MCP docs ("Connect to ZoomInfo MCP" and
// "Available MCP Tools", both updated 21 Jul 2026; docs.zoominfo.com redirects to docs.gtm.ai), checked 7 Dec 2026.
export const metadata: Metadata = {
  title: "ZoomInfo MCP: What It Does, and an Open-Source Option That Finds Leads and Sends | Meerko",
  description:
    "What the ZoomInfo MCP server does in Claude and ChatGPT, who can use it, what uses credits, what it doesn't do, and Meerko as an open-source MCP server that finds leads and sends.",
  alternates: { canonical: "/guides/zoominfo-mcp" },
};

const S = {
  connect: { label: "ZoomInfo docs: Connect to ZoomInfo MCP", url: "https://docs.gtm.ai/docs/connect-to-zoominfo-mcp" },
  tools: { label: "ZoomInfo docs: Available MCP Tools", url: "https://docs.gtm.ai/docs/available-mcp-tools" },
} satisfies Record<string, Source>;
const sources: Source[] = Object.values(S);
const Cite = citer(sources);

const link = "text-accent hover:underline";

const rows: [label: string, zoominfo: string, meerko: string][] = [
  ["Server", "Hosted at mcp.zoominfo.com/mcp", "Hosted at api.meerko.ai/mcp, or self-hosted"],
  ["Who can use it", "ZoomInfo customers (a ZoomInfo license is required)", "Anyone: free plan on Meerko Cloud, or self-host"],
  ["Sign-in", "OAuth with your ZoomInfo account or your organization's SSO", "OAuth (Google sign-in)"],
  ["Lead data", "ZoomInfo's company and contact data, intent signals, scoops and news", "People and company search, with work emails found and verified"],
  ["Sending", "No sending tools in its tool list", "Multi-step sequences from your own Gmail, Outlook or IMAP mailbox"],
  ["Replies", "No reply tools in its tool list", "Watches your inbox, labels replies, stops the sequence, drafts answers you approve"],
  ["Source code", "Closed", "Open source (AGPL-3.0)"],
];

export default function Page() {
  return (
    <GuideShell
      slug="zoominfo-mcp"
      eyebrow="Guide · AI agents"
      h1="ZoomInfo MCP: what it does, and an open-source option that finds leads and sends"
      description={metadata.description as string}
      lead={
        <p>
          The ZoomInfo MCP server lets a ZoomInfo customer search and enrich ZoomInfo&apos;s company and contact data, read intent
          signals and generate account research from inside Claude, ChatGPT or another AI assistant. It needs a ZoomInfo license, and its
          tools stop at the data: none of them send email, run a follow-up or watch for replies. If you want an MCP server that finds leads
          and verified emails and then sends the sequence from your own inbox, Meerko is an open-source option.
        </p>
      }
      toc={[
        ["what", "What the ZoomInfo MCP server does"],
        ["limits", "What it doesn't do"],
        ["connect", "How to connect ZoomInfo MCP"],
        ["credits", "Who can use it, and what uses credits"],
        ["compare", "ZoomInfo MCP and Meerko side by side"],
        ["meerko", "How to do it with Meerko"],
      ]}
      sources={sources}
      faq={[
        [
          "Does ZoomInfo have an MCP server?",
          "Yes. ZoomInfo hosts one at https://mcp.zoominfo.com/mcp over Streamable HTTP with OAuth sign-in, and lists it as a native connector in Claude, ChatGPT and Perplexity, and as a plugin in Claude Code and OpenAI Codex.",
        ],
        [
          "Can the ZoomInfo MCP server send emails?",
          "No. ZoomInfo's list of MCP tools covers searching and enriching companies and contacts, intent, scoops, news, audiences and account or contact research. It lists no tools for sending email, running sequences or reading replies.",
        ],
        [
          "Do I need a ZoomInfo account to use ZoomInfo MCP?",
          "Yes. ZoomInfo's docs say a ZoomInfo license (GTM.ai self-serve or Enterprise) is required, and that your plan's API limits, credits and features apply to MCP usage.",
        ],
        [
          "Is there an open-source alternative to the ZoomInfo MCP server?",
          "Meerko is an open-source MCP server (AGPL-3.0) for outbound: it finds leads, finds and verifies work emails, sends sequences from your own mailbox and watches for replies. Self-host it for free, or use Meerko Cloud, which starts free with 200 credits.",
        ],
        [
          "Can I use ZoomInfo MCP and Meerko together?",
          "Yes. An assistant can have several MCP servers connected and use the tools of each in one conversation, for example researching an account with ZoomInfo and sending the sequence with Meerko.",
        ],
      ]}
    >
      <H2 id="what">What the ZoomInfo MCP server does</H2>
      <p>
        ZoomInfo describes its MCP server as a way to find companies and contacts, enrich records, discover buyer intent signals, build
        audiences and generate account and contact research without leaving the conversation.<Cite s={S.connect} /> Its tools come in two
        kinds:<Cite s={S.tools} />
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          <strong className="text-fg">Data tools:</strong> search and enrich companies and contacts (up to 25 records per enrich call),
          find similar companies and contacts, find recommended contacts at an account, search and enrich intent signals and
          &quot;scoops&quot; (business events), enrich company news, and browse your GTM Studio audiences.
        </li>
        <li>
          <strong className="text-fg">Context agents:</strong> account research and contact research, which ZoomInfo says combine its data
          with your CRM and conversation data into a briefing in one tool call, and a tool that updates your GTM context.
        </li>
      </ul>
      <p>
        ZoomInfo prohibits using data accessed through MCP for AI model training, and asks you to turn training off in your AI client
        before connecting.<Cite s={S.connect} />
      </p>

      <H2 id="limits">What it doesn&apos;t do</H2>
      <p>
        ZoomInfo&apos;s MCP is a data and research layer. Its published tool list has no tools to send an email, enroll contacts in a
        sequence, send a follow-up or read and answer replies.<Cite s={S.tools} /> From the chat you get the list and the research; the
        sending happens in whatever email tool or sequencer you use alongside it.
      </p>

      <H2 id="connect">How to connect ZoomInfo MCP</H2>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          <strong className="text-fg">Claude:</strong> in Claude.ai, Claude Desktop or Claude Cowork, open Settings, then Connectors,
          search for ZoomInfo and connect. In Claude Code, install the <code className="font-mono text-fg">zoominfo</code> plugin from
          Anthropic&apos;s marketplace or add the server, then run <code className="font-mono text-fg">/mcp</code> to sign in.
          <Cite s={S.connect} />
        </li>
        <li>
          <strong className="text-fg">ChatGPT:</strong> open the Apps panel, search for ZoomInfo, connect and sign in with your ZoomInfo
          credentials.<Cite s={S.connect} />
        </li>
        <li>
          <strong className="text-fg">Other clients:</strong> Codex, Cursor, VS Code, Antigravity, Perplexity and any MCP client that
          supports Streamable HTTP and OAuth 2.0 can add the server URL; the first use opens a ZoomInfo or SSO sign-in in the browser.
          <Cite s={S.connect} />
        </li>
      </ul>
      <Sample title="ZoomInfo MCP server URL">https://mcp.zoominfo.com/mcp</Sample>

      <H2 id="credits">Who can use it, and what uses credits</H2>
      <p>
        ZoomInfo&apos;s docs say a ZoomInfo license (GTM.ai self-serve or Enterprise) is required, that your plan&apos;s API limits, credits
        and feature availability apply to MCP usage, and that an agent can only do what your ZoomInfo account allows.
        <Cite s={S.connect} />
      </p>
      <p>
        Searches, lookups, similar and recommended contacts, and browsing audiences are free. Enriching companies, contacts, intent, scoops
        and news uses bulk data credits, and the account research, contact research and GTM context tools use AI action credits.
        <Cite s={S.tools} />
      </p>

      <H2 id="compare">ZoomInfo MCP and Meerko side by side</H2>
      <p>
        Both servers can find leads from a chat; they differ in who can use them and in what happens after the list. Meerko is our product,
        so read its column with that in mind.
      </p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[640px] text-left text-[15px]">
          <thead className="bg-raised font-mono text-xs tracking-[0.08em] text-muted uppercase">
            <tr>
              <th className="px-4 py-3 font-normal" />
              <th className="px-4 py-3 font-normal">
                ZoomInfo MCP
                <Cite s={S.connect} />
                <Cite s={S.tools} />
              </th>
              <th className="px-4 py-3 font-normal">Meerko</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, zoominfo, meerko]) => (
              <tr key={label} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-3.5 font-semibold text-fg">{label}</th>
                <td className="px-4 py-3.5">{zoominfo}</td>
                <td className="px-4 py-3.5">{meerko}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        ZoomInfo is the deeper data platform, with intent signals, business events and research agents behind one sign-in. Meerko&apos;s
        case is the other end: no data contract to start, the code is open, you can run it on your own infrastructure with every lead in
        your own Postgres, and it sends the sequence and checks for replies after you close the chat. ZoomInfo&apos;s packages and
        data next to Meerko&apos;s plans are on our <a href="/alternatives/zoominfo" className={link}>ZoomInfo alternative</a> page. If
        you&apos;re weighing data
        providers with an MCP server, the <a href="/guides/apollo-mcp" className={link}>Apollo MCP guide</a> and our{" "}
        <a href="/alternatives/apollo" className={link}>Apollo alternative</a> page cover the other big one.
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
          "› Find 30 VPs of marketing at B2B software companies in the UK with 50 to 500 employees, and verify their work emails.\n› Write a 3-step sequence for them and show me a preview. Don't start it yet.\n› Go through this week's replies and draft answers for the interested ones."
        }
      </Sample>
      <p>
        Meerko gives the assistant {mcp.tools.length} tools, all listed in the{" "}
        <a href="/docs/mcp-tools" className={link}>MCP tools reference</a>. A found email costs 5 credits, a verification 1 and a search
        result 1; sending, replies and drafts don&apos;t use credits. Each mailbox sends up to 50 emails a day by default. For the
        assistant-specific pages, see <a href="/claude" className={link}>Claude for sales</a> and{" "}
        <a href="/chatgpt" className={link}>ChatGPT for sales</a>; for the whole workflow, the{" "}
        <a href="/guides/ai-lead-generation" className={link}>AI lead generation guide</a>; and for the other servers worth knowing, the{" "}
        <a href="/guides/best-mcp-servers-for-sales" className={link}>best MCP servers for sales</a>.
      </p>
      <Callout>
        <p>
          Meerko marks the tools that send real email (<code className="font-mono text-fg">send_test_email</code>,{" "}
          <code className="font-mono text-fg">start_sequence</code> and <code className="font-mono text-fg">approve_emails</code>) as
          destructive, so your assistant asks before running them, and reply drafts wait for your approval.
        </p>
      </Callout>
    </GuideShell>
  );
}
