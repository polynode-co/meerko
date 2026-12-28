import type { Metadata } from "next";
import { Callout, citer, GuideShell, H2, ListingA, Sample } from "@/components/lookout/docs/guide";
import type { Source } from "@/components/lookout/docs/guide";
import { site } from "@/lib/site";

// Targets "chatgpt crm" (50/mo, 90 in Oct) (DataForSEO, US, Dec 2026; polynode-co/meerko#227). The ChatGPT version of
// /guides/claude-crm: this one leads with what ChatGPT's memory keeps and what it doesn't. OpenAI's, HubSpot's and Attio's
// facts are from their own pages, checked 28 Dec 2026.
export const metadata: Metadata = {
  title: "ChatGPT CRM: Run Your Outbound Pipeline from ChatGPT, Synced to HubSpot or Attio | Meerko",
  description:
    "Can ChatGPT be your CRM? What its memory keeps and what it can miss, how the HubSpot and Attio plugins work, and how to keep an outbound pipeline you run from ChatGPT.",
  alternates: { canonical: "/guides/chatgpt-crm" },
};

const S = {
  memory: { label: "OpenAI Help: Memory in ChatGPT", url: "https://help.openai.com/en/articles/8590148-memory-faq" },
  hubspot: { label: "HubSpot: HubSpot connector for ChatGPT", url: "https://www.hubspot.com/chatgpt" },
  attio: { label: "Attio docs: Attio MCP", url: "https://docs.attio.com/mcp/overview" },
} satisfies Record<string, Source>;
const sources: Source[] = Object.values(S);
const Cite = citer(sources);

const link = "text-accent hover:underline";

const state: [question: string, chat: string, meerko: string][] = [
  [
    "Who have I contacted?",
    "Only what you told it or pasted in, if it recalls it.",
    "Every lead is a row with a stage. A lead already in a sequence isn't enrolled in it twice.",
  ],
  [
    "Who replied?",
    "It can't tell from the chat: replies arrive in your inbox.",
    "Your mailbox is checked every minute on Meerko Cloud, even with ChatGPT closed. A reply moves the lead to replied.",
  ],
  [
    "Who is due a follow-up?",
    "You have to remember to ask, and give it the dates.",
    "Follow-ups go out on the sequence's schedule, and stop when someone replies, bounces or unsubscribes.",
  ],
  [
    "Where does each deal stand?",
    "A summary of what was said, not a record you can filter.",
    "Stages: new, contacted, replied, meeting, won, lost. The first three are automatic; you or ChatGPT set the rest.",
  ],
];

const prompts: [title: string, prompt: string][] = [
  ["Check the pipeline", "@Meerko show my pipeline: who replied this week, who booked a meeting, and what's waiting on me?"],
  ["Work the replies", "Go through new replies, label each one and draft answers for the interested ones. I'll approve them."],
  ["Move a lead", "Lucía booked a call for Thursday. Move her to meeting."],
  ["Sync to the CRM", "Push the leads in my \"First customers\" table that fit 70+ to my CRM."],
];

