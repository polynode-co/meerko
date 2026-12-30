import { ShieldCheck } from "lucide-react";
import { CodeBlock } from "@/components/site/code-block";
import { DocsShell, docsMetadata } from "@/components/site/docs-shell";
import { AskAgent, Bullets, C, Callout, Cards, Facts, Fields, H2, L, Tool } from "@/components/site/prose";
import { cardLink, label } from "@/components/site/type";

export const metadata = docsMetadata("sequences", "Cold email sequences from Gmail or Outlook, run by your agent | Meerko docs");

/** Each step: its name, the MCP tool, and the action or view it takes. */
const lifecycle: [string, string, string?][] = [
  ["Draft", "manage_sequence", "create"],
  ["Preview", "list_sequences", "preview"],
  ["Enroll", "enroll_rows"],
  ["Start", "start_sequence"],
  ["Pause", "manage_sequence", "pause"],
];

const steps = [
  "[",
  '  { "subject": "Quick question, {{first_name}}",',
  '    "body": "Hi {{first_name}}, ..." },',
  '  { "delay_days": 3, "body": "One thing I left out: ..." },',
  '  { "delay_days": 4, "body": "I\'ll stop here so I don\'t crowd your inbox." }',
  "]",
];

export default function Page() {
  return (
    <DocsShell
      slug="sequences"
      lead={
        <p>
          A sequence is a series of emails sent from one of your connected mailboxes (Gmail, Outlook or IMAP) to the rows of a table. Step 1 starts the
          thread; each follow-up replies in that same thread, a few days later.
        </p>
      }
      toc={[
        ["lifecycle", "Lifecycle"],
        ["steps", "Steps"],
        ["approve", "Approve, edit or don't send"],
        ["pool", "Sending from several mailboxes"],
        ["when", "When emails go out"],
        ["skipped", "Who gets skipped"],
        ["stops", "When it stops for a lead"],
        ["ask", "Ask your agent"],
      ]}
      tools={["manage_sequence", "list_sequences", "enroll_rows", "start_sequence", "approve_emails", "delete_data"]}
    >
      <Callout icon={ShieldCheck}>
        <p>
          Nothing is sent until the sequence is started. Your agent shows you a preview and the enrollment counts first, and starts only
          after you approve. You can also write one yourself in the dashboard: <L href="/app/sequences/new">Sequences → New sequence</L>,
          then add the people and start it from the sequence&apos;s page.
        </p>
      </Callout>

      <H2 id="lifecycle">Lifecycle</H2>
      <p>
        Every sequence moves through the same five steps. Each one is a single MCP call, so you can drive it by asking your agent or call
        the tools yourself.
      </p>
      <ol className="grid gap-2.5 sm:grid-cols-5 sm:gap-2">
        {lifecycle.map(([stage, tool, detail], i) => (
          <li key={stage} className="min-w-0">
            <a href={`/docs/mcp-tools#${tool}`} className={`${cardLink} flex h-full flex-col gap-1 px-[11px] py-3`}>
              <span className={`${label} text-(--accent-ink)`}>{String(i + 1).padStart(2, "0")}</span>
              <span className="text-[15px] leading-6 font-semibold text-(--ink)">{stage}</span>
              <span className={`${label} leading-[19px] text-(--text-muted)`}>
                {tool}
                {detail && <span className="sm:block"> · {detail}</span>}
              </span>
            </a>
          </li>
        ))}
      </ol>
      <p>
        Once started, <Tool name="list_sequences" /> (<C>view: &quot;stats&quot;</C>) shows emails sent, the reply rate and where every lead is. Pause before changing
        the steps of a running sequence: in the dashboard, <strong className="font-semibold text-(--ink)">Edit emails</strong> on the sequence&apos;s page offers to do it for you.
      </p>

      <H2 id="steps">Steps</H2>
      <p>
        A sequence has 1 to 10 steps. Bodies are plain text, and any <C>{"{{column_key}}"}</C> is filled in from the lead&apos;s row (
        <L href="/docs/tables#variables">columns as variables</L>).
      </p>
      <Fields
        head={["Field", "What it does"]}
        rows={[
          ["subject", "Only on step 1, where it's required. Follow-ups reply in the same thread as “Re: ” plus that subject."],
          ["body", <>Plain text with variables, e.g. <C>{"{{first_name}}"}</C>. An unsubscribe line is added automatically.</>],
          ["delay_days", "Days after the previous step, 0 to 60. Defaults to 3."],
        ]}
      />
      <CodeBlock title="steps.json" lines={steps.map((text) => ({ text }))} code={steps.join("\n")} />

      <H2 id="approve">Approve, edit or don&apos;t send</H2>
      <p>
        By default every email waits for your approval, on the sequence&apos;s page or through your agent (<Tool name="list_sequences" />,{" "}
        <C>view: &quot;pending&quot;</C>). For each one you can:
      </p>
      <Bullets
        items={[
          <><strong className="font-semibold text-(--ink)">Approve</strong> it. It goes when it&apos;s due.</>,
          <><strong className="font-semibold text-(--ink)">Edit</strong> it for that one person. They get the text exactly as you wrote it, plus the unsubscribe line. Later changes to the sequence leave it alone.</>,
          <><strong className="font-semibold text-(--ink)">Don&apos;t send</strong> it. That person gets no more emails from this sequence. You can undo it, and then their email waits for your approval again.</>,
        ]}
      />
      <p>
        An approval is for the email you read. If it reads differently afterwards, because you changed the sequence, someone edited the
        email or the lead&apos;s data changed, it waits for your approval again. Your agent can edit or stop an email with{" "}
        <Tool name="manage_sequence" />, and an edit never approves it.
      </p>

      <H2 id="pool">Sending from several mailboxes</H2>
      <p>
        A sequence sends from a pool of one or more of your mailboxes. Each lead is assigned one mailbox when you enroll them, and every
        step goes out from it, in the same thread. More mailboxes means more emails a day, without pushing any single inbox past a safe
        volume.
      </p>
      <Fields
        head={["Assignment", "How leads are spread"]}
        rows={[
          ["capacity", "The default. Each lead goes to the mailbox with the most room today, so a mailbox still ramping up gets fewer."],
          ["even", "Each mailbox gets the same number of leads."],
        ]}
      />
      <p>
        Mailboxes that need reconnecting get no new leads, and their leads wait while the rest keep sending. Change the pool any time, from
        the sequence&apos;s <strong className="font-semibold text-(--ink)">Edit pool</strong> button or with <Tool name="manage_sequence" /> (<C>action: &quot;update&quot;</C>): leads that
        haven&apos;t been emailed yet move to the new pool. Leads already mid-thread stay on their mailbox, or stop if you removed
        that mailbox from the pool.
      </p>

      <H2 id="when">When emails go out</H2>
      <Facts
        items={[
          ["Send window", "9:00–17:00", <>Monday to Friday, in the recipients&apos; timezone. Set window_start_hour and window_end_hour.</>],
          ["Timezone", "Europe/Madrid", "The default. Pass any IANA timezone, e.g. America/New_York."],
          ["Daily limit", "Per mailbox", <>Each mailbox&apos;s own limit, ramp and spacing apply. <L href="/docs/mailboxes#limits">Mailboxes</L>.</>],
        ]}
      />
      <p>
        Emails due outside the window wait for the next opening and go out spread over its first half hour. Every email carries an
        unsubscribe link and Gmail&apos;s one-click unsubscribe header.
      </p>

      <H2 id="skipped">Who gets skipped</H2>
      <p>
        Enrolling never sends anything. <Tool name="enroll_rows" /> adds up to 1,000 people per call by default (5,000 at most) and says how
        many are left, so calling again goes on with them. The dashboard&apos;s <strong className="font-semibold text-(--ink)">Add everyone</strong> button adds
        the whole table. Both skip, and count, any row that has:
      </p>
      <Bullets
        items={[
          "No email",
          <>An email marked <C>undeliverable</C> (<L href="/docs/emails#sending">what about probable ones?</L>)</>,
          "An address that unsubscribed or bounced before",
          "A variable the steps use but the row doesn't have",
          "Already been enrolled",
          "The same address as another row in the sequence, ignoring capitals and spaces",
        ]}
      />
      <p>
        People who are still in another sequence, or who answered one before, are added all the same. Meerko tells you how many there are.
      </p>

      <H2 id="stops">When it stops for a lead</H2>
      <Cards
        items={[
          [null, "They reply", <>Every sequence stops for that address, the reply lands in <L href="/docs/replies">Replies</L> and the lead moves to the replied stage.</>],
          [null, "You choose Don't send", "Only this sequence stops for that person, until you undo it."],
          [null, "They unsubscribe or bounce", "Every sequence in your workspace stops for that address, and it's skipped from then on."],
        ]}
      />
      <p>Out-of-office replies are recorded but don&apos;t stop the sequence.</p>

      <H2 id="ask">Ask your agent</H2>
      <AskAgent>
        Write a 3-step sequence for the Fintech CTOs table from all my healthy mailboxes, show me the preview for the first lead, then enroll everyone with a verified email.
      </AskAgent>
      <p>
        Or use <C>/mcp__meerko__write-sequence</C>, which drafts the steps and shows you previews without enrolling anyone.
      </p>
      <p>
        Coming from a sales engagement platform? See how Meerko compares on the <L href="/alternatives/salesloft">Salesloft alternative</L> page.
      </p>
    </DocsShell>
  );
}
