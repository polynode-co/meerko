import type { Metadata } from "next";
import { AddMeerko, citer, GuideShell, H2, Sample } from "@/components/lookout/docs/guide";
import type { Source } from "@/components/lookout/docs/guide";
import { mcpUrl } from "@/lib/meerko";
import { site } from "@/lib/site";

// Targets "pipedrive mcp" (170/mo, KD 24) and "pipedrive mcp server" (40) (DataForSEO, US, Dec 2026). Pipedrive's facts are
// from its MCP page and its knowledge base (articles updated 4 Nov 2026), checked 28 Dec 2026.
export const metadata: Metadata = {
  title: "Pipedrive MCP: What It Does, and How to Run Outbound from Claude Alongside It | Meerko",
  description:
    "What the Pipedrive MCP server reads and writes from Claude or ChatGPT, how to connect it, what it leaves out for outbound, and how to find leads and send next to it.",
  alternates: { canonical: "/guides/pipedrive-mcp" },
};

const S = {
  product: { label: "Pipedrive: Pipedrive MCP Server", url: "https://www.pipedrive.com/en/features/mcp-server" },
  tools: { label: "Pipedrive Knowledge Base: Pipedrive MCP tools", url: "https://support.pipedrive.com/en/article/mcp-tools" },
  claude: { label: "Pipedrive Knowledge Base: Pipedrive MCP for Claude", url: "https://support.pipedrive.com/en/article/mcp-claude" },
  chatgpt: { label: "Pipedrive Knowledge Base: Pipedrive MCP for ChatGPT", url: "https://support.pipedrive.com/en/article/mcp-chatgpt" },
} satisfies Record<string, Source>;
const sources: Source[] = Object.values(S);
const Cite = citer(sources);

const link = "text-accent hover:underline";

const rows: [label: string, pipedrive: string, meerko: string][] = [
  ["Server", "Hosted at mcp.pipedrive.ai/mcp", "Hosted at api.meerko.ai/mcp, or self-hosted"],
  ["Sign-in", "OAuth, as your Pipedrive user", "OAuth (Google sign-in)"],
  ["Works on", "The records already in your Pipedrive account", "New people and companies, with work emails found and verified"],
  ["Sending", "No send or sequence tool in its list", "Multi-step sequences from your own Gmail, Outlook or IMAP mailbox"],
  ["Replies", "Reads synced email when you ask", "Watches your inbox, stops the sequence, drafts answers you approve"],
  ["CRM sync", "It is the CRM", "HubSpot and Attio. Not Pipedrive"],
  ["Source code", "Closed", "Open source (AGPL-3.0)"],
];

