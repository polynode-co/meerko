import type { Metadata } from "next";
import { Callout, citer, GuideShell, H2, Sample } from "@/components/lookout/docs/guide";
import type { Source } from "@/components/lookout/docs/guide";
import { mcpUrl } from "@/lib/meerko";
import { site } from "@/lib/site";

// Targets "attio mcp" (#120, polynode-co/strategy#86). Attio's facts are from its MCP docs page, checked 7 Dec 2026 (the page
// shows no updated date). Meerko's Attio sync is core's crm.ts: people records matched by email, company by domain, no stage.
export const metadata: Metadata = {
  title: "Attio MCP: What It Does, and How to Fill Attio with Outbound from Claude | Meerko",
  description:
    "What the Attio MCP server does in Claude and ChatGPT, what it reads, writes and leaves out, and how to find leads, send sequences and sync them to Attio.",
  alternates: { canonical: "/guides/attio-mcp" },
};

const S = {
  attio: { label: "Attio docs: Attio MCP", url: "https://docs.attio.com/mcp/overview" },
} satisfies Record<string, Source>;
const sources: Source[] = Object.values(S);
const Cite = citer(sources);

const link = "text-accent hover:underline";

const rows: [label: string, attio: string, meerko: string][] = [
  ["Server", "Hosted at mcp.attio.com/mcp", "Hosted at api.meerko.ai/mcp, or self-hosted"],
  ["Sign-in", "OAuth, as your Attio user; no API key", "OAuth (Google sign-in)"],
  ["Works on", "The records already in your Attio workspace", "New people and companies, with work emails found and verified"],
  ["Writes to Attio", "Records, lists, views, notes, tasks, comments and activities", "People, matched by email, linked to their company by domain"],
  ["Sending", "No send tool; it searches and reads synced emails", "Multi-step sequences from your own Gmail, Outlook or IMAP mailbox"],
  ["Replies", "Reads emails Attio has synced, when you ask", "Watches your inbox, stops the sequence, drafts answers you approve"],
  ["Source code", "Closed", "Open source (AGPL-3.0)"],
];

