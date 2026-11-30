import type { Metadata } from "next";
import { Callout, citer, GuideShell, H2, Sample } from "@/components/lookout/docs/guide";
import type { Source } from "@/components/lookout/docs/guide";
import { mcpUrl } from "@/lib/meerko";
import { site } from "@/lib/site";

// Targets "outlook mcp" (polynode-co/meerko#98). Claims about other products cite their own pages, read on 30 Nov 2026; Meerko
// facts match docs/mailboxes and packages/core/src/mail/outlook.ts (Microsoft Graph, delegated Mail.Send and Mail.Read).
export const metadata: Metadata = {
  title: "Outlook MCP: Send and Track Email from Claude | Meerko",
  description:
    "Outlook MCP options compared: Claude's Microsoft 365 connector, ChatGPT, Microsoft's Mail MCP server, community servers and Meerko, and what each can send.",
  alternates: { canonical: "/guides/outlook-mcp" },
};

const S = {
  claudeM365: {
    label: "Claude Help: Enable and use the Microsoft 365 connector",
    url: "https://support.claude.com/en/articles/12542951-enable-and-use-the-microsoft-365-connector",
  },
  msMail: { label: "Microsoft Learn: Mail reference (preview)", url: "https://learn.microsoft.com/en-us/microsoft-agent-365/mcp-server-reference/mail" },
  msOverview: { label: "Microsoft Learn: Work IQ MCP overview", url: "https://learn.microsoft.com/microsoft-agent-365/tooling-servers-overview" },
  openaiNotes: { label: "OpenAI Help Center: ChatGPT release notes", url: "https://help.openai.com/en/articles/6825453-chatgpt-release-notes" },
  softeria: { label: "GitHub: softeria/ms-365-mcp-server", url: "https://github.com/softeria/ms-365-mcp-server" },
} satisfies Record<string, Source>;
const sources: Source[] = Object.values(S);
const Cite = citer(sources);

const link = "text-accent hover:underline";

const rows: [option: string, runs: string, send: string, followUp: string][] = [
  ["Claude's Microsoft 365 connector", "In Claude", "Only if your organization turns on write tools", "No"],
  ["ChatGPT with Outlook connected", "In ChatGPT", "Yes, one email at a time from the chat", "No"],
  ["Microsoft's Mail MCP server (preview)", "Your Microsoft 365 tenant", "Yes", "No"],
  ["Community server (Softeria)", "On your machine", "Yes", "No"],
  ["Meerko", "Meerko Cloud or self-hosted", "Sequences, within daily limits", "Yes, until someone replies"],
];

