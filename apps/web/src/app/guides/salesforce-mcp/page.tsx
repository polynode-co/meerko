import type { Metadata } from "next";
import { AddMeerko, Callout, citer, GuideShell, H2, Sample } from "@/components/lookout/docs/guide";
import type { Source } from "@/components/lookout/docs/guide";
import { mcpUrl } from "@/lib/meerko";
import { site } from "@/lib/site";

// Targets "salesforce mcp" (2.4k/mo, KD 18), "salesforce mcp server" (1k, KD 36) and "salesforce hosted mcp servers" (720, KD 11)
// (DataForSEO, US, Dec 2026). Salesforce's facts are from its Hosted MCP Servers developer guide, checked 28 Dec 2026.
export const metadata: Metadata = {
  title: "Salesforce MCP: What It Does, and How to Run Outbound from Claude Alongside It | Meerko",
  description:
    "What the Salesforce MCP servers do in Claude and ChatGPT, how to connect one, what they leave out for outbound, and how to find leads and send sequences next to them.",
  alternates: { canonical: "/guides/salesforce-mcp" },
};

const docs = "https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide";
const S = {
  overview: { label: "Salesforce Developers: Salesforce Hosted MCP Servers", url: `${docs}/hosted-mcp-servers-overview.html` },
  servers: { label: "Salesforce Developers: Standard MCP Servers Reference", url: `${docs}/servers-reference.html` },
  sobject: { label: "Salesforce Developers: SObject All MCP Server", url: `${docs}/sobject-all.html` },
  salesforce: { label: "Salesforce Developers: Salesforce MCP Server", url: `${docs}/salesforce-mcp.html` },
  setup: { label: "Salesforce Developers: Set Up Your Org", url: `${docs}/setup-overview.html` },
  activate: { label: "Salesforce Developers: Activate MCP Servers", url: `${docs}/activate-mcp-servers.html` },
  claude: { label: "Salesforce Developers: Configure Claude", url: `${docs}/claude.html` },
  chatgpt: { label: "Salesforce Developers: Configure ChatGPT", url: `${docs}/chatgpt.html` },
  products: { label: "Salesforce Developers: Products Supporting MCP", url: `${docs}/products-supporting-mcp.html` },
  dx: { label: "GitHub: Salesforce DX MCP server end of life", url: "https://github.com/forcedotcom/mcp/issues/46" },
} satisfies Record<string, Source>;
const sources: Source[] = Object.values(S);
const Cite = citer(sources);

const link = "text-accent hover:underline";

const servers: [name: string, does: string][] = [
  ["platform/sobject-reads", "Reads and searches records, changes nothing"],
  ["platform/sobject-mutations", "Creates and updates records, no delete"],
  ["platform/sobject-deletes", "Deletes records"],
  ["platform/sobject-all", "Reads, creates, updates and deletes records"],
  ["platform/headless", "The Salesforce MCP Server: a library of skills across Salesforce, found at runtime"],
];

const rows: [label: string, salesforce: string, meerko: string][] = [
  ["Server", "Hosted at api.salesforce.com, one URL per server", "Hosted at api.meerko.ai/mcp, or self-hosted"],
  ["Sign-in", "OAuth 2.0 with PKCE, as your Salesforce user, once an admin has set it up", "OAuth (Google sign-in)"],
  ["Works on", "The records already in your Salesforce org", "New people and companies, with work emails found and verified"],
  ["Sending", "No send or sequence tool on the record servers", "Multi-step sequences from your own Gmail, Outlook or IMAP mailbox"],
  ["Replies", "Reads what's recorded in Salesforce", "Watches your inbox, stops the sequence, drafts answers you approve"],
  ["CRM sync", "It is the CRM", "HubSpot and Attio. Not Salesforce"],
  ["Source code", "Closed", "Open source (AGPL-3.0)"],
];