export default function Page() {
  return (
    <GuideShell
      slug="chatgpt-crm"
      updated={{ label: "28 Dec 2026", iso: "2026-12-28" }}
      eyebrow="Guide · AI agents"
      h1="ChatGPT CRM: run your outbound pipeline from ChatGPT, synced to HubSpot or Attio"
      description={metadata.description as string}
      lead={
        <p>
          Can you use ChatGPT as a CRM? Not on its own: it can remember things about you and your chats, but it doesn&apos;t keep a
          reliable record of every contact, reply and follow-up. A ChatGPT CRM works when the records live in a connected tool and ChatGPT
          is how you read and update them. If you already have a CRM, connect HubSpot or Attio. If you&apos;re a founder running outbound,
          connect Meerko: it keeps the pipeline, sends from your own inbox, watches for replies, and syncs the people you email to HubSpot
          or Attio.
        </p>
      }
      toc={[
        ["memory", "What a chat forgets"],
        ["existing", "ChatGPT with HubSpot or Attio"],
        ["outbound", "An outbound pipeline in ChatGPT"],
        ["sync", "Syncing to HubSpot or Attio"],
        ["setup", "How to set it up"],
      ]}
      sources={sources}
      faq={[
        [
          "Can ChatGPT be used as a CRM?",
          "Not by itself. ChatGPT's memory can carry details between chats, but OpenAI says it doesn't retain every detail from every conversation, so it isn't a contact database. Connected to a CRM such as HubSpot or Attio, or to an outbound tool such as Meerko, ChatGPT can read and update records kept there.",
        ],
        [
          "Does ChatGPT integrate with HubSpot?",
          "Yes. HubSpot has a connector for ChatGPT that reads contacts, deals, tickets and engagement history, and creates or updates records. HubSpot says ChatGPT shows the proposed change first, so you can confirm it, and that the connector is free to install on every HubSpot plan.",
        ],
        [
          "Does ChatGPT integrate with Attio?",
          "Yes. In ChatGPT, open Apps, search for Attio and connect it with your Attio account. Attio says it can search, read, create and update records, and that write operations ask for confirmation.",
        ],
        [
          "Can I keep my contacts in a spreadsheet and upload it to ChatGPT?",
          "You can, and it's fine for a one-off question about a list. The file doesn't know who you emailed afterwards or who replied, so someone has to keep it up to date. In Meerko you can import the CSV once, and the stages for the people you email from it update as you send and as they reply.",
        ],
        [
          "Does Meerko read my HubSpot or Attio data?",
          "No. Meerko's sync is one way: it writes contacts, matched by email, and never reads or deletes what's in your CRM. To have ChatGPT read your CRM too, connect HubSpot or Attio in ChatGPT alongside Meerko.",
        ],
        [
          "Is Meerko a full CRM?",
          "No. It keeps a stage for each outbound lead and the replies, which is often enough to start. It has no deal amounts, forecasts or support tickets; for those, use a CRM and let Meerko sync contacts to it.",
        ],
      ]}
    >
      <H2 id="memory">What a chat forgets</H2>
      <p>
        ChatGPT does have memory. With it on, OpenAI says ChatGPT can remember relevant preferences and details from your chats. It also
        says memory doesn&apos;t retain every detail from every conversation, and that what&apos;s available varies by plan, region and
        workspace settings.<Cite s={S.memory} /> That suits your tone or who you sell to. A pipeline needs the opposite: every person,
        every time, with nothing missing. Here is what that means for outbound:
      </p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[520px] text-left text-[15px]">
          <thead className="bg-raised font-mono text-xs tracking-[0.08em] text-muted uppercase">
            <tr>
              <th className="px-4 py-3 font-normal">Question</th>
              <th className="px-4 py-3 font-normal">ChatGPT with nothing connected</th>
              <th className="px-4 py-3 font-normal">ChatGPT with Meerko</th>
            </tr>
          </thead>
          <tbody>
            {state.map(([question, chat, meerko]) => (
              <tr key={question} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-3.5 font-semibold text-fg">{question}</th>
                <td className="px-4 py-3.5">{chat}</td>
                <td className="px-4 py-3.5">{meerko}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <H2 id="existing">ChatGPT with HubSpot or Attio</H2>
      <p>If your customer records already live in a CRM, connect it to ChatGPT and keep it as the place where the data lives.</p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          <strong className="text-fg">HubSpot.</strong> Its connector for ChatGPT reads contacts, deals, tickets, campaigns and engagement
          history, creates and updates records, and logs calls, meetings, tasks and notes, with each user&apos;s own HubSpot permissions.
          ChatGPT shows a proposed change first so you can confirm it. A Super Admin, or a user with App Marketplace permissions, installs
          it first.<Cite s={S.hubspot} /> More in the <a href="/guides/hubspot-mcp" className={link}>HubSpot MCP guide</a>.
        </li>
        <li>
          <strong className="text-fg">Attio.</strong> In ChatGPT, open Apps, search for Attio, connect it and sign in. It searches, reads,
          creates and updates records, and works with lists, notes and tasks; write operations ask for confirmation.
          <Cite s={S.attio} /> More in the <a href="/guides/attio-mcp" className={link}>Attio MCP guide</a>.
        </li>
      </ul>
      <p>
        Both work on the records you already have. To find new leads, send them a sequence and notice who answers, add an outbound tool next
        to the CRM.
      </p>

      <H2 id="outbound">An outbound pipeline in ChatGPT</H2>
      <p>
        With Meerko connected, the state lives in Meerko and ChatGPT works on it, so a new conversation starts from the same pipeline as the
        last one. A lead becomes contacted when the first email goes out and replied when they answer. Those moves only go forward, so a
        late reply never pulls a won lead back. In a new conversation, type <code className="font-mono text-fg">@</code>, pick Meerko and
        ask:
      </p>
      {prompts.map(([title, prompt]) => (
        <Sample key={title} title={title}>
          {`› ${prompt}`}
        </Sample>
      ))}
      <p>
        Sequences start and replies go out only after you approve them. How stages move, and how to change them yourself, is in{" "}
        <a href="/docs/pipeline" className={link}>Pipeline</a>.
      </p>

      <H2 id="sync">Syncing to HubSpot or Attio</H2>
      <p>Connect one CRM per workspace in Meerko, and it keeps that CRM updated with the people you email:</p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>A lead goes to your CRM within a minute or two of Meerko emailing it, and again whenever its stage changes.</li>
        <li>Contacts are matched by email, so an existing contact is updated, not duplicated. Empty cells never overwrite your CRM.</li>
        <li>HubSpot gets the stage as Lead status. Attio has no standard field for it, so stages stay in Meerko.</li>
        <li>It&apos;s one way: Meerko writes contacts and never reads or deletes your CRM data.</li>
      </ul>
      <p>
        Leads you haven&apos;t emailed yet go over when you ask ChatGPT to sync their table. The scopes and the full field list are in{" "}
        <a href="/docs/crm" className={link}>HubSpot and Attio sync</a>.
      </p>
      <Callout>
        <p>
          Add the HubSpot service key or Attio API key in Meerko&apos;s dashboard, under Connections, never in a chat. Meerko stores it
          encrypted, so it doesn&apos;t pass through ChatGPT.
        </p>
      </Callout>

      <H2 id="setup">How to set it up</H2>
      <ol className="flex list-decimal flex-col gap-1.5 pl-6">
        <li>
          <a href={site.signupUrl} className={link}>Sign up</a> with Google. The Free plan has 200 credits and one mailbox.
        </li>
        <li>
          Add Meerko from <ListingA client="chatgpt">its listing in ChatGPT&apos;s plugin directory</ListingA> (
          <a href="/docs/chatgpt" className={link}>ChatGPT setup</a>).
        </li>
        <li>
          Connect the mailbox you send from (<a href="/docs/mailboxes" className={link}>Mailboxes</a>) and, if you use one, HubSpot or
          Attio in Connections → CRM.
        </li>
        <li>Import a CSV of the people you already know, or ask ChatGPT to find leads, then ask for a sequence.</li>
      </ol>
      <p>
        What ChatGPT can do once it&apos;s connected is on <a href="/chatgpt" className={link}>ChatGPT for sales</a>, and how plugins and
        custom MCP servers work is in <a href="/guides/chatgpt-for-sales" className={link}>ChatGPT connectors</a>. Using Claude instead?
        See <a href="/guides/claude-crm" className={link}>Claude as a CRM</a>.
      </p>
    </GuideShell>
  );
}
