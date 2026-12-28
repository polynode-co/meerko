import type { Metadata } from "next";
import { AddMeerko, Callout, citer, GuideShell, H2, Sample } from "@/components/lookout/docs/guide";
import type { Source } from "@/components/lookout/docs/guide";
import { mcpUrl } from "@/lib/meerko";
import { site } from "@/lib/site";

// Targets "hubspot mcp" (1k/mo) (DataForSEO, US, Nov 2026). HubSpot's facts are from its MCP page and its developer docs for
// the remote server, checked 30 Nov 2026 (neither shows an updated date; where they differ, the docs page is the newer one).
export const metadata: Metadata = {
  title: "HubSpot MCP Server: What It Does, and How to Fill HubSpot with Outbound from Claude | Meerko",
  description:
    "What the HubSpot MCP server does in Claude and ChatGPT, what it reads, writes and leaves out, and how to find leads, send sequences and sync them to HubSpot.",
  alternates: { canonical: "/guides/hubspot-mcp" },
};

const S = {
  hubspot: { label: "HubSpot Developers: HubSpot MCP server", url: "https://developers.hubspot.com/mcp" },
  docs: {
    label: "HubSpot developer docs: Integrate with the remote HubSpot MCP server",
    url: "https://developers.hubspot.com/docs/apps/developer-platform/build-apps/integrate-with-the-remote-hubspot-mcp-server",
  },
} satisfies Record<string, Source>;
const sources: Source[] = Object.values(S);
const Cite = citer(sources);

const link = "text-accent hover:underline";

const rows: [label: string, hubspot: string, meerko: string][] = [
  ["Server", "Hosted at mcp.hubspot.com", "Hosted at api.meerko.ai/mcp, or self-hosted"],
  ["Sign-in", "OAuth 2.0 with PKCE, as your HubSpot user", "OAuth (Google sign-in)"],
  ["Works on", "The records already in your HubSpot account", "New people and companies, with work emails found and verified"],
  ["Writes to HubSpot", "Records, activities, segments, pipelines, content and more", "Contacts, matched by email, with the stage as Lead status"],
  ["Sending", "Marketing email drafts; no send or sequence tools in its docs", "Multi-step sequences from your own Gmail, Outlook or IMAP mailbox"],
  ["Replies", "Reads logged emails and inbox conversations", "Watches your inbox, stops the sequence, drafts answers you approve"],
  ["Source code", "Closed", "Open source (AGPL-3.0)"],
];

const stages: [meerko: string, hubspot: string][] = [
  ["contacted", "Attempted to contact"],
  ["replied", "Connected"],
  ["meeting", "Open deal"],
  ["lost", "Unqualified"],
];

