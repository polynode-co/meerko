import type { Metadata } from "next";
import { Callout, citer, GuideShell, H2, Sample } from "@/components/lookout/docs/guide";
import type { Source } from "@/components/lookout/docs/guide";
import { mcp } from "@/lib/docs";
import { mcpUrl } from "@/lib/meerko";
import { site } from "@/lib/site";
import { smartleadSources } from "@/lib/sources";

// Targets "smartlead mcp" (polynode-co/strategy#89). Smartlead's facts are from its API docs (MCP overview, setup and tools) and its
// help center article on the MCP server, all checked 7 Dec 2026; the plan facts are from its pricing page, as on /alternatives/smartlead.
export const metadata: Metadata = {
  title: "Smartlead MCP: What It Does, and an Open-Source Cold Email Engine Your Agent Runs | Meerko",
  description:
    "What the Smartlead MCP server does in Claude, ChatGPT, Cursor and Codex, how to connect it, what still happens in Smartlead, and Meerko as an open-source option that sends from your own inbox.",
  alternates: { canonical: "/guides/smartlead-mcp" },
};

const S = {
  overview: { label: "Smartlead API docs: MCP overview", url: "https://api.smartlead.ai/mcp/overview" },
  setup: { label: "Smartlead API docs: MCP setup", url: "https://api.smartlead.ai/mcp/setup" },
  tools: { label: "Smartlead API docs: MCP tools", url: "https://api.smartlead.ai/mcp/tools" },
  help: { label: "Smartlead Help Center: Smartlead MCP server", url: "https://helpcenter.smartlead.ai/en/articles/300-smartlead-mcp-server" },
  pricing: smartleadSources.pricing,
} satisfies Record<string, Source>;
const sources: Source[] = Object.values(S);
const Cite = citer(sources);

const link = "text-accent hover:underline";

const rows: [label: string, smartlead: string, meerko: string][] = [
  ["Server", "Hosted at mcp.smartlead.ai/mcp", "Hosted at api.meerko.ai/mcp, or self-hosted"],
  ["Sign-in", "OAuth in Claude and ChatGPT; a Smartlead API key elsewhere", "OAuth (Google sign-in)"],
  ["Sending", "Smartlead campaigns, from the email accounts connected to Smartlead", "Multi-step sequences from your own Gmail, Outlook or IMAP mailbox"],
  ["Lead data", "Leads you add; Smart Prospect search uses Smartlead credits", "People and company search, with work emails found and verified"],
  ["Replies", "Master Inbox: read replies and answer in the thread", "Watches your inbox, labels replies, stops the sequence, drafts answers you approve"],
  ["Source code", "Closed", "Open source (AGPL-3.0)"],
];