export default function Page() {
  return (
    <GuideShell
      slug="attio-mcp"
      eyebrow="Guide · AI agents"
      h1="Attio MCP: what it does, and how to fill Attio with outbound from Claude"
      description={metadata.description as string}
      lead={
        <p>
          Attio MCP is Attio&apos;s hosted MCP server: it lets an AI assistant such as Claude or ChatGPT search, read, create and update
          the records in your Attio workspace (people, companies, deals, lists, notes and tasks) from a chat. You add{" "}
          <code className="font-mono text-fg">https://mcp.attio.com/mcp</code> and sign in with your Attio account. It works on what your
          workspace already holds; it doesn&apos;t find new leads, send a sequence or watch for replies, so for outbound you pair it with a
          tool that does, such as Meerko, an open-source MCP server that finds leads, sends from your own inbox and syncs each contact it
          emails to Attio.
        </p>
      }
      toc={[
        ["what", "What Attio MCP does"],
        ["connect", "How to connect it"],
        ["not", "What it doesn't do"],
        ["compare", "Attio MCP and Meerko side by side"],
        ["sync", "What Meerko writes to Attio"],
        ["meerko", "How to fill Attio from Claude or ChatGPT"],
      ]}
      sources={sources}
      faq={[
        [
          "Does Attio have an MCP server?",
          "Yes. Attio hosts one at https://mcp.attio.com/mcp. In Claude and ChatGPT it's in the connector directory (search for Attio); other MCP clients add the URL as a remote server. You sign in with your Attio account over OAuth, with no API key.",
        ],
        [
          "What can Attio MCP do?",
          "Attio's docs list tools to search, list, create, update, upsert and merge records; manage lists, list entries and views; create and read notes, tasks and comments; log activities such as calls; search meetings, call recordings and synced emails; and run reports. Read tools run without asking; write tools ask you to confirm first.",
        ],
        [
          "Can Attio MCP send emails or sequences?",
          "Its docs list no tool that sends email: it searches and reads the emails Attio has synced. To send a sequence from Claude or ChatGPT, connect an outbound tool such as Meerko next to it.",
        ],
        [
          "Can I use Attio MCP and Meerko together?",
          "Yes. An assistant can have several MCP servers connected and use the tools of each in one conversation: Meerko to find leads, send and watch replies, Attio's server to read and update the rest of your CRM. Meerko keeps Attio updated with the people it emails either way.",
        ],
        [
          "Does Meerko read my Attio data?",
          "No. Meerko's sync is one way: it writes people records, matched by email, and never reads or deletes what's in your CRM. To have Claude read your Attio records too, connect Attio MCP alongside Meerko.",
        ],
      ]}
    >
      <H2 id="what">What Attio MCP does</H2>
      <p>
        Attio MCP gives an AI tool access to your Attio workspace, acting as your Attio user with your permissions. Its docs group the
        tools like this:<Cite s={S.attio} />
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>Records: search, list, create, update, upsert and merge people, companies, deals and custom objects.</li>
        <li>Lists and views: create lists, add records to them, move entries between stages, and create or change table and kanban views.</li>
        <li>Notes, tasks and comments: log a note on a record, create and complete follow-up tasks, comment on records.</li>
        <li>Activities: log records such as calls or site visits.</li>
        <li>Meetings, call recordings and emails: search them, read transcripts and email bodies, including by topic.</li>
        <li>Workspace members and teams, and aggregate reports such as open deals by stage.</li>
      </ul>
      <p>
        Read tools are approved automatically; tools that create or change data ask you to confirm first. Attio applies per-workspace
        rate limits to tool calls, which normal conversational use stays well within.<Cite s={S.attio} />
      </p>

      <H2 id="connect">How to connect it</H2>
      <p>
        In Claude.ai or Claude Desktop, open Settings → Connectors → Browse connectors, search for Attio and install it. In ChatGPT,
        open Apps, search for Attio and connect it. In any other MCP client, add this URL as a remote server and sign in when
        prompted:<Cite s={S.attio} />
      </p>
      <Sample title="Attio MCP server URL">https://mcp.attio.com/mcp</Sample>
      <p>
        Sign-in is OAuth with your Attio account, so there&apos;s no API key to manage, and sessions can be revoked from your Attio
        account settings. The server only works within your workspace, with the same permissions as your Attio user.
        <Cite s={S.attio} />
      </p>

      <H2 id="not">What it doesn&apos;t do</H2>
      <p>
        Attio MCP works on what&apos;s already in your workspace. For outbound, three things are missing from its list of tools:
        <Cite s={S.attio} />
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          <strong className="text-fg">Finding new leads.</strong> Its search covers the records in your Attio workspace, not people and
          companies that aren&apos;t in your CRM yet, and it doesn&apos;t find work emails.
        </li>
        <li>
          <strong className="text-fg">Sending a sequence.</strong> It searches and reads the emails Attio has synced, but its docs list no
          tool that sends an email or runs follow-ups.
        </li>
        <li>
          <strong className="text-fg">Watching for replies.</strong> It reads what Attio holds when you ask, but it doesn&apos;t check an
          inbox on its own or stop follow-ups when someone answers.
        </li>
      </ul>

      <H2 id="compare">Attio MCP and Meerko side by side</H2>
      <p>They do different jobs and work well connected together. Meerko is our product, so read its column with that in mind.</p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[640px] text-left text-[15px]">
          <thead className="bg-raised font-mono text-xs tracking-[0.08em] text-muted uppercase">
            <tr>
              <th className="px-4 py-3 font-normal" />
              <th className="px-4 py-3 font-normal">
                Attio MCP
                <Cite s={S.attio} />
              </th>
              <th className="px-4 py-3 font-normal">Meerko</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, attio, meerko]) => (
              <tr key={label} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-3.5 font-semibold text-fg">{label}</th>
                <td className="px-4 py-3.5">{attio}</td>
                <td className="px-4 py-3.5">{meerko}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Attio is where your deals, pipelines and the rest of the customer record live. Meerko covers the outbound before that: it builds
        the list, sends from your own mailbox, keeps checking for replies after you close the chat, and pushes the people it has emailed
        into Attio.
      </p>

      <H2 id="sync">What Meerko writes to Attio</H2>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>A lead goes to Attio as a person within a minute or two of Meerko emailing it, and again whenever its stage changes.</li>
        <li>People are matched by email, so an existing record is updated, not duplicated. Empty cells never overwrite Attio.</li>
        <li>
          Name, email, job title and LinkedIn go to the person, linked to the company record with that domain, which is created if
          it&apos;s missing.
        </li>
        <li>It&apos;s one way: Meerko writes people and never reads or deletes your Attio data.</li>
      </ul>
      <p>
        Attio has no standard field for a lead&apos;s stage, so stages such as replied or meeting stay in Meerko; ask your assistant for
        the pipeline, or with Attio MCP connected too, have it add the person to an Attio list. Attio connects with an API key; the
        scopes and the full field list are in <a href="/docs/crm#attio" className={link}>HubSpot and Attio sync</a>.
      </p>

      <H2 id="meerko">How to fill Attio from Claude or ChatGPT</H2>
      <ol className="flex list-decimal flex-col gap-1.5 pl-6">
        <li>
          <a href={site.signupUrl} className={link}>Sign up</a> with Google. The Free plan has 200 credits and one mailbox.
        </li>
        <li>
          Add Meerko to your assistant as a custom connector with this URL. Step by step:{" "}
          <a href="/docs/claude" className={link}>Claude</a> or <a href="/docs/chatgpt" className={link}>ChatGPT</a>.
        </li>
      </ol>
      <Sample title="Meerko MCP server URL">{mcpUrl()}</Sample>
      <ol start={3} className="flex list-decimal flex-col gap-1.5 pl-6">
        <li>
          Connect the mailbox you send from (<a href="/docs/mailboxes" className={link}>Mailboxes</a>), and Attio in Connections → CRM
          with an API key.
        </li>
        <li>Ask for the list, the sequence and the sync in plain language:</li>
      </ol>
      <Sample title="Claude or ChatGPT">
        {
          "› Find 30 heads of sales at B2B SaaS companies in Germany with 50 to 200 employees, and verify their work emails.\n› Write a 3-step sequence for them and show me a preview. Don't start it yet.\n› Push the leads in this table that fit 70+ to Attio."
        }
      </Sample>
      <p>
        Once the sequence runs, the leads it emails reach Attio on their own, and Meerko checks your inbox for replies every minute on
        Meerko Cloud, even with the chat closed. A found email costs 5 credits, a verification 1 and a search result 1; sending, replies
        and the CRM sync don&apos;t use credits. With Attio MCP connected as well, the same chat can add the people who replied to a
        pipeline list or log a note on their record. For the assistant-specific pages, see{" "}
        <a href="/claude" className={link}>Claude for sales</a> and <a href="/chatgpt" className={link}>ChatGPT for sales</a>; for
        HubSpot and pipelines, see <a href="/guides/claude-crm" className={link}>Claude as a CRM</a>; for everything else Meerko
        connects to, see <a href="/integrations" className={link}>Integrations</a>.
      </p>
      <Callout>
        <p>
          Add the Attio key in the dashboard&apos;s Connections, or with{" "}
          <code className="font-mono text-fg">pnpm meerko crm connect attio</code>, never in a chat. Meerko stores it encrypted, so it
          doesn&apos;t pass through your assistant.
        </p>
      </Callout>
    </GuideShell>
  );
}