export default function Page() {
  return (
    <GuideShell
      slug="hubspot-mcp"
      eyebrow="Guide · AI agents"
      h1="HubSpot MCP server: what it does, and how to fill HubSpot with outbound from Claude"
      description={metadata.description as string}
      lead={
        <p>
          The HubSpot MCP server lets an AI assistant such as Claude or ChatGPT read and update the records in your HubSpot account:
          contacts, companies, deals, tickets, notes and tasks, from a chat. HubSpot hosts it at{" "}
          <code className="font-mono text-fg">mcp.hubspot.com</code> and you sign in with OAuth. It works on the data HubSpot already
          has; it doesn&apos;t find new leads or send the sequence, so for outbound you pair it with a tool that does, such as Meerko, an
          open-source MCP server that finds leads, sends from your own inbox and syncs each contact and its stage to HubSpot.
        </p>
      }
      toc={[
        ["what", "What the HubSpot MCP server does"],
        ["connect", "How to connect it"],
        ["not", "What it doesn't do"],
        ["compare", "HubSpot MCP and Meerko side by side"],
        ["sync", "What Meerko writes to HubSpot"],
        ["meerko", "How to fill HubSpot from Claude or ChatGPT"],
      ]}
      sources={sources}
      faq={[
        [
          "Does HubSpot have an MCP server?",
          "Yes. HubSpot hosts a remote MCP server at https://mcp.hubspot.com that MCP clients connect to over Streamable HTTP with OAuth 2.0 and PKCE. It also has a separate developer MCP server that runs locally through the HubSpot CLI, for building apps rather than working with CRM data.",
        ],
        [
          "What can the HubSpot MCP server do?",
          "HubSpot's docs list reading and writing CRM records (contacts, companies, deals, tickets, leads and custom objects), activities such as calls, emails, meetings, notes and tasks, static segments, pipelines and properties, plus campaigns, marketing email drafts, social posts and website content. Which tools you get depends on your HubSpot subscription and your user's permissions.",
        ],
        [
          "Can the HubSpot MCP server send emails or sequences?",
          "Its docs don't list a tool for either: it can log email activities and create marketing email drafts, but not send a sequence from your mailbox. To send from Claude, connect an outbound tool such as Meerko next to it.",
        ],
        [
          "Can I use HubSpot MCP and Meerko together?",
          "Yes. An assistant can have several MCP servers connected and use the tools of each in one conversation: Meerko to find leads, send and watch replies, HubSpot's server to read and update the rest of your CRM. Meerko keeps HubSpot updated with the contacts it emails either way.",
        ],
        [
          "Does Meerko read my HubSpot data?",
          "No. Meerko's sync is one way: it writes contacts, matched by email, and never reads or deletes what's in your CRM. To have Claude read your HubSpot records too, connect HubSpot's own MCP server alongside Meerko.",
        ],
      ]}
    >
      <H2 id="what">What the HubSpot MCP server does</H2>
      <p>
        HubSpot&apos;s remote MCP server is meant for working with an account&apos;s CRM data from an AI tool. Its docs list read and
        write tools for:<Cite s={S.docs} />
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>CRM records: contacts, companies, deals, tickets, leads, line items, products, appointments, projects and custom objects.</li>
        <li>Activities: calls, emails, meetings, notes and tasks.</li>
        <li>Static segments, pipelines, custom properties and association labels.</li>
        <li>Campaigns, marketing email drafts, social posts, and landing pages, website pages and blog posts.</li>
      </ul>
      <p>
        It also reads users, teams and seats, conversations, call transcripts and email bodies, and content and marketing email analytics.
        Tools that change CRM objects, segments or campaigns ask you to confirm before they write. What you see depends on your HubSpot
        subscription, your user&apos;s permissions and your account&apos;s settings; revenue objects such as quotes and invoices are in
        beta.<Cite s={S.docs} />
      </p>

      <H2 id="connect">How to connect it</H2>
      <p>Add it to your MCP client as a remote server with this URL, over Streamable HTTP:<Cite s={S.docs} /></p>
      <Sample title="HubSpot MCP server URL">https://mcp.hubspot.com</Sample>
      <p>
        Sign-in is OAuth 2.0, and PKCE is required, so it works with any client that supports OAuth with PKCE. HubSpot&apos;s docs
        describe creating an MCP connector in HubSpot under Development → MCP Connectors, which gives you the client ID and secret, and
        the scopes follow from the tools and the permissions you grant.<Cite s={S.docs} /> HubSpot says the account&apos;s admin
        connects first, then other users in the account can.<Cite s={S.hubspot} />
      </p>
      <p>
        The server acts with the permissions of the HubSpot user who connected it. It doesn&apos;t give access to custom Sensitive Data
        Properties, and if Sensitive Data is turned on in your account, conversation data is blocked through it.
        <Cite s={S.hubspot} />
        <Cite s={S.docs} />
      </p>

      <H2 id="not">What it doesn&apos;t do</H2>
      <p>
        The HubSpot MCP server works on what&apos;s already in your account. For outbound, three things are missing from its list of
        tools:<Cite s={S.docs} />
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          <strong className="text-fg">Finding new leads.</strong> It searches your HubSpot records, not people and companies that
          aren&apos;t in your CRM yet, and it doesn&apos;t find work emails.
        </li>
        <li>
          <strong className="text-fg">Sending a sequence.</strong> It logs email activities and creates marketing email drafts, but its
          docs list no tool that sends email or enrolls contacts in a sequence.
        </li>
        <li>
          <strong className="text-fg">Watching for replies.</strong> It reads what HubSpot has logged when you ask, but it doesn&apos;t
          check an inbox on its own or stop follow-ups when someone answers.
        </li>
      </ul>

      <H2 id="compare">HubSpot MCP and Meerko side by side</H2>
      <p>
        They do different jobs and work well connected together. Meerko is our product, so read its column with that in mind.
      </p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[640px] text-left text-[15px]">
          <thead className="bg-raised font-mono text-xs tracking-[0.08em] text-muted uppercase">
            <tr>
              <th className="px-4 py-3 font-normal" />
              <th className="px-4 py-3 font-normal">
                HubSpot MCP
                <Cite s={S.docs} />
              </th>
              <th className="px-4 py-3 font-normal">Meerko</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, hubspot, meerko]) => (
              <tr key={label} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-3.5 font-semibold text-fg">{label}</th>
                <td className="px-4 py-3.5">{hubspot}</td>
                <td className="px-4 py-3.5">{meerko}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        HubSpot is where your deals, tickets and the rest of the customer record live. Meerko covers the outbound before that: it builds
        the list, sends from your own mailbox, keeps checking for replies after you close the chat, and pushes the people it has emailed
        into HubSpot.
      </p>

      <H2 id="sync">What Meerko writes to HubSpot</H2>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>A lead goes to HubSpot as a contact within a minute or two of Meerko emailing it, and again whenever its stage changes.</li>
        <li>Contacts are matched by email, so an existing contact is updated, not duplicated. Empty cells never overwrite HubSpot.</li>
        <li>Name, email, job title, company and website go to the contact; the stage goes to Lead status.</li>
        <li>It&apos;s one way: Meerko writes contacts and never reads or deletes your HubSpot data.</li>
      </ul>
      <p>
        So a reply shows up in HubSpot as a Lead status change, on HubSpot&apos;s default options:
      </p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[420px] text-left text-[15px]">
          <thead className="bg-raised font-mono text-xs tracking-[0.08em] text-muted uppercase">
            <tr>
              <th className="px-4 py-3 font-normal">Meerko stage</th>
              <th className="px-4 py-3 font-normal">HubSpot Lead status</th>
            </tr>
          </thead>
          <tbody>
            {stages.map(([meerko, hubspot]) => (
              <tr key={meerko} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-3.5 font-mono font-semibold text-fg">{meerko}</th>
                <td className="px-4 py-3.5">{hubspot}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        A won lead keeps its last status. HubSpot connects with a service key; the scopes and the full field list are in{" "}
        <a href="/docs/crm" className={link}>HubSpot and Attio sync</a>.
      </p>

      <H2 id="meerko">How to fill HubSpot from Claude or ChatGPT</H2>
      <ol className="flex list-decimal flex-col gap-1.5 pl-6">
        <li>
          <a href={site.signupUrl} className={link}>Sign up</a> with Google. The Free plan has 200 credits and one mailbox.
        </li>
        <li>
          <AddMeerko />
        </li>
      </ol>
      <Sample title="Meerko MCP server URL">{mcpUrl()}</Sample>
      <ol start={3} className="flex list-decimal flex-col gap-1.5 pl-6">
        <li>
          Connect the mailbox you send from (<a href="/docs/mailboxes" className={link}>Mailboxes</a>), and HubSpot in Connections → CRM
          with a service key.
        </li>
        <li>Ask for the list, the sequence and the sync in plain language:</li>
      </ol>
      <Sample title="Claude or ChatGPT">
        {
          "› Find 30 heads of sales at B2B SaaS companies in Germany with 50 to 200 employees, and verify their work emails.\n› Write a 3-step sequence for them and show me a preview. Don't start it yet.\n› Push the leads in this table that fit 70+ to HubSpot."
        }
      </Sample>
      <p>
        Once the sequence runs, the leads it emails reach HubSpot on their own, and Meerko checks your inbox for replies every minute on
        Meerko Cloud, even with the chat closed. A found email costs 5 credits, a verification 1 and a search result 1; sending, replies
        and the CRM sync don&apos;t use credits. With HubSpot&apos;s own server connected as well, the same chat can look up a
        contact&apos;s deals or log a note. For the assistant-specific pages, see <a href="/claude" className={link}>Claude for sales</a>{" "}
        and <a href="/chatgpt" className={link}>ChatGPT for sales</a>; for Attio and pipelines, see{" "}
        <a href="/guides/claude-crm" className={link}>Claude as a CRM</a>. On another CRM? See the{" "}
        <a href="/guides/salesforce-mcp" className={link}>Salesforce MCP guide</a> or the{" "}
        <a href="/guides/pipedrive-mcp" className={link}>Pipedrive MCP guide</a>.
      </p>
      <Callout>
        <p>
          Add the HubSpot key in the dashboard&apos;s Connections, or with{" "}
          <code className="font-mono text-fg">pnpm meerko crm connect hubspot</code>, never in a chat. Meerko stores it encrypted, so it
          doesn&apos;t pass through your assistant.
        </p>
      </Callout>
    </GuideShell>
  );
}