export default function Page() {
  return (
    <GuideShell
      slug="smartlead-mcp"
      eyebrow="Guide · AI agents"
      h1="Smartlead MCP: what it does, and an open-source cold email engine your agent runs"
      description={metadata.description as string}
      lead={
        <p>
          Smartlead MCP is Smartlead&apos;s hosted MCP server, at <code className="font-mono text-fg">mcp.smartlead.ai/mcp</code>: it lets
          an AI assistant such as Claude, ChatGPT, Cursor or Codex work your Smartlead account, from building and starting campaigns to
          adding leads, reading the Master Inbox and pulling analytics. You connect it by signing in to Smartlead or with a Smartlead API
          key, and the campaigns still send from Smartlead. If you&apos;d rather your agent ran the whole thing on open-source code, Meerko
          finds the leads, sends the sequence from your own inbox and watches for replies.
        </p>
      }
      toc={[
        ["what", "What the Smartlead MCP server does"],
        ["connect", "How to connect Smartlead MCP"],
        ["smartlead", "What still happens in Smartlead"],
        ["compare", "Smartlead MCP and Meerko side by side"],
        ["meerko", "How to do it with Meerko"],
      ]}
      sources={sources}
      faq={[
        [
          "Does Smartlead have an MCP server?",
          "Yes. Smartlead hosts an official remote MCP server at mcp.smartlead.ai/mcp, so there is nothing to install. Claude and ChatGPT connect with OAuth (you sign in to Smartlead); Claude Code, Cursor, Codex and scripts can send a Smartlead API key as a bearer token instead.",
        ],
        [
          "What can the Smartlead MCP server do?",
          "Smartlead's API docs group its tools into campaigns, sequences, leads, the Master Inbox, email accounts, analytics, webhooks, clients, Smart Prospect search, Smart Delivery placement tests and diagnostics. Tools that send email or spend credits are flagged in its tool list.",
        ],
        [
          "What can't the Smartlead MCP server do?",
          "Smartlead's docs say it doesn't return API keys and has no tools that take passwords, such as adding an SMTP or OAuth mailbox or creating a client; those stay in the Smartlead app. It also strips secrets from results and masks webhook URLs.",
        ],
        [
          "Does Smartlead MCP send from my own inbox?",
          "Campaigns send through Smartlead, from the email accounts connected to your Smartlead account. Meerko sends sequences directly from the Gmail, Outlook or IMAP mailbox you connect to it.",
        ],
        [
          "Is there an open-source alternative to Smartlead MCP?",
          "Meerko is an open-source MCP server (AGPL-3.0) for outbound: it finds leads, finds and verifies work emails, sends sequences from your own mailbox and watches for replies. Self-host it for free, or use Meerko Cloud, which starts free with 200 credits.",
        ],
        [
          "Can I use Smartlead MCP and Meerko together?",
          "Yes. An assistant can have several MCP servers connected and use the tools of each in one conversation, though you'd normally send a given sequence from one of them.",
        ],
      ]}
    >
      <H2 id="what">What the Smartlead MCP server does</H2>
      <p>
        Smartlead&apos;s API docs describe a hosted, remote server that covers campaigns, leads, analytics, email accounts, the Master Inbox,
        Smart Delivery placement tests and Smart Prospect search.<Cite s={S.overview} /> The tools are grouped into toolsets, with names
        like <code className="font-mono text-fg">create_campaign</code>,{" "}
        <code className="font-mono text-fg">add_leads_to_campaign</code> and{" "}
        <code className="font-mono text-fg">fetch_master_inbox_replies</code>:<Cite s={S.tools} />
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>Campaigns and sequences: create a campaign, save its steps, set its schedule, then start, pause or stop it.</li>
        <li>Leads: add leads to campaigns and work with the leads already in them.</li>
        <li>Inbox: read replies in the Master Inbox and answer in the thread.</li>
        <li>Email accounts: the mailboxes already connected to Smartlead, and attaching them to campaigns.</li>
        <li>Analytics: campaign stats.</li>
        <li>Webhooks, client accounts, Smart Prospect search, Smart Delivery placement tests and diagnostics.</li>
      </ul>
      <p>
        The docs suggest an order for building a campaign: create it, save the sequence, attach mailboxes, add leads, set the schedule, then
        start it. They also note two things to watch: starting a campaign only checks that a schedule exists, so it can start with no
        sequence, mailboxes or leads, and saving a sequence replaces it whole, deleting any step left out.<Cite s={S.tools} />
      </p>

      <H2 id="connect">How to connect Smartlead MCP</H2>
      <p>
        Every client uses the same URL.<Cite s={S.setup} /> In Claude, add a custom connector under Customize → Connectors, paste it and
        sign in to Smartlead; on Team and Enterprise, an owner adds the connector in the organization settings first. In ChatGPT, add it as
        a custom MCP server and sign in the same way; a workspace admin may need to allow custom MCP servers.<Cite s={S.setup} />
      </p>
      <Sample title="Smartlead MCP server URL">https://mcp.smartlead.ai/mcp</Sample>
      <p>
        Signing in creates a Smartlead API key named after the app, and deleting that key disconnects it.<Cite s={S.overview} /> For Claude
        Code, Cursor, Codex and other clients, you can instead copy a key from Settings → API Keys in Smartlead<Cite s={S.help} /> and send
        it as <code className="font-mono text-fg">Authorization: Bearer</code>. The older{" "}
        <code className="font-mono text-fg">/sse?user_api_key=</code> endpoint still works, but Smartlead advises against it for new setups
        because the key sits in the URL.<Cite s={S.overview} /> MCP calls count against your API rate limit, 200 requests a minute by
        default.<Cite s={S.overview} />
      </p>

      <H2 id="smartlead">What still happens in Smartlead</H2>
      <p>
        The MCP server works your Smartlead account; it doesn&apos;t replace it. Adding a mailbox, which takes a password or an OAuth
        sign-in, is done in the Smartlead app, and the server never returns API keys.<Cite s={S.overview} /> The campaigns your assistant
        builds run on Smartlead, from the email accounts connected there, under your plan&apos;s contact and sending limits; Smartlead&apos;s
        pricing page lists API access from the Pro plan.<Cite s={S.pricing} /> Smart Prospect and Smart Delivery have their own credit and
        plan limits.<Cite s={S.tools} /> Smartlead&apos;s plans are on our{" "}
        <a href="/alternatives/smartlead" className={link}>Smartlead alternative</a> page, how it compares with Instantly is in{" "}
        <a href="/compare/instantly-vs-smartlead" className={link}>Instantly vs Smartlead</a>, and Instantly&apos;s own server is in the{" "}
        <a href="/guides/instantly-mcp" className={link}>Instantly MCP guide</a>.
      </p>

      <H2 id="compare">Smartlead MCP and Meerko side by side</H2>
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
                Smartlead MCP
                <Cite s={S.overview} />
              </th>
              <th className="px-4 py-3 font-normal">Meerko</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, smartlead, meerko]) => (
              <tr key={label} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-3.5 font-semibold text-fg">{label}</th>
                <td className="px-4 py-3.5">{smartlead}</td>
                <td className="px-4 py-3.5">{meerko}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Smartlead is built for volume: unlimited email accounts on every plan, sending rotated across them, and agency tooling such as client
        workspaces.<Cite s={S.pricing} /> Meerko&apos;s case is the other end: the code is open, you can run it on your own infrastructure
        with every lead in your own Postgres, it sends from the mailbox you already use, and it keeps sending and checking for replies after
        you close the chat.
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
          "› Find 40 founders of seed-stage fintech startups in Germany, and verify their work emails.\n› Write a 3-step sequence for them and show me a preview. Don't start it yet.\n› Go through this week's replies and draft answers for the interested ones."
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