export default function Page() {
  return (
    <GuideShell
      slug="outlook-mcp"
      eyebrow="Guide · AI agents"
      h1="Outlook MCP: send and track email from Claude with your own Outlook mailbox"
      description={metadata.description as string}
      lead={
        <p>
          An Outlook MCP server lets Claude, ChatGPT or another assistant read, search or send email from your Outlook mailbox. Claude has a
          Microsoft 365 connector, ChatGPT can send from a connected Outlook, Microsoft hosts a Mail MCP server for its own agent tools, and
          community servers run locally. None of them send follow-ups on a schedule or watch for replies after the chat closes; that takes a
          sending engine such as Meerko.
        </p>
      }
      toc={[
        ["compare", "What each option can do"],
        ["claude", "Claude's Microsoft 365 connector"],
        ["chatgpt", "ChatGPT with Outlook"],
        ["microsoft", "Microsoft's Mail MCP server"],
        ["community", "Community servers"],
        ["meerko", "Meerko: sequences from your Outlook"],
        ["how-to", "How to set it up from Claude or ChatGPT"],
      ]}
      sources={sources}
      faq={[
        [
          "Is there an official Outlook MCP server?",
          "Microsoft hosts a Mail MCP server, in preview, with tools to search, draft, send and reply. Its docs mark it as kept for backward compatibility and point new projects to Work IQ MCP, and availability depends on your tenant, licensing and admin approval.",
        ],
        [
          "Can Claude send email from Outlook?",
          "Through the Microsoft 365 connector, only if your organization turns on its write tools: it's read-only by default. With write tools on, Claude can send email and manage drafts, but not messages with attachments.",
        ],
        [
          "Does it work with a personal Outlook.com account?",
          "Claude's Microsoft 365 connector accepts personal Microsoft accounts on individual plans; they aren't shown on Team and Enterprise plans. Meerko connects work, school and personal Microsoft accounts the same way, with Sign in with Microsoft.",
        ],
        [
          "Can an assistant send follow-ups through an Outlook MCP server?",
          "Not with a plain mail connector: the assistant sends only while you're chatting with it. Follow-ups that go out days later, stop on a reply and respect a daily limit need a server that runs on its own, which is what Meerko does.",
        ],
        [
          "What does Meerko get access to in my Outlook?",
          "Permission to send email as you and to read your mail, which it uses to spot replies. It only fetches in full the messages in threads it started or from people in your sequences; other mail is never stored or marked read. Remove its access any time from your Microsoft account.",
        ],
      ]}
    >
      <H2 id="compare">What each option can do</H2>
      <p>&quot;Follow up&quot; means sending the next step days later on its own, without an open chat.</p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[640px] text-left text-[15px]">
          <thead className="bg-raised font-mono text-xs tracking-[0.08em] text-muted uppercase">
            <tr>
              <th className="px-4 py-3 font-normal">Option</th>
              <th className="px-4 py-3 font-normal">Runs</th>
              <th className="px-4 py-3 font-normal">Send</th>
              <th className="px-4 py-3 font-normal">Follow up</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([option, runs, send, followUp]) => (
              <tr key={option} className="border-t border-line align-top">
                <th scope="row" className="px-4 py-3.5 font-semibold text-fg">{option}</th>
                <td className="px-4 py-3.5">{runs}</td>
                <td className="px-4 py-3.5">{send}</td>
                <td className="px-4 py-3.5">{followUp}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <H2 id="claude">Claude&apos;s Microsoft 365 connector</H2>
      <p>
        Anthropic&apos;s Microsoft 365 connector is available on all Claude plans. It searches your Outlook mail, including the Archive folder
        and shared mailboxes you can open, along with your calendar, Teams, SharePoint and OneDrive. It reads only what your Microsoft account
        can already reach.<Cite s={S.claudeM365} />
      </p>
      <p>
        It&apos;s read-only by default. Claude sends email or manages drafts only if your organization turns on the connector&apos;s write
        tools, and each can be set to always allow, needs approval, or blocked. Sending, forwarding and drafting don&apos;t accept messages
        with attachments, and emails Claude sends carry a header marking them as sent by an agent.<Cite s={S.claudeM365} />
      </p>
      <p>
        On Team and Enterprise plans an organization owner enables the connector, a Microsoft Entra Global Administrator grants consent
        once for the tenant, and then each member connects their own account. Personal Microsoft accounts need no admin setup, and
        aren&apos;t shown on Team and Enterprise plans.<Cite s={S.claudeM365} /> For Gmail, see{" "}
        <a href="/guides/gmail-mcp" className={link}>Gmail MCP</a>.
      </p>

      <H2 id="chatgpt">ChatGPT with Outlook</H2>
      <p>
        OpenAI&apos;s release notes from June 2026 say that once you&apos;ve connected Gmail or Outlook, ChatGPT can draft an email and send
        it from the conversation when you choose to. Sending is available on the web for Plus, Pro, Business and Enterprise plans.
        <Cite s={S.openaiNotes} /> More in <a href="/guides/can-chatgpt-send-emails" className={link}>Can ChatGPT send emails?</a>
      </p>

      <H2 id="microsoft">Microsoft&apos;s Mail MCP server</H2>
      <p>
        Microsoft documents a Mail MCP server (<code className="font-mono text-fg">mcp_MailTools</code>), in preview, hosted for each
        Microsoft 365 tenant. Its tools create, get, search, update and delete messages, list sent mail, send a new email or a draft, and
        reply or reply all, acting as the signed-in user. Microsoft says these app-specific servers are kept for backward compatibility and
        that new projects should use Work IQ MCP instead.<Cite s={S.msMail} />
      </p>
      <p>
        Work IQ MCP is a single endpoint with generic tools that work across Microsoft 365 data. The clients Microsoft names are Microsoft
        Foundry projects, GitHub Copilot CLI and Copilot Studio agents, and availability depends on your tenant, region, rollout, licensing,
        admin approval and policy.<Cite s={S.msOverview} /> In practice it&apos;s a building block for your IT team&apos;s agents rather
        than something you add to Claude in a few clicks.
      </p>

      <H2 id="community">Community servers</H2>
      <p>
        Softeria&apos;s ms-365-mcp-server is an open-source (MIT) server that runs locally with npx and maps Microsoft Graph endpoints to
        tools, Outlook mail among them. Personal accounts work by default, and work or school accounts need its{" "}
        <code className="font-mono text-fg">--org-mode</code> flag. It signs in with a device code and keeps the token in your
        system&apos;s credential store, and a <code className="font-mono text-fg">--read-only</code> mode leaves out the tools that write.
        <Cite s={S.softeria} /> Its mail tools include <code className="font-mono text-fg">send-mail</code> and{" "}
        <code className="font-mono text-fg">create-draft-email</code>. A local server holds a token to your mailbox on your machine; treat
        it like any software with that access.
      </p>

      <H2 id="meerko">Meerko: sequences from your Outlook</H2>
      <p>
        The options above give your assistant hands on your inbox while you chat. None of them keeps working after you close the chat.
        Meerko is built for that part of outbound:
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          It sends multi-step sequences from your own Outlook or Microsoft 365 mailbox, with a daily limit per mailbox (50 by default) and a
          ramp for new inboxes, from 10 a day up to the limit over 21 days.
        </li>
        <li>Each follow-up replies in the same thread, so it lands in the conversation and in your Sent Items.</li>
        <li>It checks your inbox for replies every minute on Meerko Cloud, labels them and stops the sequence for anyone who replied.</li>
        <li>It drafts answers to replies, and nothing goes out until you approve the draft.</li>
      </ul>
      <p>
        Outlook and Microsoft 365 connect with Sign in with Microsoft: Meerko asks to send email as you and to read your mail, to spot
        replies. Work, school and personal accounts work, and if your company only lets IT approve apps, your admin approves Meerko once for
        everyone. Gmail connects with an app password, and other providers over IMAP and SMTP. Details are in{" "}
        <a href="/docs/mailboxes" className={link}>Mailboxes</a>, and the browser version is{" "}
        <a href="/integrations/outlook" className={link}>Outlook mail merge</a>.
      </p>

      <H2 id="how-to">How to set it up from Claude or ChatGPT</H2>
      <ol className="flex list-decimal flex-col gap-1.5 pl-6">
        <li>
          <a href={site.signupUrl} className={link}>Create a Meerko account</a> (Meerko Cloud starts with 200 free credits), or{" "}
          <a href="/docs/self-hosting" className={link}>self-host it</a>.
        </li>
        <li>
          Add Meerko to your assistant with the server URL below: a custom connector in Claude, a custom MCP server in ChatGPT. Full
          steps:{" "}
          <a href="/docs/claude" className={link}>Claude setup</a> and <a href="/docs/chatgpt" className={link}>ChatGPT setup</a>.
        </li>
        <li>Connect your Outlook mailbox with Sign in with Microsoft, from the chat or in Connections.</li>
        <li>Ask in plain language, as in the prompts below.</li>
      </ol>
      <Sample title="Server URL">{mcpUrl()}</Sample>
      <Sample title="Send yourself a test first">
        {"› Connect my Outlook to Meerko, then send me a test email so I can see how it looks."}
      </Sample>
      <Sample title="Then a sequence, and the replies">
        {"› Write a 3-step sequence for my Fintech CTOs table, show me a preview and don't start it yet. Later: which replies are waiting on me?"}
      </Sample>
      <p>
        How sequences work is in <a href="/docs/sequences" className={link}>Sequences</a>; for the setup in one page, see{" "}
        <a href="/claude" className={link}>Claude for sales</a> or <a href="/chatgpt" className={link}>ChatGPT for sales</a>.
      </p>
      <Callout>
        <p>
          Sending tools are marked destructive, so your assistant asks before starting a sequence, sending a test email or approving a
          reply. You can run Meerko alongside Claude&apos;s Microsoft 365 connector: one reads your inbox in the chat, the other runs the
          sequence.
        </p>
      </Callout>
    </GuideShell>
  );
}
