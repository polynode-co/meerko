import type { Metadata } from "next";
import { Callout, citer, GuideShell, H2, Sample } from "@/components/lookout/docs/guide";
import type { Source } from "@/components/lookout/docs/guide";
import { googleSources as G, mailMergeSources } from "@/lib/sources";
import { site } from "@/lib/site";

// Targets "how to mail merge in gmail" (polynode-co/meerko#195, polynode-co/strategy#169). Gmail's mail merge facts are from
// its help page and the Apps Script route from Google's own sample, both checked 21 Dec 2026. Meerko facts match
// /docs/sequences and /docs/mailboxes.
export const metadata: Metadata = {
  title: "How to Mail Merge in Gmail (3 Ways), and When to Use Sequences | Meerko",
  description:
    "How to mail merge in Gmail: the built-in mail merge on eligible Workspace plans, a Google Sheet with Apps Script, and the sending limits. Plus when cold outreach needs a sequence instead.",
  alternates: { canonical: "/guides/gmail-mail-merge" },
};

const S = {
  mailMerge: mailMergeSources.gmail,
  appsScript: { label: "Google Apps Script: Create a mail merge with Gmail & Google Sheets", url: "https://developers.google.com/apps-script/samples/automations/mail-merge" },
  gmailLimits: G.gmailLimits,
  workspaceLimits: G.workspaceLimits,
  senderGuidelines: G.senderGuidelines,
} satisfies Record<string, Source>;
const sources: Source[] = Object.values(S);
const Cite = citer(sources);

const link = "text-accent hover:underline";

const ways: [way: string, who: string, note: string][] = [
  ["Gmail's built-in mail merge", "Eligible Google Workspace plans", "Merge tags in the body, up to 1,500 recipients a day"],
  ["Google Sheets + Apps Script", "Any Google account", "Google's free sample script sends a Gmail draft to every row"],
  ["A mail merge add-on", "Any Google account", "Third-party tools from the Workspace Marketplace, each with its own plans"],
];

const th = "px-4 py-3 font-normal";
const td = "px-4 py-3";

