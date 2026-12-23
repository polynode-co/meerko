import type { Metadata } from "next";
import { AddMeerko, Callout, citer, GuideShell, H2, Sample } from "@/components/lookout/docs/guide";
import type { Source } from "@/components/lookout/docs/guide";
import { mcpUrl } from "@/lib/meerko";
import { site } from "@/lib/site";

// Targets "can claude send emails" (polynode-co/meerko#62) and "claude email" (polynode-co/meerko#174). Claims about Claude's
// Gmail and Microsoft 365 connectors cite Anthropic's own pages, read on 14 Dec 2026; ChatGPT claims reuse the sources cited by
// /guides/chatgpt-for-sales.
const UPDATED = { label: "14 Dec 2026", iso: "2026-12-14" };

export const metadata: Metadata = {
  title: "Claude Email: Can Claude Send Emails from Gmail or Outlook? | Meerko",
  description:
    "Can Claude send emails? Yes, through a connector. How email with Claude works: sending, reading and following up, and how to connect Gmail or Outlook to Claude.",
  alternates: { canonical: "/guides/can-claude-send-emails" },
};

const S = {
  claudeHelp: { label: "Claude Help: Use Google Workspace connectors", url: "https://support.claude.com/en/articles/10166901-use-google-workspace-connectors" },
  claudeDocs: { label: "Claude docs: Gmail connector", url: "https://claude.com/docs/connectors/google/gmail" },
  claudeM365: {
    label: "Claude Help: Enable and use the Microsoft 365 connector",
    url: "https://support.claude.com/en/articles/12542951-enable-and-use-the-microsoft-365-connector",
  },
  customConnectors: {
    label: "Claude Help: Getting started with custom connectors using remote MCP",
    url: "https://support.claude.com/en/articles/11175166-getting-started-with-custom-connectors-using-remote-mcp",
  },
} satisfies Record<string, Source>;
const sources: Source[] = Object.values(S);
const Cite = citer(sources);

const link = "text-accent hover:underline";

