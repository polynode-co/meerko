import type { Metadata } from "next";
import { Callout, citer, GuideShell, H2, Sample } from "@/components/lookout/docs/guide";
import type { Source } from "@/components/lookout/docs/guide";
import { mcp } from "@/lib/docs";
import { mcpUrl } from "@/lib/meerko";
import { site } from "@/lib/site";
import { lemlistSources } from "@/lib/sources";

// Targets "lemlist mcp" (polynode-co/strategy#90). lemlist's facts are from its developer docs (MCP server setup), its help
// center's full tools reference and its pricing page, all checked 7 Dec 2026.
export const metadata: Metadata = {
  title: "lemlist MCP: What It Does, and an Open-Source Option Your Agent Runs | Meerko",
  description:
    "What the lemlist MCP server does in Claude, ChatGPT and Cursor, how to connect it, what still runs in lemlist, and Meerko as an open-source option your agent runs.",
  alternates: { canonical: "/guides/lemlist-mcp" },
};

const S = {
  setup: { label: "lemlist developer docs: MCP server setup", url: "https://developer.lemlist.com/mcp/setup" },
  tools: {
    label: "lemlist Help Center: lemlist MCP full tools reference",
    url: "https://help.lemlist.com/en/articles/15565943-lemlist-mcp-full-tools-reference",
  },
  pricing: lemlistSources.pricing,
} satisfies Record<string, Source>;
const sources: Source[] = Object.values(S);
const Cite = citer(sources);

const link = "text-accent hover:underline";

const rows: [label: string, lemlist: string, meerko: string][] = [
  ["Server", "Hosted at app.lemlist.com/mcp", "Hosted at api.meerko.ai/mcp, or self-hosted"],
  ["Sign-in", "OAuth with your lemlist account, or a lemlist API key", "OAuth (Google sign-in)"],
  ["Sending", "lemlist campaigns, from the senders connected to your lemlist team", "Multi-step sequences from your own Gmail, Outlook or IMAP mailbox"],
  ["Channels", "Email, plus LinkedIn steps, calls and other channels lemlist runs", "Email"],
  ["Lead data", "lemlist's B2B database and enrichment, which use lemlist credits", "People and company search, with work emails found and verified"],
  ["Replies", "Read inbox conversations and send replies, after you confirm", "Watches your inbox, labels replies, stops the sequence, drafts answers you approve"],
  ["Source code", "Closed", "Open source (AGPL-3.0)"],
];