export default function Page() {
  return (
    <GuideShell
      slug="salesforce-mcp"
      updated={{ label: "28 Dec 2026", iso: "2026-12-28" }}
      eyebrow="Guide · AI agents"
      h1="Salesforce MCP: what it does, and how to run outbound from Claude alongside it"
      description={metadata.description as string}
      lead={
        <p>
          Salesforce MCP lets an AI assistant such as Claude or ChatGPT read and update the records in your Salesforce org from a chat,
          with your own user&apos;s permissions. Salesforce hosts the servers and an admin turns them on. They work on the data Salesforce
          already has; finding new leads, emailing them from your inbox and following up is a separate job. For that, connect an outbound
          tool next to it, such as Meerko, our open-source MCP server. Meerko&apos;s CRM sync covers HubSpot and Attio, not Salesforce.
        </p>
      }
      toc={[
        ["what", "What Salesforce MCP does"],
        ["connect", "How to connect it"],
        ["not", "What it leaves out for outbound"],
        ["compare", "Salesforce MCP and Meerko side by side"],
        ["meerko", "How to run outbound next to Salesforce"],
        ["back", "Getting replies into Salesforce"],
      ]}
      sources={sources}
      faq={[
        [
          "Does Salesforce have an MCP server?",
          "Yes, several. Salesforce Hosted MCP Servers include four for working with records (read, create and update, delete, or all of them), the broader Salesforce MCP Server, and others for products such as Data 360 and Tableau Next. They're off by default, and an admin activates each one in Setup.",
        ],
        [
          "Can I connect Salesforce to Claude?",
          "Yes. Once an admin has activated a server and registered Claude as an agent in Salesforce, you add the server's URL to Claude as a custom connector and sign in to your org. Salesforce's docs say Claude Code can use the same connection.",
        ],
        [
          "Is Salesforce MCP free?",
          "Not necessarily. Salesforce's docs say hosted MCP servers need usage-based billing in a production org, that you may be billed for server usage, and that your account executive enables it. You can try them without it in a sandbox or another non-production org.",
        ],
        [
          "Can Salesforce MCP find leads or send cold email?",
          "The record servers search what's already in your org, and their docs list no tool for finding outside contacts or sending email. The broader Salesforce MCP Server finds its skills at runtime, so ask it what your org offers. For outbound from your own inbox, connect a tool such as Meerko next to it.",
        ],
        [
          "Does Meerko sync with Salesforce?",
          "No. Meerko's CRM sync works with HubSpot and Attio today. With Salesforce, your assistant can have both servers connected and copy a lead across when you ask, but nothing syncs on its own.",
        ],
      ]}
    >
      <H2 id="what">What Salesforce MCP does</H2>
      <p>
        &quot;Salesforce MCP&quot; is a group of servers that Salesforce runs for you, called Salesforce Hosted MCP Servers. An assistant
        that supports MCP connects to one and acts in your org on your behalf.<Cite s={S.overview} /> These are the ones that matter most
        for sales work:<Cite s={S.servers} />
      </p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[520px] text-left text-[15px]">
          <thead className="bg-raised font-mono text-xs tracking-[0.08em] text-muted uppercase">
            <tr>
              <th className="px-4 py-3 font-normal">Server</th>
              <th className="px-4 py-3 font-normal">What it does</th>
            </tr>
          </thead>
          <tbody>
            {servers.map(([name, does]) => (
              <tr key={name} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-3.5 font-mono font-semibold text-fg">{name}</th>
                <td className="px-4 py-3.5">{does}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        The record servers cover standard and custom objects, so you can ask for open opportunities by owner, the contacts at an account,
        or a follow-up task on a record. Every action follows your field-level security, object permissions and sharing rules: the
        assistant can&apos;t edit a field you can&apos;t edit yourself.<Cite s={S.sobject} />
      </p>
      <p>
        The Salesforce MCP Server is the broad one. It has six tools in front of almost 1,700 skills written by Salesforce, from updating
        records and answering questions about sales performance to managing users and writing Apex.<Cite s={S.salesforce} /> Admins can also
        build custom servers from their own Flows and Apex.<Cite s={S.products} />
      </p>
      <p>
        Older guides may point you to the Salesforce DX MCP server, the local{" "}
        <code className="font-mono text-fg">@salesforce/mcp</code> package for developers. It reached end of life on 2 November 2026.
        <Cite s={S.dx} />
      </p>

      <H2 id="connect">How to connect it</H2>
      <p>You need a Salesforce admin for the first two steps.</p>
      <ol className="flex list-decimal flex-col gap-1.5 pl-6">
        <li>
          In Setup, open <strong className="text-fg">MCP Servers</strong> under API Catalog and turn on the servers you want. They&apos;re
          off by default.<Cite s={S.activate} />
        </li>
        <li>
          Register your assistant in the Headless Toolkit App. In a production org this needs usage-based billing; a sandbox doesn&apos;t.
          <Cite s={S.setup} />
        </li>
        <li>
          In Claude, add a custom connector with the server&apos;s URL and the consumer key from the agent you registered, then sign in to
          your org.<Cite s={S.claude} />
        </li>
      </ol>
      <Sample title="Salesforce MCP server URL (read-only, production)">
        https://api.salesforce.com/platform/mcp/v1/platform/sobject-reads
      </Sample>
      <p>
        ChatGPT has its own setup, which Salesforce&apos;s developer docs link to in Salesforce Help.<Cite s={S.chatgpt} /> The read-only
        server is a sensible first one: the assistant can answer questions about your org and can&apos;t change it.
      </p>
      <Callout>
        <p>
          Check the cost before you use it in production. Salesforce says you may be billed for server usage there, and to ask your account
          executive about usage-based billing.<Cite s={S.overview} />
        </p>
      </Callout>

      <H2 id="not">What it leaves out for outbound</H2>
      <p>
        The record servers are built for the data in your org. Three parts of outbound aren&apos;t in their list of tools:
        <Cite s={S.sobject} />
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          <strong className="text-fg">Finding new leads.</strong> They query and search your records, not people and companies you
          don&apos;t have yet, and they don&apos;t find work emails.
        </li>
        <li>
          <strong className="text-fg">Sending and following up.</strong> They can create a lead or a task, but they have no tool that sends
          an email or runs a sequence.
        </li>
        <li>
          <strong className="text-fg">Watching for replies.</strong> They answer when you ask. They don&apos;t check your inbox or stop
          the follow-ups when someone writes back.
        </li>
      </ul>
      <p>
        The Salesforce MCP Server covers much more, and its skills depend on your org and your permissions, so ask it what it can do
        before you rule something out.<Cite s={S.salesforce} /> A custom server can also run a Flow your team has built.
        <Cite s={S.products} />
      </p>

      <H2 id="compare">Salesforce MCP and Meerko side by side</H2>
      <p>
        They do different jobs, and an assistant can have both connected. Meerko is our product, so read its column with that in mind. The
        Salesforce column describes the record servers.
      </p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[640px] text-left text-[15px]">
          <thead className="bg-raised font-mono text-xs tracking-[0.08em] text-muted uppercase">
            <tr>
              <th className="px-4 py-3 font-normal" />
              <th className="px-4 py-3 font-normal">
                Salesforce MCP
                <Cite s={S.sobject} />
              </th>
              <th className="px-4 py-3 font-normal">Meerko</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, salesforce, meerko]) => (
              <tr key={label} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-3.5 font-semibold text-fg">{label}</th>
                <td className="px-4 py-3.5">{salesforce}</td>
                <td className="px-4 py-3.5">{meerko}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        If you&apos;re a founder without a CRM yet, you don&apos;t need Salesforce to start: Meerko keeps a stage for every lead (
        <a href="/docs/pipeline" className={link}>Pipeline</a>). If your CRM is HubSpot or Attio, Meerko syncs to it by itself; see the{" "}
        <a href="/guides/hubspot-mcp" className={link}>HubSpot MCP guide</a>.
      </p>

      <H2 id="meerko">How to run outbound next to Salesforce</H2>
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
          Connect the mailbox you send from (<a href="/docs/mailboxes" className={link}>Mailboxes</a>).
        </li>
        <li>
          Ask for the list and the sequence in plain language. With a Salesforce server connected too, have the assistant check the list
          against your org before anything goes out:
        </li>
      </ol>
      <Sample title="Claude or ChatGPT">
        {
          "› Find 30 heads of operations at logistics companies in Spain with 50 to 200 employees, and verify their work emails.\n› Check Salesforce for those companies. Leave out any that already have an account or an open opportunity.\n› Write a 3-step sequence for the rest and show me a preview. Don't start it yet."
        }
      </Sample>
      <p>
        Once you start it, the emails go out from your own mailbox. Meerko checks for replies every minute on Meerko Cloud, even with the
        chat closed, and stops the sequence for anyone who answers. A found email costs 5 credits, a verification 1 and a search result 1;
        sending and replies don&apos;t use credits. How sequences work is in{" "}
        <a href="/docs/sequences" className={link}>Sequences</a>.
      </p>

      <H2 id="back">Getting replies into Salesforce</H2>
      <p>
        Meerko doesn&apos;t sync to Salesforce. Its automatic sync is for{" "}
        <a href="/docs/crm" className={link}>HubSpot and Attio</a>. With Salesforce, your assistant can do the copying when you ask, using a
        Salesforce server that can create records:
      </p>
      <Sample title="Claude or ChatGPT">
        {
          "› Show me the leads in Meerko at the replied stage.\n› For each one, look for the email address in Salesforce. If there's no lead or contact, create a lead with the name, company, title and email. Show me the list before you create anything."
        }
      </Sample>
      <p>
        This happens only when you ask, so nothing reaches Salesforce between chats, and it&apos;s on you to check for duplicates. If you
        need every contact in Salesforce automatically, Meerko isn&apos;t the right fit for that part today.
      </p>
      <p>
        For the assistant-specific pages, see <a href="/claude" className={link}>Claude for sales</a> and{" "}
        <a href="/chatgpt" className={link}>ChatGPT for sales</a>. To compare the other servers worth connecting, see{" "}
        <a href="/guides/best-mcp-servers-for-sales" className={link}>the best MCP servers for sales</a>.
      </p>
    </GuideShell>
  );
}
