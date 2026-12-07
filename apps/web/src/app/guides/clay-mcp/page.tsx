import type { Metadata } from "next";
import { Callout, citer, GuideShell, H2, Sample } from "@/components/lookout/docs/guide";
import type { Source } from "@/components/lookout/docs/guide";
import { mcp } from "@/lib/docs";
import { mcpUrl } from "@/lib/meerko";
import { claySources } from "@/lib/sources";
import { site } from "@/lib/site";

// Targets "clay mcp" (320/mo) (DataForSEO, US, Nov 2026). Clay's facts are from its Clay MCP guide (14 Jun 2026) and the Clay
// University MCP docs, checked 30 Nov 2026.
export const metadata: Metadata = {
  title: "Clay MCP: What It Does, and an Open-Source Option That Also Sends | Meerko",
  description:
    "What Clay MCP does in Claude, ChatGPT and Codex, how to connect it, what it leaves to the Clay app, and an open-source MCP server that also sends.",
  alternates: { canonical: "/guides/clay-mcp" },
};

const S = {
  guide: { label: "Clay: What Is Clay MCP?", url: "https://www.clay.com/guides/clay-mcp" },
  claude: { label: "Clay University: Using Clay in Claude", url: "https://university.clay.com/docs/using-clay-in-claude" },
  chatgpt: { label: "Clay University: Clay MCP in ChatGPT", url: "https://university.clay.com/docs/clay-mcp-in-chatgpt" },
  settings: { label: "Clay University: MCP in Clay", url: "https://university.clay.com/docs/mcp-settings" },
  connect: { label: "Clay University: Connect your platform to Clay MCP", url: "https://university.clay.com/docs/connect-to-clay-mcp" },
  inbox: claySources.globalInbox,
} satisfies Record<string, Source>;
const sources: Source[] = Object.values(S);
const Cite = citer(sources);

const link = "text-accent hover:underline";

const rows: [label: string, clay: string, meerko: string][] = [
  ["Server", "Connector in Claude, ChatGPT and Codex; api.clay.com/v3/mcp for other platforms", "Hosted at api.meerko.ai/mcp, or self-hosted"],
  ["Sign-in", "OAuth with your Clay account", "OAuth (Google sign-in)"],
  ["Lead data", "150+ data providers, research agents and your team's Functions", "People and company search, with work emails found and verified"],
  ["Sending", "Drafts emails; in ChatGPT, builds sequences and sends test emails, but campaigns launch in the Clay app", "Multi-step sequences from your own Gmail, Outlook or IMAP mailbox"],
  ["Replies", "No reply tools in its MCP docs; Clay's Global Inbox is in the Clay app", "Watches your inbox, labels replies, stops the sequence, drafts answers you approve"],
  ["Source code", "Closed", "Open source (AGPL-3.0)"],
];

