import type { Metadata } from "next";
import { Callout, citer, GuideShell, H2, Sample } from "@/components/lookout/docs/guide";
import type { Source } from "@/components/lookout/docs/guide";
import { OFFICIAL_LISTINGS } from "@/lib/official-listings";
import { mcpUrl } from "@/lib/meerko";
import { site } from "@/lib/site";

// Targets "can chatgpt send emails" (polynode-co/meerko#63) and "chatgpt gmail" (polynode-co/meerko#177). The sending
// feature is from OpenAI's release notes (entry of 8 Jun 2026, checked 25 Nov 2026); the Gmail plugin page and the
// connected-apps article were checked 14 Dec 2026; the custom MCP steps reuse the source cited by /guides/chatgpt-for-sales.
export const metadata: Metadata = {
  title: "Can ChatGPT Send Emails? ChatGPT with Gmail, Explained | Meerko",
  description:
    "Can ChatGPT send emails? Yes: connect Gmail or Outlook and it sends one email at a time from the chat. What ChatGPT's Gmail app does and doesn't do, and how to send follow-ups from Gmail with Meerko.",
  alternates: { canonical: "/guides/can-chatgpt-send-emails" },
};

const S = {
  releaseNotes: { label: "OpenAI Help Center: ChatGPT release notes", url: "https://help.openai.com/en/articles/6825453-chatgpt-release-notes" },
  gmailPlugin: { label: "OpenAI: Gmail plugin for ChatGPT", url: "https://openai.com/business/plugins/gmail/" },
  connectedApps: { label: "OpenAI Help Center: Connected apps in ChatGPT", url: "https://help.openai.com/en/articles/11487775-connected-apps-in-chatgpt" },
  connect: { label: "OpenAI Apps SDK: Connect from ChatGPT", url: "https://developers.openai.com/apps-sdk/deploy/connect-chatgpt" },
  fullDocs: { label: "OpenAI developer docs: Plugins, full reference", url: "https://developers.openai.com/plugins/llms-full.txt" },
} satisfies Record<string, Source>;
const sources: Source[] = Object.values(S);
const Cite = citer(sources);

const link = "text-accent hover:underline";