export default function Page() {
  return (
    <GuideShell
      slug="gmail-mail-merge"
      eyebrow="Guide · Cold email"
      h1="How to mail merge in Gmail, and when to switch to sequences"
      description={metadata.description as string}
      updated={{ label: "21 Dec 2026", iso: "2026-12-21" }}
      lead={
        <div className="flex flex-col gap-4">
          <p>
            How to mail merge in Gmail: on an eligible Google Workspace plan, open Compose, click <strong className="text-fg">Use mail
            merge</strong> next to the To line, add recipients or a Google Sheet, and type <code className="font-mono text-fg">@</code> to
            insert merge tags such as <code className="font-mono text-fg">@firstname</code>.
            <Cite s={S.mailMerge} /> On a personal Gmail account, use a Google Sheet with Google&apos;s Apps Script sample or an add-on.
            A mail merge sends once; if you run outbound from an AI agent and need follow-ups that stop when someone replies, that&apos;s a
            sequence, which Meerko sends from your own Gmail.
          </p>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[560px] text-left text-[15px] leading-snug">
              <caption className="sr-only">Ways to mail merge in Gmail</caption>
              <thead className="bg-raised font-mono text-xs tracking-[0.08em] text-muted uppercase">
                <tr>
                  <th className={th}>Way</th>
                  <th className={th}>Works on</th>
                  <th className={th}>Notes</th>
                </tr>
              </thead>
              <tbody>
                {ways.map(([way, who, note]) => (
                  <tr key={way} className="border-t border-line">
                    <th scope="row" className={`${td} font-semibold text-fg`}>{way}</th>
                    <td className={td}>{who}</td>
                    <td className={`${td} text-muted`}>{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      }
      toc={[
        ["built-in", "Gmail's built-in mail merge"],
        ["sheet", "From a Google Sheet"],
        ["apps-script", "Mail merge with Apps Script"],
        ["add-ons", "Mail merge add-ons"],
        ["limits", "Gmail mail merge limits"],
        ["not-enough", "When a mail merge stops being enough"],
        ["meerko", "Sequences from your AI agent with Meerko"],
      ]}
      sources={sources}
      faq={[
        [
          "Does Gmail have a built-in mail merge?",
          "Yes, on eligible Google Workspace plans. Google lists Workspace Individual, Business Standard and Plus, Enterprise Standard and Plus, and Education Standard and Plus. Click Use mail merge next to the To line in Compose.",
        ],
        [
          "Can I mail merge from a free Gmail account?",
          "Not with Gmail's built-in mail merge, which needs an eligible Workspace plan. With a personal account you can use Google's Apps Script mail merge sample with a Google Sheet, or a third-party add-on.",
        ],
        [
          "How many emails can I send with Gmail mail merge?",
          "Up to 1,500 recipients a day, counted together with your regular email. Once you've sent 1,500 in a day, the rest of the 2,000 daily limit is kept for regular emails only.",
        ],
        [
          "Can I use merge tags in the subject line?",
          "Not with Gmail's built-in mail merge: Google says merge tags can't be used in subject lines, hyperlinked text or plain-text emails.",
        ],
        [
          "Can a Gmail mail merge send follow-ups?",
          "No. Google says mail merge can't be used for replies, forwards or scheduled sends, and each recipient's reply arrives in its own thread. Follow-ups need a sequence tool.",
        ],
        [
          "Does Gmail mail merge add an unsubscribe link?",
          "Yes. With mail merge on, Gmail adds a unique unsubscribe link to the bottom of each email and notifies you when someone unsubscribes or resubscribes.",
        ],
        [
          "What's the difference between a mail merge and a sequence?",
          "A mail merge sends one personalized email to a list, once. A sequence sends a first email and then follow-ups days later in the same thread, and stops for each person who replies.",
        ],
      ]}
    >
      <H2 id="built-in">Gmail&apos;s built-in mail merge</H2>
      <p>
        Mail merge replaced Gmail&apos;s multi-send mode. It&apos;s offered on Workspace Individual, Business Standard, Business Plus,
        Enterprise Standard, Enterprise Plus, Education Standard and Education Plus. Each recipient gets their own copy with the merge tags
        filled in, can&apos;t see who else got it, and their reply arrives in a separate thread.<Cite s={S.mailMerge} />
      </p>
      <ol className="flex list-decimal flex-col gap-1.5 pl-6">
        <li>In Gmail on your computer, click <strong className="text-fg">Compose</strong> (or open a draft).</li>
        <li>Add recipients to the To line.</li>
        <li>On the right of the To line, click <strong className="text-fg">Use mail merge</strong> and turn on Mail Merge.</li>
        <li>
          In the body, type <code className="font-mono text-fg">@</code> and pick a merge tag: <code className="font-mono text-fg">@firstname</code>,{" "}
          <code className="font-mono text-fg">@lastname</code>, <code className="font-mono text-fg">@fullname</code> or{" "}
          <code className="font-mono text-fg">@email</code>. Press Enter to insert it.
        </li>
        <li>Send. The messages show a &quot;Sent with mail merge&quot; banner in your Sent folder.</li>
      </ol>
      <p>
        Names come from Google Contacts, or from what you typed in the To line. If a recipient is missing a value, Gmail asks for a default,
        such as &quot;Hi friend&quot; for someone without a first name.<Cite s={S.mailMerge} />
      </p>

      <H2 id="sheet">From a Google Sheet</H2>
      <p>
        For a longer list, link a spreadsheet. Its first tab holds the contacts, as text only, and every column header becomes a merge tag.
        <Cite s={S.mailMerge} />
      </p>
      <ol className="flex list-decimal flex-col gap-1.5 pl-6">
        <li>In Compose, click <strong className="text-fg">Use mail merge</strong>, turn it on and click <strong className="text-fg">Add from a spreadsheet</strong>.</li>
        <li>Pick the sheet, click <strong className="text-fg">Insert</strong>, and choose the email, first name and (optionally) last name columns.</li>
        <li>Click <strong className="text-fg">Finish</strong>, then type <code className="font-mono text-fg">@</code> in the body to insert a column as a merge tag.</li>
      </ol>
      <p>
        A header with characters other than letters or numbers is named by its position instead, such as <code className="font-mono text-fg">@A</code>{" "}
        for the first column. If Gmail can&apos;t read the sheet, Google suggests pasting the data as values only into a new sheet. With a
        spreadsheet, you can&apos;t add Cc or Bcc recipients.<Cite s={S.mailMerge} />
      </p>

      <H2 id="apps-script">Mail merge with Apps Script (any Google account)</H2>
      <p>
        Google publishes a free Apps Script sample that sends a Gmail draft to every row of a sheet, filling in placeholders like{" "}
        <code className="font-mono text-fg">{"{{First name}}"}</code> that match the column headers exactly. It needs a Google account, and
        on Workspace possibly your admin&apos;s approval.<Cite s={S.appsScript} />
      </p>
      <ol className="flex list-decimal flex-col gap-1.5 pl-6">
        <li>Make a copy of Google&apos;s Gmail/Sheets Mail Merge sample spreadsheet and fill in the Recipients column.</li>
        <li>Write the email as a Gmail draft, with placeholders in curly braces, and copy its subject line.</li>
        <li>
          In the sheet, click <strong className="text-fg">Mail Merge → Send Emails</strong>, authorize the script, and paste the subject line.
        </li>
      </ol>
      <p>
        The emails go out from your own Gmail, so replies come back to you, and the sample is subject to Google&apos;s usual email quotas.
        <Cite s={S.appsScript} />
      </p>

      <H2 id="add-ons">Mail merge add-ons</H2>
      <p>
        The Google Workspace Marketplace also has third-party mail merge add-ons for Gmail and Sheets. They add things the built-in feature
        leaves out, such as scheduling or follow-ups, each on its own plans, and they send through your Gmail, so Gmail&apos;s sending limits
        still apply. One of them, GMass, is compared with Meerko on the <a href="/alternatives/gmass" className={link}>GMass alternative</a>{" "}
        page.
      </p>

      <H2 id="limits">Gmail mail merge limits</H2>
      <p>
        With Gmail&apos;s built-in mail merge you can put up to 1,500 recipients on one message and send to at most 1,500 a day. That 1,500
        counts your regular email too: once you&apos;ve sent 1,500 in a day, the rest of the 2,000 daily limit is kept for regular emails only.
        <Cite s={S.mailMerge} /> Cc and Bcc recipients count against the limit for every copy sent.
      </p>
      <p>Other things it doesn&apos;t do, from Google&apos;s help page:<Cite s={S.mailMerge} /></p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>No merge tags in the subject line, in linked text or in plain-text emails.</li>
        <li>No replies, forwards, scheduled sends or confidential mode, and no sending from a delegated account.</li>
        <li>No sending from a secondary domain or domain alias.</li>
      </ul>
      <p>
        Personal Gmail accounts, used with a script or an add-on, stop at about 500 emails a day.<Cite s={S.gmailLimits} /> Every figure,
        and what each limit error means, is in <a href="/guides/gmail-sending-limits" className={link}>Gmail sending limits</a>.
      </p>

      <H2 id="not-enough">When a mail merge stops being enough</H2>
      <p>
        A mail merge is built for one send to a list: an announcement, a newsletter, an invite. Sales outreach is different, and a one-off
        merge falls short on four things:
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>
          <strong className="text-fg">Follow-ups.</strong> Many people answer a cold email only after a nudge, and Gmail&apos;s mail merge
          can&apos;t send replies or scheduled messages.<Cite s={S.mailMerge} /> More in{" "}
          <a href="/guides/cold-email-follow-up" className={link}>how to follow up on a cold email</a>.
        </li>
        <li>
          <strong className="text-fg">Stopping when someone replies.</strong> A follow-up to someone who already answered is the fastest way
          to look automated. A merge doesn&apos;t know who replied.
        </li>
        <li>
          <strong className="text-fg">Sending windows.</strong> A merge goes out the moment you click Send, in one batch, from one mailbox.
          Cold email reads more like a person when it goes out on weekdays, in working hours, a few minutes apart.
        </li>
        <li>
          <strong className="text-fg">Unsubscribes across sends.</strong> Gmail&apos;s mail merge adds an unsubscribe link, but you
          can&apos;t get a list of who unsubscribed, and it doesn&apos;t cover mail you send without mail merge.<Cite s={S.mailMerge} />{" "}
          Google also asks bulk senders to keep spam complaints low and make unsubscribing easy.<Cite s={S.senderGuidelines} />
        </li>
      </ul>
      <p>When you need these, you need a sequence: a first email and follow-ups, per lead, that stop on their own.</p>

      <H2 id="meerko">Sequences from your AI agent with Meerko</H2>
      <p>
        Meerko is an open-source outbound agent that runs as an MCP server. Your AI agent (Claude, ChatGPT or your coding agent) finds the
        leads, writes the sequence and starts it, and Meerko sends it from your own Gmail or Google Workspace mailbox, including personal
        Gmail, connected with an app password:
      </p>
      <ul className="flex list-disc flex-col gap-1.5 pl-6">
        <li>Up to 10 steps, each follow-up replying in the same thread after the delay you set.</li>
        <li>Any column of the lead&apos;s row as a variable, such as <code className="font-mono text-fg">{"{{company}}"}</code>, in the subject or the body.</li>
        <li>The sequence stops for anyone who replies, and their reply lands in your Meerko inbox.</li>
        <li>Emails go out inside a send window (9:00 to 17:00, Monday to Friday by default, in the recipient&apos;s timezone), a few minutes apart.</li>
        <li>
          Every email carries an unsubscribe link and Gmail&apos;s one-click unsubscribe header, and an address that unsubscribes or bounces is
          skipped by every sequence in your workspace from then on.
        </li>
        <li>Each mailbox has its own daily limit, 50 by default, and a new one ramps up over 21 days.</li>
      </ul>
      <Sample title="Ask your agent">
        {"› Write a 3-step sequence for my Fintech CTOs table: a short first email, a follow-up after 3 days and a last one after 7. Send it from my Gmail, show me a preview and don't start it yet."}
      </Sample>
      <Callout>
        <p>
          Nothing goes out until you say so: starting a sequence is a tool your assistant asks you to confirm, and reply drafts wait for your
          approval.
        </p>
      </Callout>
      <p>
        Set it up from <a href="/claude" className={link}>Claude</a> or <a href="/chatgpt" className={link}>ChatGPT</a>, connect Gmail as in the{" "}
        <a href="/docs/mailboxes" className={link}>mailboxes docs</a>, and see how steps, windows and stops work in{" "}
        <a href="/docs/sequences" className={link}>Sequences</a>. What it looks like for Gmail is on the{" "}
        <a href="/integrations/gmail" className={link}>Gmail integration</a> page. <a href={site.signupUrl} className={link}>Sign up</a> to
        start on Meerko Cloud, or <a href="/docs/self-hosting" className={link}>self-host it</a> for free.
      </p>
    </GuideShell>
  );
}