export default function Page() {
  return (
    <GuideShell
      slug="can-claude-send-emails"
      eyebrow="Guide · AI agents"
      h1="Can Claude send emails? Email with Claude, from Gmail or Outlook"
      description={metadata.description as string}
      updated={UPDATED}
      lead={
        <p>
          Can Claude send emails? Not on its own: in a plain chat Claude writes the email, and you send it. It can send once you add a
          connector that has a sending tool, such as Claude&apos;s Gmail connector, which asks for your approval before each send by
          default outside Auto mode. To send a sequence that follows up on its own and stops when someone replies, connect an outbound
          tool such as Meerko to Claude or ChatGPT.
        </p>
      }
      toc={[
        ["answer", "What Claude can and can't do with email"],
        ["email", "Email with Claude: send, read and follow up"],
        ["connect", "How to connect Gmail or Outlook to Claude"],
        ["gmail", "Claude's Gmail connector"],
        ["how-to", "How to send email from Claude or ChatGPT with Meerko"],
        ["approval", "Approving what gets sent"],
      ]}
      sources={sources}
      faq={[
        [
          "Can Claude send emails without a connector?",
          "No. Without a connector Claude has no tool that reaches a mailbox, so it can draft the email for you to copy, but it can't send it.",
        ],
        [
          "Can Claude send emails from Gmail?",
          "Yes. Claude's Gmail connector can send, reply to and forward email, and outside Auto mode it asks for your approval before each by default. It's available on every Claude plan; on Team and Enterprise an Owner enables it first.",
        ],
        [
          "Can Claude read my email?",
          "Yes, once you connect Gmail or Microsoft 365. Claude searches and reads only the mail your own account can already reach.",
        ],
        [
          "Can I connect Outlook to Claude?",
          "Yes, with Claude's Microsoft 365 connector, on every Claude plan. It's read-only by default: Claude sends Outlook email only if your organization turns on the connector's write tools.",
        ],
        [
          "Can Claude send follow-up emails automatically?",
          "Not with a mail connector alone: it gives Claude tools to send, but nothing that remembers which step each person is on, stops when someone replies, or holds to a daily limit. Sequences that do that need a server that keeps running after the chat closes, which is what Meerko does.",
        ],
        [
          "Can ChatGPT send emails the same way?",
          "Yes. ChatGPT can send single emails from a connected Gmail or Outlook, and runs Meerko sequences through the Meerko plugin from ChatGPT's plugin directory. Our guide on whether ChatGPT can send emails has the details.",
        ],
        [
          "Does Claude send from my own address?",
          "With Meerko, yes. Emails go out from the Gmail, Outlook or IMAP mailbox you connect and sit in its Sent folder like any other email.",
        ],
      ]}
    >
      <H2 id="answer">What Claude can and can&apos;t do with email</H2>
      <p>
        Claude uses the tools of the connectors you add: remote MCP servers that give it actions such as &quot;search email&quot; or
        &quot;send a sequence&quot;.<Cite s={S.customConnectors} /> Without one, it can write a subject line, a first email or a reply,
        but sending is up to you. With a connector, what it can do depends on that connector&apos;s tools:
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          <strong className="text-fg">No connector:</strong> Claude drafts, you copy and send.
        </li>
        <li>
          <strong className="text-fg">Claude&apos;s Gmail connector:</strong> one email at a time from your Gmail, while you&apos;re in
          the chat (details below).
        </li>
        <li>
          <strong className="text-fg">An outbound connector such as Meerko:</strong> sequences from your own mailbox, with follow-ups
          sent days later, a daily limit, and replies that stop the sequence.
        </li>
      </ul>
      <p>
        For every way to give an assistant Gmail access, including Google&apos;s own Gmail MCP server, see the{" "}
        <a href="/guides/gmail-mcp" className={link}>Gmail MCP guide</a>.
      </p>

      <H2 id="email">Email with Claude: send, read and follow up</H2>
      <p>
        &quot;Claude email&quot; covers three different jobs, and each needs something different:
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          <strong className="text-fg">Sending:</strong> Claude drafts in any chat. To send, it needs a connector with a send tool: the
          Gmail connector has one, and the Microsoft 365 connector has one once your organization turns on its write tools.
          <Cite s={S.claudeDocs} />
          <Cite s={S.claudeM365} />
        </li>
        <li>
          <strong className="text-fg">Reading:</strong> with Gmail or Microsoft 365 connected, Claude searches your mail and answers
          questions from what it finds, such as what a customer said about a deadline. It sees only the mail your own account can
          reach.<Cite s={S.claudeDocs} />
          <Cite s={S.claudeM365} />
        </li>
        <li>
          <strong className="text-fg">Following up:</strong> a mail connector gives Claude tools, not a sequence. Nothing in it remembers
          which step each person is on, sends the next one days later, stops when someone replies, or holds to a daily limit. That takes an
          outbound tool connected to Claude, such as Meerko (<a href="#how-to" className={link}>below</a>).
        </li>
      </ul>
      <H2 id="connect">How to connect Gmail or Outlook to Claude</H2>
      <p>
        <strong className="text-fg">Gmail:</strong> open the Connectors directory in Claude, select Gmail, then connect and sign in to
        Google. It&apos;s available on every Claude plan; on Team and Enterprise plans it appears only after an Owner or Primary Owner
        enables it.<Cite s={S.claudeDocs} />
      </p>
      <p>
        <strong className="text-fg">Outlook:</strong> Claude&apos;s Microsoft 365 connector is also on every plan and covers Outlook mail
        and calendar, Teams, SharePoint and OneDrive. It&apos;s read-only by default. For work and school accounts an organization owner
        enables it and a Microsoft Entra administrator consents once for the tenant; personal Microsoft accounts need no admin setup and
        aren&apos;t shown on Team and Enterprise plans.<Cite s={S.claudeM365} /> More in the{" "}
        <a href="/guides/outlook-mcp" className={link}>Outlook MCP guide</a>.
      </p>
      <p>
        Meerko connects either mailbox the other way round: you connect Gmail, Outlook or any IMAP mailbox to Meerko, and Claude sends
        through Meerko. You don&apos;t need Claude&apos;s own mail connectors for that.
      </p>

      <H2 id="gmail">Claude&apos;s Gmail connector</H2>
      <p>
        Anthropic&apos;s help center lists what Claude can do with Gmail: search and read email, draft messages, send, reply and forward,
        open attachments up to about 12 MB, manage labels and threads, and list your drafts. Outside Auto mode, Claude asks for your
        approval before each send, reply or forward by default; in Auto mode these can run without asking unless an automated check
        flags them as risky or your organization requires approval.<Cite s={S.claudeHelp} />
      </p>
      <p>
        Anthropic&apos;s connector docs page lists the same sending tools, plus moving email to Trash and marking it as spam.
        <Cite s={S.claudeDocs} /> On Team and Enterprise plans an Owner enables the connector first, and decides whether members may let
        sends run without asking each time.<Cite s={S.claudeHelp} />
      </p>
      <p>
        The Gmail connector sends one email at a time when Claude decides to. It doesn&apos;t keep a sequence, so it won&apos;t send the
        next step three days later on its own, or stop it for someone who replied.
      </p>

      <H2 id="how-to">How to send email from Claude or ChatGPT with Meerko</H2>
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
          <AddMeerko />{" "}
          For what ChatGPT sends without Meerko, see <a href="/guides/can-chatgpt-send-emails" className={link}>Can ChatGPT send emails?</a>
        </li>
        <li>
          Connect your mailbox. Gmail and Google Workspace connect with an app password, Outlook and Microsoft 365 with Sign in with
          Microsoft, and other providers over IMAP and SMTP. See <a href="/docs/mailboxes" className={link}>Mailboxes</a>.
        </li>
        <li>Ask in plain language, as in the prompts below.</li>
      </ol>
      <Sample title="Server URL">{mcpUrl()}</Sample>
      <Sample title="Send yourself a test first">
        {"› Connect my Gmail to Meerko, then send me a test email so I can see how it looks."}
      </Sample>
      <Sample title="Then a sequence">
        {"› Write a 3-step sequence for my Fintech CTOs table: a short first email, a follow-up after 3 days and a last one after 7. Show me a preview and don't start it yet."}
      </Sample>
      <p>
        Once you start the sequence, Meerko sends each step within the daily limit of each mailbox (50 by default, with a ramp for new
        inboxes), checks for replies every minute on Meerko Cloud, and stops the sequence for anyone who replies or unsubscribes. How
        sequences work is in <a href="/docs/sequences" className={link}>Sequences</a>; for the setup in Claude on one page, see{" "}
        <a href="/claude" className={link}>Claude for sales</a> or <a href="/chatgpt" className={link}>ChatGPT for sales</a>. Writing the
        follow-ups themselves is covered in <a href="/guides/cold-email-follow-up" className={link}>how to follow up on a cold email</a>.
      </p>

      <H2 id="approval">Approving what gets sent</H2>
      <p>
        Anthropic advises reading tool approval requests carefully and choosing &quot;Allow always&quot; only for tools you trust to run
        unsupervised.<Cite s={S.customConnectors} />
      </p>
      <Callout>
        <p>
          Meerko marks the three tools that send real email (<code className="font-mono text-fg">send_test_email</code>,{" "}
          <code className="font-mono text-fg">start_sequence</code> and <code className="font-mono text-fg">approve_emails</code>) as
          destructive, so Claude and ChatGPT ask before running them. Reply drafts wait for your approval: nothing is answered on its own.
        </p>
      </Callout>
    </GuideShell>
  );
}