export default function Page() {
  return (
    <GuideShell
      slug="clay-mcp"
      eyebrow="Guide · AI agents"
      h1="Clay MCP: what it does, and an open-source option that also sends"
      description={metadata.description as string}
      lead={
        <p>
          Clay MCP connects your Clay account to an AI assistant such as Claude, ChatGPT or Codex, so it can find and verify contacts,
          research accounts, enrich them from Clay&apos;s data providers and run your team&apos;s Clay Functions from a chat. It drafts
          outreach, but launching a campaign stays in the Clay app, and its docs list no tools for replies. If you want an MCP server that
          also sends the sequence from your own mailbox and watches for answers, Meerko is an open-source option.
        </p>
      }
      toc={[
        ["what", "What Clay MCP does"],
        ["limits", "What it leaves to the Clay app"],
        ["connect", "How to connect Clay MCP"],
        ["credits", "Credits and limits"],
        ["compare", "Clay MCP and Meerko side by side"],
        ["meerko", "How to do it with Meerko"],
      ]}
      sources={sources}
      faq={[
        [
          "Does Clay have an MCP server?",
          "Yes. Clay MCP brings Clay's 150+ data providers, AI research agents and your team's workflows into ChatGPT, Claude and Codex. Platforms that integrate it themselves connect to https://api.clay.com/v3/mcp with OAuth 2.0.",
        ],
        [
          "Can Clay MCP send emails?",
          "It drafts emails in the chat. Clay's docs say Claude doesn't have access to Clay's Sequencer by default; in ChatGPT, the Clay app can build and edit sequences and send a test email, but launching, pausing and resuming campaigns stay in the Clay app.",
        ],
        [
          "Is Clay MCP free?",
          "Clay says its MCP is available on every Clay plan, including Free and Trial, and new accounts get 500 free credits the first time they connect. After that, actions use your workspace's credits at the same rate as in Clay, with no MCP surcharge.",
        ],
        [
          "Is there an open-source alternative to Clay MCP?",
          "Meerko is an open-source MCP server (AGPL-3.0) for outbound: it finds leads, finds and verifies work emails, sends sequences from your own mailbox and watches for replies. Self-host it for free, or use Meerko Cloud, which starts free with 200 credits.",
        ],
        [
          "Can I use Clay MCP and Meerko together?",
          "Yes. An assistant can have several MCP servers connected and use the tools of each in one conversation, for example researching an account with Clay and sending the sequence with Meerko.",
        ],
      ]}
    >
      <H2 id="what">What Clay MCP does</H2>
      <p>
        Clay describes its MCP as a connector that puts its 150+ data providers, AI research agents and your team&apos;s prebuilt
        workflows inside ChatGPT, Claude and Codex.<Cite s={S.guide} /> From a conversation it can:
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          Find people and companies, and enrich contacts with an email address and a work history summary. In Claude, results come in
          groups of 20, up to 100 in total.<Cite s={S.claude} />
        </li>
        <li>Research an account: hiring trends, tech stack, funding and leadership changes.<Cite s={S.guide} /></li>
        <li>Draft personalized emails from that research, and prepare a one-screen brief before a meeting.<Cite s={S.guide} /></li>
        <li>
          Run Clay Functions by name. An admin builds a workflow in Clay, turns it on for MCP and gives it a name, such as &quot;Account
          brief&quot; or &quot;Find and verify contact&quot;.<Cite s={S.guide} />
        </li>
      </ul>
      <p>
        In ChatGPT, the Clay app reaches further into the workspace: audiences, routines, signals and workflows (in beta), and Clay tables
        as read-only.<Cite s={S.chatgpt} /> Clay also has a separate &quot;Clay for Reps&quot; app for sellers whose admin gives them
        MCP-only access with a monthly credit budget.<Cite s={S.settings} />
      </p>

      <H2 id="limits">What it leaves to the Clay app</H2>
      <p>
        Clay MCP is built for the research and the first draft. For sending, Clay&apos;s docs say:
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          In Claude, Clay doesn&apos;t have access to your Sequencer by default. An admin can make a Function that adds someone to Sequencer
          available for MCP; otherwise Clay suggests asking Claude to send through Gmail or another connected email provider.
          <Cite s={S.claude} />
        </li>
        <li>
          In ChatGPT, it can build and edit sequences, check them for spam triggers, send a test email and read analytics, but launching,
          pausing and resuming a campaign stay in the Clay app.<Cite s={S.chatgpt} />
        </li>
        <li>
          Its MCP docs list no tools for reading or answering replies. Clay handles replies in its Global Inbox, inside the Clay app.
          <Cite s={S.inbox} />
        </li>
      </ul>
      <p>
        Clay also points bigger jobs elsewhere: it suggests the connector for 1 to 20 contacts, exploratory research and individual emails,
        and the Clay platform for 20 or more contacts, complex automated workflows and deep CRM syncs.<Cite s={S.guide} />
      </p>

      <H2 id="connect">How to connect Clay MCP</H2>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          <strong className="text-fg">Claude:</strong> add the Clay connector from Claude&apos;s Connectors page and sign in; a Clay
          account is created if you don&apos;t have one. On Claude Enterprise, an admin adds the connector first. Clay says it also works in
          Claude Code, where results come back as text.<Cite s={S.claude} />
        </li>
        <li>
          <strong className="text-fg">ChatGPT:</strong> find Clay in the app directory and connect the app named Clay (not Clay for Reps),
          sign in, choose your workspace and authorize. On ChatGPT Business, Enterprise or Edu, an admin may need to enable it first.
          <Cite s={S.chatgpt} /> Then start a prompt with <code className="font-mono text-fg">@Clay</code> in the browser or{" "}
          <code className="font-mono text-fg">/Clay</code> in the desktop app.<Cite s={S.guide} />
        </li>
        <li>
          <strong className="text-fg">Other platforms:</strong> Clay documents the server for developers of assistants and agent hosts,
          with OAuth 2.0 (PKCE) and dynamic client registration.<Cite s={S.connect} />
        </li>
      </ul>
      <Sample title="Clay MCP server URL">https://api.clay.com/v3/mcp</Sample>
      <p>
        A workspace admin decides which AI apps may connect under &quot;Allowed MCP clients&quot; on Clay&apos;s Agent users page, and
        whoever signs in needs Editor or Admin access to the workspace.<Cite s={S.chatgpt} />
      </p>

      <H2 id="credits">Credits and limits</H2>
      <p>
        Clay says its MCP is available on every Clay plan, including Free and Trial.<Cite s={S.chatgpt} /> New accounts get 500 free
        credits the first time they connect, and after that, work done through MCP uses the workspace&apos;s credits at the same rate as
        the same work inside Clay, with no MCP surcharge.<Cite s={S.claude} />
        <Cite s={S.connect} />
      </p>
      <p>
        On paid plans, admins can set a default credit limit per user, with overrides on the Agent users page. Limits reset on the 1st of
        each month at midnight UTC, and actions are blocked once a user reaches theirs.<Cite s={S.settings} /> Search results also have
        caps per request and per period that depend on the plan.<Cite s={S.chatgpt} /> Clay&apos;s plans are on our{" "}
        <a href="/alternatives/clay" className={link}>Clay alternative</a> page, and how they compare with Apollo&apos;s on{" "}
        <a href="/compare/clay-vs-apollo" className={link}>Clay vs Apollo</a>.
      </p>

      <H2 id="compare">Clay MCP and Meerko side by side</H2>
      <p>
        Both servers can find leads and draft outreach from a chat; they differ in what happens after the draft. Meerko is our product, so
        read its column with that in mind.
      </p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[640px] text-left text-[15px]">
          <thead className="bg-raised font-mono text-xs tracking-[0.08em] text-muted uppercase">
            <tr>
              <th className="px-4 py-3 font-normal" />
              <th className="px-4 py-3 font-normal">
                Clay MCP
                <Cite s={S.guide} />
                <Cite s={S.chatgpt} />
              </th>
              <th className="px-4 py-3 font-normal">Meerko</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, clay, meerko]) => (
              <tr key={label} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-3.5 font-semibold text-fg">{label}</th>
                <td className="px-4 py-3.5">{clay}</td>
                <td className="px-4 py-3.5">{meerko}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Clay is the deeper data platform, with far more providers and research agents behind one sign-in. Meerko&apos;s case is the other
        end: the code is open, you can run it on your own infrastructure with every lead in your own Postgres, and it sends the sequence
        and checks for replies after you close the chat. Data providers with their own MCP servers are covered in the{" "}
        <a href="/guides/apollo-mcp" className={link}>Apollo MCP</a> and{" "}
        <a href="/guides/zoominfo-mcp" className={link}>ZoomInfo MCP</a> guides.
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
          "› Find 30 RevOps leaders at B2B SaaS companies in the US with 100 to 500 employees, and verify their work emails.\n› Write a 3-step sequence for them and show me a preview. Don't start it yet.\n› Go through this week's replies and draft answers for the interested ones."
        }
      </Sample>
      <p>
        Meerko gives the assistant {mcp.tools.length} tools, all listed in the{" "}
        <a href="/docs/mcp-tools" className={link}>MCP tools reference</a>. A found email costs 5 credits, a verification 1 and a search
        result 1; sending, replies and drafts don&apos;t use credits. Each mailbox sends up to 50 emails a day by default. For the
        assistant-specific pages, see <a href="/claude" className={link}>Claude for sales</a> and{" "}
        <a href="/chatgpt" className={link}>ChatGPT for sales</a>, and for the other servers worth knowing, the{" "}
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