export default function Page() {
  return (
    <GuideShell
      slug="pipedrive-mcp"
      updated={{ label: "28 Dec 2026", iso: "2026-12-28" }}
      eyebrow="Guide · AI agents"
      h1="Pipedrive MCP: what it does, and how to run outbound from Claude alongside it"
      description={metadata.description as string}
      lead={
        <p>
          Pipedrive MCP lets an AI assistant such as Claude or ChatGPT read and update your Pipedrive account from a chat: deals,
          contacts, organizations, leads, activities and notes. Pipedrive hosts it, and it&apos;s available on every Pipedrive plan. It
          doesn&apos;t find new leads, send emails or follow up. For that, connect an outbound tool next to it, such as Meerko, our
          open-source MCP server that sends from your own inbox. Meerko&apos;s CRM sync covers HubSpot and Attio, not Pipedrive.
        </p>
      }
      toc={[
        ["what", "What Pipedrive MCP does"],
        ["connect", "How to connect it"],
        ["not", "What it doesn't do"],
        ["compare", "Pipedrive MCP and Meerko side by side"],
        ["meerko", "How to run outbound next to Pipedrive"],
        ["back", "Getting replies into Pipedrive"],
      ]}
      sources={sources}
      faq={[
        [
          "Does Pipedrive have an official MCP server?",
          "Yes. Pipedrive builds and maintains its own, hosted at https://mcp.pipedrive.ai/mcp. It has setup guides for Claude and ChatGPT, and says other assistants that support custom MCP connections can use the same URL.",
        ],
        [
          "Is Pipedrive MCP free?",
          "It's included in every Pipedrive plan. Pipedrive says usage is subject to token limits that depend on your plan, and that you can buy more tokens if you need them.",
        ],
        [
          "Can Pipedrive MCP send emails?",
          "Its tool list has no tool for sending. With email sync connected in Pipedrive, it can read email threads and messages and update a thread's details. To send sequences from Claude or ChatGPT, connect an outbound tool such as Meerko next to it.",
        ],
        [
          "What can the assistant see in Pipedrive?",
          "Only what your Pipedrive user can already see and edit. Permissions come from your role and visibility settings, and Pipedrive records the actions in its change log.",
        ],
        [
          "Does Meerko sync with Pipedrive?",
          "No. Meerko's CRM sync works with HubSpot and Attio today. With Pipedrive, your assistant can have both servers connected and copy a lead across when you ask, but nothing syncs on its own.",
        ],
      ]}
    >
      <H2 id="what">What Pipedrive MCP does</H2>
      <p>
        The Pipedrive MCP server gives an assistant tools to work in your account. Pipedrive&apos;s list covers:<Cite s={S.tools} />
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>Deals, contacts, organizations and products: search, read, create and update.</li>
        <li>Leads: the same, plus converting a lead into a deal.</li>
        <li>Activities and notes: read, create and update, for example to schedule a call or save meeting notes on a deal.</li>
        <li>Pipeline stages, custom fields and the users in your company, to read.</li>
        <li>Email threads and messages, to read, if email sync is connected in Pipedrive.</li>
        <li>Projects, if you have the Projects add-on.</li>
      </ul>
      <p>
        So you can ask for the open deals nobody has touched in two weeks, or paste your call notes and have the assistant create the deal,
        the contact and the follow-up activity. It can only see and change what your Pipedrive user can, and the actions are recorded in the
        change log.<Cite s={S.product} />
      </p>

      <H2 id="connect">How to connect it</H2>
      <p>
        <strong className="text-fg">In Claude,</strong> open Customize → Connectors, search for Pipedrive and click Connect. Sign in to
        Pipedrive, review the permissions and click Allow and install.<Cite s={S.claude} />
      </p>
      <p>
        <strong className="text-fg">In ChatGPT,</strong> Pipedrive&apos;s help article has you turn on developer mode and add the server by
        its URL. It says you need a Pro, Business, Enterprise or Edu plan.<Cite s={S.chatgpt} />
      </p>
      <Sample title="Pipedrive MCP server URL">https://mcp.pipedrive.ai/mcp</Sample>
      <p>
        Other assistants that support custom MCP connections can use the same URL.<Cite s={S.product} /> If some tools are missing in
        Claude, Pipedrive suggests turning on the connector setting that loads all of them.<Cite s={S.claude} />
      </p>

      <H2 id="not">What it doesn&apos;t do</H2>
      <p>
        Pipedrive MCP works on what&apos;s already in your account. Three parts of outbound aren&apos;t in its list of tools:
        <Cite s={S.tools} />
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          <strong className="text-fg">Finding new leads.</strong> It searches your Pipedrive records, not people and companies you
          don&apos;t have yet, and it doesn&apos;t find work emails.
        </li>
        <li>
          <strong className="text-fg">Sending and following up.</strong> The assistant can write an email from a deal&apos;s history, but
          the server has no tool that sends it or runs a sequence.
        </li>
        <li>
          <strong className="text-fg">Watching for replies.</strong> It reads synced email when you ask. It doesn&apos;t watch your inbox
          or stop the follow-ups when someone writes back.
        </li>
      </ul>
      <p>
        This is about the MCP server. Pipedrive the product has its own email and automation features, which you use in Pipedrive.
        <Cite s={S.product} />
      </p>

      <H2 id="compare">Pipedrive MCP and Meerko side by side</H2>
      <p>
        They do different jobs, and an assistant can have both connected. Meerko is our product, so read its column with that in mind.
      </p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[640px] text-left text-[15px]">
          <thead className="bg-raised font-mono text-xs tracking-[0.08em] text-muted uppercase">
            <tr>
              <th className="px-4 py-3 font-normal" />
              <th className="px-4 py-3 font-normal">
                Pipedrive MCP
                <Cite s={S.tools} />
              </th>
              <th className="px-4 py-3 font-normal">Meerko</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, pipedrive, meerko]) => (
              <tr key={label} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-3.5 font-semibold text-fg">{label}</th>
                <td className="px-4 py-3.5">{pipedrive}</td>
                <td className="px-4 py-3.5">{meerko}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        If you want the contacts you email to reach your CRM without asking, Meerko does that with HubSpot and Attio; see the{" "}
        <a href="/guides/hubspot-mcp" className={link}>HubSpot MCP guide</a> and the{" "}
        <a href="/guides/attio-mcp" className={link}>Attio MCP guide</a>. If you don&apos;t have a CRM yet, you can start without one:
        Meerko keeps a stage for every lead (<a href="/docs/pipeline" className={link}>Pipeline</a>).
      </p>

      <H2 id="meerko">How to run outbound next to Pipedrive</H2>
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
          Ask for the list and the sequence in plain language. With Pipedrive connected too, have the assistant check the list against
          your account before anything goes out:
        </li>
      </ol>
      <Sample title="Claude or ChatGPT">
        {
          "› Find 30 owners of marketing agencies in the Netherlands with 10 to 50 employees, and verify their work emails.\n› Search Pipedrive for those companies. Leave out any that already have an open deal.\n› Write a 3-step sequence for the rest and show me a preview. Don't start it yet."
        }
      </Sample>
      <p>
        Once you start it, the emails go out from your own mailbox. Meerko checks for replies every minute on Meerko Cloud, even with the
        chat closed, and stops the sequence for anyone who answers. A found email costs 5 credits, a verification 1 and a search result 1;
        sending and replies don&apos;t use credits. How sequences work is in{" "}
        <a href="/docs/sequences" className={link}>Sequences</a>.
      </p>

      <H2 id="back">Getting replies into Pipedrive</H2>
      <p>
        Meerko doesn&apos;t sync to Pipedrive. Its automatic sync is for <a href="/docs/crm" className={link}>HubSpot and Attio</a>. With
        Pipedrive, your assistant can do the copying when you ask, using the tools of both servers:
      </p>
      <Sample title="Claude or ChatGPT">
        {
          "› Show me the leads in Meerko at the replied stage.\n› For each one, search Pipedrive by email. If they're not there, add the person and their organization, and create a lead with a note on what they answered. Show me the list before you create anything."
        }
      </Sample>
      <p>
        This happens only when you ask, so nothing reaches Pipedrive between chats, and it&apos;s on you to check for duplicates. If you
        need every contact in Pipedrive automatically, Meerko isn&apos;t the right fit for that part today.
      </p>
      <p>
        For the assistant-specific pages, see <a href="/claude" className={link}>Claude for sales</a> and{" "}
        <a href="/chatgpt" className={link}>ChatGPT for sales</a>. To compare the other servers worth connecting, see{" "}
        <a href="/guides/best-mcp-servers-for-sales" className={link}>the best MCP servers for sales</a>.
      </p>
    </GuideShell>
  );
}