export default function Page() {
  return (
    <GuideShell
      slug="lemlist-mcp"
      eyebrow="Guide · AI agents"
      h1="lemlist MCP: what it does, and an open-source option your agent runs"
      description={metadata.description as string}
      lead={
        <p>
          lemlist MCP is lemlist&apos;s hosted MCP server, at <code className="font-mono text-fg">app.lemlist.com/mcp</code>: it lets an
          AI assistant such as Claude, ChatGPT or Cursor work your lemlist account, from building and starting campaigns to searching
          lemlist&apos;s lead database, finding emails, reading the inbox and pulling campaign stats. You connect it by signing in to
          lemlist or with an API key, and the campaigns still run in lemlist. If you&apos;d rather your agent ran outbound on open-source
          code, Meerko finds the leads, sends the sequence from your own inbox and watches for replies.
        </p>
      }
      toc={[
        ["what", "What the lemlist MCP server does"],
        ["connect", "How to connect lemlist MCP"],
        ["lemlist", "What still happens in lemlist"],
        ["compare", "lemlist MCP and Meerko side by side"],
        ["meerko", "How to do it with Meerko"],
      ]}
      sources={sources}
      faq={[
        [
          "Does lemlist have an MCP server?",
          "Yes. lemlist hosts one at https://app.lemlist.com/mcp. Its developer docs recommend connecting with OAuth, where you sign in to lemlist in your browser; you can also send a lemlist API key in the X-API-Key header. ChatGPT also has an official lemlist plugin.",
        ],
        [
          "What can the lemlist MCP server do?",
          "lemlist's tools reference groups its tools into eight areas: campaigns and sequences, leads and sourcing, enrichment, CRM contacts and companies, inbox and messaging, analytics, deliverability and infrastructure, and account settings. A generic tool calls any lemlist API endpoint that has no dedicated tool.",
        ],
        [
          "Does the lemlist MCP server use credits?",
          "Some tools do. lemlist's tools reference marks email finding, email verification, phone finding and the other enrichment tools as consuming lemlist credits, along with buying domains and provisioning mailboxes.",
        ],
        [
          "Can I limit which lemlist tools my assistant sees?",
          "Yes. Adding ?bucket= to the server URL, for example ?bucket=engagement, exposes a smaller set of tools. lemlist notes this only changes what the server advertises: everything else stays reachable through its generic API tool, so to restrict access you scope the API key itself.",
        ],
        [
          "Is there an open-source alternative to lemlist MCP?",
          "Meerko is an open-source MCP server (AGPL-3.0) for outbound: it finds leads, finds and verifies work emails, sends sequences from your own mailbox and watches for replies. Self-host it for free, or use Meerko Cloud, which starts free with 200 credits.",
        ],
        [
          "Can I use lemlist MCP and Meerko together?",
          "Yes. An assistant can have several MCP servers connected and use the tools of each in one conversation, though you'd normally send a given sequence from one of them.",
        ],
      ]}
    >
      <H2 id="what">What the lemlist MCP server does</H2>
      <p>
        lemlist&apos;s developer docs describe the server as a way to manage campaigns, search leads and analyze performance from your AI
        assistant.<Cite s={S.setup} /> Its help center lists every tool in eight areas:<Cite s={S.tools} />
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>Campaigns and sequences: create campaigns, add and edit steps, preview emails, set the sender, start and pause.</li>
        <li>Leads and sourcing: search lemlist&apos;s B2B database by title, company, location, industry and headcount, and import leads.</li>
        <li>Enrichment: find and verify emails, find phone numbers and enrich whole lists.</li>
        <li>CRM: contacts, companies, lists, saved views and unsubscribes, and linking records to a connected CRM.</li>
        <li>Inbox and messaging: list conversations, read threads and send replies.</li>
        <li>Analytics: campaign and account stats, call activities and pending tasks.</li>
        <li>Deliverability: check domain DNS, connect and test mailboxes, and buy domains or provision mailboxes.</li>
        <li>Account and automation: team info, webhooks, help center search, a memory for your ICP and tone, and a generic API tool.</li>
      </ul>
      <p>
        The reference marks the tools that change something, such as starting a campaign or sending a reply, as needing your
        confirmation, and the enrichment tools as consuming lemlist credits.<Cite s={S.tools} /> If an assistant only needs part of
        lemlist, a <code className="font-mono text-fg">?bucket=</code> parameter on the URL (<code className="font-mono text-fg">builder</code>,{" "}
        <code className="font-mono text-fg">prospecting</code>, <code className="font-mono text-fg">crm</code>,{" "}
        <code className="font-mono text-fg">engagement</code>, <code className="font-mono text-fg">deliverability</code> or{" "}
        <code className="font-mono text-fg">insights</code>) exposes a smaller set. lemlist is clear that this narrows what the server
        advertises, not what it can reach, so access is limited by scoping the API key.<Cite s={S.setup} />
      </p>

      <H2 id="connect">How to connect lemlist MCP</H2>
      <p>
        lemlist recommends OAuth: add a custom connector with the URL below, and the first time a lemlist tool runs your browser opens a
        consent page where you pick your team.<Cite s={S.setup} /> In Claude Code it&apos;s{" "}
        <code className="font-mono text-fg">claude mcp add --transport http lm https://app.lemlist.com/mcp</code>.
      </p>
      <Sample title="lemlist MCP server URL">https://app.lemlist.com/mcp</Sample>
      <p>
        lemlist warns against putting &quot;lemlist&quot; in the name you give the server when you use OAuth: many clients build their app
        name from it, and lemlist refuses to register an app whose name claims its brand. In ChatGPT, lemlist has an official plugin you
        install from Plugins and sign in to. For Cursor and other clients, you can instead generate an API key under Settings → Team →
        Integrations and send it in the <code className="font-mono text-fg">X-API-Key</code> header.<Cite s={S.setup} />
      </p>

      <H2 id="lemlist">What still happens in lemlist</H2>
      <p>
        The MCP server works your lemlist account; it doesn&apos;t replace it. lemlist&apos;s pricing page lists the MCP and CLI among the
        features of its plans,<Cite s={S.pricing} /> and the campaigns your assistant builds run on lemlist, from the senders connected
        to your lemlist team. Finding and verifying emails and phone numbers use lemlist credits.<Cite s={S.tools} /> lemlist&apos;s plans
        and the lead data add-on are on our <a href="/alternatives/lemlist" className={link}>lemlist alternative</a> page.
      </p>

      <H2 id="compare">lemlist MCP and Meerko side by side</H2>
      <p>
        Both servers let an assistant run outbound from a chat; they differ in where the sending and the data live. Meerko is our
        product, so read its column with that in mind.
      </p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[640px] text-left text-[15px]">
          <thead className="bg-raised font-mono text-xs tracking-[0.08em] text-muted uppercase">
            <tr>
              <th className="px-4 py-3 font-normal" />
              <th className="px-4 py-3 font-normal">
                lemlist MCP
                <Cite s={S.tools} />
              </th>
              <th className="px-4 py-3 font-normal">Meerko</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, lemlist, meerko]) => (
              <tr key={label} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-3.5 font-semibold text-fg">{label}</th>
                <td className="px-4 py-3.5">{lemlist}</td>
                <td className="px-4 py-3.5">{meerko}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        lemlist covers more ground: LinkedIn, calls and other channels alongside email, and its own lead database with phone numbers,
        <Cite s={S.pricing} /> plus domain and mailbox setup from the same assistant.<Cite s={S.tools} /> Meerko&apos;s case is the other end: the code is open,
        you can run it on your own infrastructure with every lead in your own Postgres, and it keeps sending and checking for replies
        after you close the chat.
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
          "› Find 30 founders of B2B SaaS companies in France with 10 to 50 employees, and verify their work emails.\n› Write a 3-step sequence for them and show me a preview. Don't start it yet.\n› Go through this week's replies and draft answers for the interested ones."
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