export default function Page() {
  return (
    <GuideShell
      slug="can-chatgpt-send-emails"
      eyebrow="Guide · AI agents"
      h1="Can ChatGPT send emails? ChatGPT with Gmail, explained"
      description={metadata.description as string}
      updated={{ label: "14 Dec 2026", iso: "2026-12-14" }}
      lead={
        <p>
          Can ChatGPT send emails? Yes, once you connect Gmail or Outlook: ChatGPT drafts the email in the chat and you choose to send it,
          on the web, on Plus, Pro, Business and Enterprise plans. Without a connected mailbox it only writes the email for you to send.
          It sends while you chat; for a sequence that follows up on its own and stops when someone replies, add an outbound tool such as
          Meerko.
        </p>
      }
      toc={[
        ["answer", "What ChatGPT can and can't do with email"],
        ["gmail-outlook", "Sending from Gmail or Outlook in ChatGPT"],
        ["chatgpt-gmail", "ChatGPT with Gmail: what the Gmail app does and doesn't do"],
        ["gmail-meerko", "Send and follow up from Gmail with Meerko's ChatGPT app"],
        ["how-to", "How to send sequences from ChatGPT or Claude with Meerko"],
        ["approval", "Confirming what gets sent"],
      ]}
      sources={sources}
      faq={[
        [
          "Can ChatGPT send emails without connecting a mailbox?",
          "No. Without Gmail, Outlook or another tool that reaches a mailbox, ChatGPT can write the email for you to copy, but it can't send it.",
        ],
        [
          "Which ChatGPT plans can send emails?",
          "OpenAI's release notes say sending is available on the web for Plus, Pro, Business and Enterprise users who have connected Gmail or Outlook.",
        ],
        [
          "Can ChatGPT send follow-up emails automatically?",
          "Not with the Gmail or Outlook connection alone: ChatGPT drafts an email and you choose to send it, in the conversation. Follow-ups that go out days later and stop when someone replies need a server that keeps running after the chat closes, which is what Meerko does.",
        ],
        [
          "Can ChatGPT read my Gmail?",
          "Yes, once you connect Gmail. OpenAI describes the Gmail app as reviewing your conversations to prepare replies, recap recent exchanges and highlight action items. Availability depends on your plan and, on a work account, your workspace's settings.",
        ],
        [
          "Can ChatGPT send emails from Gmail?",
          "Yes. With Gmail connected, ChatGPT drafts an email in the chat and you choose to send it. OpenAI's release notes say this works on the web for Plus, Pro, Business and Enterprise plans.",
        ],
        [
          "Can ChatGPT run a cold email sequence from Gmail?",
          "Not with the Gmail app alone, which sends the email you ask for in the conversation. With Meerko's ChatGPT app, ChatGPT writes a sequence and Meerko sends it from your Gmail, with follow-ups in the same thread that stop for anyone who replies.",
        ],
        [
          "Can Claude send emails too?",
          "Through a connector, yes. Our guide on whether Claude can send emails covers Claude's Gmail connector and the same Meerko setup in Claude.",
        ],
        [
          "Does ChatGPT send from my own address?",
          "With Gmail or Outlook connected, ChatGPT sends from that account. With Meerko, emails go out from the Gmail, Outlook or IMAP mailbox you connect to Meerko and sit in its Sent folder like any other email.",
        ],
      ]}
    >
      <H2 id="answer">What ChatGPT can and can&apos;t do with email</H2>
      <p>What ChatGPT can do with email depends on what you&apos;ve connected:</p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          <strong className="text-fg">Nothing connected:</strong> ChatGPT writes the email, you copy and send it.
        </li>
        <li>
          <strong className="text-fg">Gmail or Outlook connected:</strong> ChatGPT drafts an email and you send it from the same
          conversation, one at a time (details below).<Cite s={S.releaseNotes} />
        </li>
        <li>
          <strong className="text-fg">An outbound MCP server such as Meerko:</strong> sequences from your own mailbox, with follow-ups sent
          days later, a daily limit, and replies that stop the sequence.
        </li>
      </ul>
      <p>
        The same question for Claude is answered in <a href="/guides/can-claude-send-emails" className={link}>Can Claude send emails?</a>,
        and every way to give an assistant Gmail access is in the <a href="/guides/gmail-mcp" className={link}>Gmail MCP guide</a>.
      </p>

      <H2 id="gmail-outlook">Sending from Gmail or Outlook in ChatGPT</H2>
      <p>
        OpenAI&apos;s release notes from June 2026 say that if you&apos;ve connected Gmail or Outlook, you can ask ChatGPT to draft and send
        emails from the same conversation: ChatGPT creates a draft, and you choose to send it without leaving ChatGPT. Sending is available
        on the web for users on Plus, Pro, Business and Enterprise plans.<Cite s={S.releaseNotes} />
      </p>
      <p>
        That covers a single email you ask for in a chat. It doesn&apos;t send the next step of a sequence three days later, and it
        doesn&apos;t notice that someone replied after you closed the conversation.
      </p>

      <H2 id="chatgpt-gmail">ChatGPT with Gmail: what the Gmail app does and doesn&apos;t do</H2>
      <p>
        ChatGPT&apos;s own Gmail app connects your inbox to ChatGPT. OpenAI describes it as reviewing your Gmail conversations to prepare
        replies, recap recent exchanges, gather talking points for meetings and highlight action items.<Cite s={S.gmailPlugin} /> Which
        apps you can use depends on your plan, region and, on a work account, your workspace&apos;s settings; some need an admin to set
        them up first.<Cite s={S.connectedApps} />
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          <strong className="text-fg">Reads and summarizes:</strong> ask about a thread, what you should follow up on, or what a customer
          asked for last week.<Cite s={S.gmailPlugin} />
        </li>
        <li>
          <strong className="text-fg">Drafts and sends:</strong> ChatGPT drafts an email in the chat and you choose to send it, on the web on
          Plus, Pro, Business and Enterprise plans.<Cite s={S.releaseNotes} />
        </li>
        <li>
          <strong className="text-fg">Asks before acting:</strong> ChatGPT may ask for approval before it reads information or completes an
          action, and each app&apos;s permissions range from always asking to allowing all actions.<Cite s={S.connectedApps} />
        </li>
        <li>
          <strong className="text-fg">Runs tasks on new mail:</strong> eligible users can create a task in ChatGPT Work that runs when a new
          Gmail message arrives; if an action needs approval, the task pauses until you review it.<Cite s={S.connectedApps} />
        </li>
      </ul>
      <p>
        What OpenAI&apos;s pages don&apos;t describe is outbound: sending the same sequence to a list of people, spacing follow-ups days
        apart, keeping each mailbox under a daily limit, or stopping the follow-ups when someone replies. The Gmail app works one email at a
        time, in the conversation you&apos;re having.
      </p>

      <H2 id="gmail-meerko">Send and follow up from Gmail with Meerko&apos;s ChatGPT app</H2>
      <p>
        Meerko is listed in ChatGPT&apos;s plugin directory. It adds outbound on top of your Gmail: ChatGPT writes the sequence, and Meerko
        sends it from your own Gmail or Google Workspace address and follows up until someone replies, also when ChatGPT is closed.
      </p>
      <ol className="flex list-decimal flex-col gap-1.5 pl-6">
        <li>
          Open <a href={OFFICIAL_LISTINGS.chatgpt} className={link}>Meerko in ChatGPT&apos;s plugin directory</a> and connect it.
        </li>
        <li>
          ChatGPT sends you to Meerko: continue with Google and click Allow. Your Meerko account is made here if you don&apos;t have one.
        </li>
        <li>
          Connect Gmail to Meerko with an app password (Outlook and Microsoft 365 use Sign in with Microsoft). See{" "}
          <a href="/docs/mailboxes" className={link}>Mailboxes</a>.
        </li>
        <li>
          In a new conversation, type <code className="font-mono text-fg">@</code>, pick Meerko and ask for a test email, then a sequence.
        </li>
      </ol>
      <Sample title="From Gmail, with follow-ups">
        {"› @Meerko connect my Gmail. Then write a 3-step sequence for my Fintech CTOs table, with follow-ups after 3 and 7 days, and show me a preview before anything is sent."}
      </Sample>
      <p>
        Follow-ups go out in the same Gmail thread, inside the mailbox&apos;s daily limit (50 by default), and stop for anyone who replies
        or unsubscribes. Replies land in your Gmail inbox as usual, and Meerko drafts answers for you to approve. Gmail&apos;s own sending
        caps are in <a href="/guides/gmail-sending-limits" className={link}>Gmail sending limits</a>, and every other way to give an
        assistant Gmail is in the <a href="/guides/gmail-mcp" className={link}>Gmail MCP guide</a>.
      </p>

      <H2 id="how-to">How to send sequences from ChatGPT or Claude with Meerko</H2>
      <p>
        Meerko is an open-source outbound agent that runs as an MCP server. It sends from your own mailbox and keeps working when the chat
        is closed. The setup takes four steps:
      </p>
      <ol className="flex list-decimal flex-col gap-1.5 pl-6">
        <li>
          <a href={site.signupUrl} className={link}>Create a Meerko account</a> (Meerko Cloud starts with 200 free credits), or{" "}
          <a href="/docs/self-hosting" className={link}>self-host it</a>.
        </li>
        <li>
          Add Meerko to your assistant. In ChatGPT, open it from the plugin directory as above, or go to <strong className="text-fg">ChatGPT Plugins</strong>, select the plus button,
          then <strong className="text-fg">Add custom MCP server</strong>, paste the URL below and choose OAuth.
          <Cite s={S.connect} /> In Claude, add it as a custom connector. Full steps:{" "}
          <a href="/docs/chatgpt" className={link}>ChatGPT setup</a> and <a href="/docs/claude" className={link}>Claude setup</a>.
        </li>
        <li>
          Connect your mailbox. Gmail and Google Workspace connect with an app password, Outlook and Microsoft 365 with Sign in with
          Microsoft, and other providers over IMAP and SMTP. See <a href="/docs/mailboxes" className={link}>Mailboxes</a>.
        </li>
        <li>
          In a new conversation, type <code className="font-mono text-fg">@</code>, pick Meerko and ask in plain language, as in the
          prompts below.
        </li>
      </ol>
      <Sample title="Server URL">{mcpUrl()}</Sample>
      <Sample title="Send yourself a test first">
        {"› @Meerko connect my Gmail, then send me a test email so I can see how it looks."}
      </Sample>
      <Sample title="Then a sequence">
        {"› Write a 3-step sequence for my Fintech CTOs table: a short first email, a follow-up after 3 days and a last one after 7. Show me a preview and don't start it yet."}
      </Sample>
      <p>
        Once you start the sequence, Meerko sends each step within the daily limit of each mailbox (50 by default, with a ramp for new
        inboxes), checks for replies every minute on Meerko Cloud, and stops the sequence for anyone who replies or unsubscribes. How
        sequences work is in <a href="/docs/sequences" className={link}>Sequences</a>; for the setup on one page, see{" "}
        <a href="/chatgpt" className={link}>ChatGPT for sales</a> or <a href="/claude" className={link}>Claude for sales</a>. Writing the
        follow-ups themselves is covered in <a href="/guides/cold-email-follow-up" className={link}>how to follow up on a cold email</a>.
      </p>

      <H2 id="approval">Confirming what gets sent</H2>
      <p>
        MCP tools carry hints that tell ChatGPT what they do. OpenAI defines <code className="font-mono text-fg">destructiveHint</code> as
        true when a tool can cause outcomes that are hard to reverse, and ChatGPT uses these hints to decide when to ask for confirmation.
        <Cite s={S.fullDocs} />
      </p>
      <Callout>
        <p>
          Meerko marks the three tools that send real email (<code className="font-mono text-fg">send_test_email</code>,{" "}
          <code className="font-mono text-fg">start_sequence</code> and <code className="font-mono text-fg">approve_emails</code>) as
          destructive, so ChatGPT and Claude ask before running them. Reply drafts wait for your approval: nothing is answered on its own.
        </p>
      </Callout>
    </GuideShell>
  );
}
