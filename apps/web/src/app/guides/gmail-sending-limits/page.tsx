import type { Metadata } from "next";
import { bullets, citer, code, DataTable, GuideShell, H2, H3, link } from "@/components/site/guide";
import { googleSources as G } from "@/lib/sources";

// Targets "gmail sending limits" (720/mo, KD 14), "google workspace sending limits" (DataForSEO, US, Oct 2026)
// and "gmail email limit" (#176, polynode-co/strategy#152). Every Google figure was re-checked on 14 Dec 2026.
export const metadata: Metadata = {
  title: "Gmail Email Limit: Daily Sending Limits for Gmail & Workspace (2026) | Meerko",
  description:
    "The Gmail email limit is 500 a day for a personal account and 2,000 for Google Workspace. Every daily limit from Google's pages, what each limit error means and what to do.",
  alternates: { canonical: "/guides/gmail-sending-limits" },
};

const sources = [G.gmailLimits, G.workspaceLimits, G.smtpRelayLimits, G.gmailApiQuota, G.smtpErrors, G.senderGuidelines];
const Cite = citer(sources);

const answer: [account: string, limit: string, note: string][] = [
  ["Personal Gmail (@gmail.com)", "500 emails", "Or 500 recipients in one email"],
  ["Google Workspace", "2,000 messages per user", "1,500 for mail merge; 10,000 total recipients"],
  ["Workspace free trial", "500 messages per user", "500 external unique recipients"],
  ["SMTP relay (Workspace)", "10,000 messages per user", "Counted apart from the Gmail limits"],
  ["Gmail API", "The account's own limit", "500 recipients per message; per-minute quota"],
];

const workspace: [string, string][] = [
  ["Messages per day", "2,000 (1,500 for mail merge; 500 for trial accounts)"],
  ["Recipients per message", "2,000 total, of which at most 500 external"],
  ["Recipients per message over SMTP (IMAP/POP users)", "100"],
  ["Recipients per message with the Gmail API", "500"],
  ["Total recipients per day", "10,000 (1,500 for mail merge)"],
  ["External recipients per day", "3,000"],
  ["Unique recipients per day", "3,000, of which 2,000 external (500 external for trial accounts)"],
];

function Code({ children }: { children: string }) {
  return <code className={code}>{children}</code>;
}

export default function Page() {
  return (
    <GuideShell
      slug="gmail-sending-limits"
      eyebrow="Guide · Deliverability"
      h1="Gmail email limits: how many emails you can send a day"
      description={metadata.description as string}
      updated={{ label: "14 Dec 2026", iso: "2026-12-14" }}
      lead={
        <div className="flex flex-col gap-4">
          <p>
            Personal Gmail stops you at about 500 emails a day; Google Workspace at 2,000 messages a day per user. Limits count over
            a rolling 24 hours, and going over blocks sending for up to 24 hours.
            <Cite s={G.gmailLimits} />
            <Cite s={G.workspaceLimits} />
          </p>
          <DataTable caption="Gmail daily sending limits by account type" head={["Account", "Daily limit", "Also"]} rows={answer} widths={["30%", "28%", "42%"]} />
        </div>
      }
      toc={[
        ["personal", "Personal Gmail"],
        ["workspace", "Google Workspace"],
        ["trial", "Workspace trial accounts"],
        ["relay", "SMTP relay"],
        ["api", "Gmail API"],
        ["errors", "Limit error messages"],
        ["cold", "Limits for cold email"],
        ["meerko", "How Meerko stays under the limit"],
      ]}
      sources={sources}
      faq={[
        [
          "What is the Gmail email limit per day?",
          "For a personal Gmail account, Google's help page says the limit applies when you send more than 500 emails in a day or email more than 500 recipients in one message. A paid Google Workspace user can send 2,000 messages a day (1,500 for mail merge).",
        ],
        [
          "What is the Google Workspace daily sending limit?",
          "2,000 messages per user per day, 1,500 for mail merge and 500 for trial accounts, with at most 10,000 total recipients and 3,000 external recipients a day, according to Google's Workspace help page.",
        ],
        [
          "Does the Gmail sending limit reset at midnight?",
          "No. Google applies the Workspace daily limits over a rolling 24-hour period, not a set time of day, so sending opens up again as the messages you sent 24 hours ago age out.",
        ],
        [
          "What does 550 5.4.5 Daily user sending limit exceeded mean?",
          "The sending account has hit its daily Gmail limit and Google refused the message. Wait for the 24-hour window to free up, then send less per day from that account or spread the volume over more mailboxes.",
        ],
        [
          "Does the Gmail API have a higher sending limit?",
          "No separate daily one: Google's Gmail API usage-limits page points to the account's Gmail and Workspace sending limits, and adds a 500-recipient cap per message and a per-minute quota per user.",
        ],
        [
          "How do I increase a Google Workspace trial account's limit?",
          "Convert the trial to a paid subscription. Google says the limits rise automatically once the domain has paid at least $100 in total, which can take up to 75 days after reaching that amount.",
        ],
      ]}
    >
      <H2 id="personal">Personal Gmail (@gmail.com)</H2>
      <p>
        Google&apos;s help page says the sending limit kicks in when you send an email to a total of more than 500 recipients in a
        single email, or more than 500 emails in a day. After that you should be able to send again within 1 to 24 hours.
        <Cite s={G.gmailLimits} />
      </p>

      <H2 id="workspace">Google Workspace</H2>
      <p>
        Per user, from Google&apos;s Workspace help page. Limits apply over a rolling 24 hours, and mail sent from an alias, by a
        delegate or by the vacation responder counts toward them. Google notes that limits can change without notice.
        <Cite s={G.workspaceLimits} />
      </p>
      <DataTable head={["Limit", "Google Workspace"]} rows={workspace} widths={["50%", "50%"]} />

      <H2 id="trial">Google Workspace trial accounts</H2>
      <p>
        A free trial account can send 500 messages a day per user, to at most 500 external unique recipients, and its limits
        aren&apos;t raised during the trial. After you convert to a paid subscription, Google raises the limits automatically once
        the domain has paid at least $100 in total (plus the domain&apos;s cost if you bought it from Google); that can take up to
        75 days.<Cite s={G.workspaceLimits} />
      </p>

      <H2 id="relay">SMTP relay (smtp-relay.gmail.com)</H2>
      <p>
        Workspace&apos;s SMTP relay service, for apps and servers that route mail through Google, has its own limits, counted
        separately from the Gmail ones: each user can send up to 10,000 messages and reach up to 10,000 unique recipients in 24
        hours, with at most 100 recipients per SMTP transaction. Limits are lower for trial accounts and for accounts that
        haven&apos;t paid a bill yet.<Cite s={G.smtpRelayLimits} />
      </p>

      <H2 id="api">Gmail API</H2>
      <p>
        The Gmail API has no daily message limit of its own: Google&apos;s usage-limits page points to the account&apos;s Gmail and
        Workspace sending limits, and caps each message at 500 recipients. On top of that is a quota of 6,000 units per user per
        minute; sending a message costs 100 units.<Cite s={G.gmailApiQuota} />
      </p>

      <H2 id="errors">Gmail limit error messages, and what to do</H2>
      <p>The wording Google uses for each, from its help pages, and what it means for you.</p>

      <H3>&quot;You have reached a limit for sending mail&quot;</H3>
      <p>
        A personal Gmail account went over 500 emails in a day or 500 recipients in one email. Wait: sending comes back within 1 to
        24 hours. For a large list, Google suggests mailing a Google Group instead of everyone directly.<Cite s={G.gmailLimits} />
      </p>

      <H3>
        &quot;You reached a Gmail sending limit&quot; or &quot;You exceeded the maximum recipients&quot;
      </H3>
      <p>
        The Workspace version. The user can&apos;t send new messages for up to 24 hours but can still receive mail and use other
        Google services; the limits reset after that. An admin can check how much the user sent in the Apps usage report.
        <Cite s={G.workspaceLimits} />
      </p>

      <H3>
        <Code>550 5.4.5 Daily user sending limit exceeded</Code>
      </H3>
      <p>
        The bounce an app or mail client gets over SMTP when the account is past its daily Gmail limit.
        <Cite s={G.smtpErrors} /> Nothing is wrong with the message: stop sending from that account until the rolling 24 hours
        free up, then lower its daily volume or move some of it to another mailbox.
      </p>

      <H3>
        <Code>550 5.4.5 Daily SMTP relay limit exceeded for user</Code> and{" "}
        <Code>550 5.7.1 Daily SMTP relay sending limit exceeded for this customer</Code>
      </H3>
      <p>
        The SMTP relay limits, not Gmail&apos;s: the first is one user&apos;s relay limit, the second the whole organization&apos;s.
        <Cite s={G.smtpErrors} /> Google puts the organization-wide relay limit at 4.6 million recipients in 24 hours, and may lower
        it depending on how the account sends.<Cite s={G.smtpRelayLimits} />
      </p>

      <H3>&quot;Messages you sent couldn&apos;t be delivered&quot;</H3>
      <p>
        Many of your emails bounced, because the addresses were invalid or the receiving servers refused them. You may be able to
        send again after 24 hours; check addresses before the next send.<Cite s={G.gmailLimits} />
      </p>

      <H3>
        <Code>421 4.7.28 Gmail has detected an unusual rate of email</Code>
      </H3>
      <p>
        Not your account&apos;s daily limit: Gmail is temporarily rate limiting mail arriving from your domain or IP address.
        <Cite s={G.smtpErrors} /> Slow down and check your setup against Google&apos;s sender guidelines.
        <Cite s={G.senderGuidelines} />
      </p>

      <H3>
        <Code>450 4.2.1 The user you are trying to contact is receiving email too quickly</Code>
      </H3>
      <p>
        A limit on the recipient&apos;s side, not yours. Google says to resend later; the message is delivered once the recipient
        can take mail again.<Cite s={G.smtpErrors} />
      </p>

      <H3>
        <Code>403: User rate limit exceeded</Code> (Gmail API)
      </H3>
      <p>
        The per-minute API quota, not the daily sending limit. Google recommends retrying with exponential backoff.
        <Cite s={G.gmailApiQuota} />
      </p>

      <H2 id="cold">Limits for cold email</H2>
      <p>
        The limits above are ceilings, not targets. Cold email is judged by how recipients react: Google asks all senders to keep
        the spam rate reported in Postmaster Tools below 0.3%,<Cite s={G.senderGuidelines} /> and sending hundreds of cold emails
        a day from one mailbox is the quickest way to cross it.
      </p>
      <ul className={bullets}>
        <li>Keep cold volume per mailbox low and steady, and add mailboxes rather than pushing one harder.</li>
        <li>Send on weekdays, inside working hours, with gaps between emails rather than in one burst.</li>
        <li>Set up SPF, DKIM and DMARC first: see <a href="/guides/email-deliverability" className={link}>email deliverability</a>.</li>
        <li>
          Keep sequences short: two or three{" "}
          <a href="/guides/cold-email-follow-up" className={link}>follow-ups</a> per lead, so follow-ups
          don&apos;t eat the day&apos;s volume.
        </li>
      </ul>

      <H2 id="meerko">How Meerko keeps each mailbox under its limit</H2>
      <p>
        Meerko sends from your own Gmail or Outlook mailboxes, and keeps each one far below Google&apos;s caps:
      </p>
      <ul className={bullets}>
        <li>
          Each connected mailbox has its own daily limit, 50 by default, which you can change. Like Google, Meerko counts the last
          24 hours rather than a calendar day, and stops sending from a mailbox that has reached it.
        </li>
        <li>A new mailbox ramps up: it starts at 10 emails a day and reaches its limit over 21 days.</li>
        <li>
          Emails from one mailbox are a few minutes apart, never in a burst, and go out only on weekdays inside the sequence&apos;s
          sending hours.
        </li>
        <li>A sequence with several mailboxes shares its leads across them, so no single mailbox carries the volume.</li>
        <li>
          A mailbox goes on hold by itself when its mail goes wrong: 5 or more hard bounces making up at least 5% of what it sent
          in 7 days, or 3 sends refused as spam or for a blocklist in 24 hours. The other mailboxes keep sending.
        </li>
      </ul>
      <p>
        Setting the limit and connecting mailboxes is covered in the{" "}
        <a href="/docs/mailboxes" className={link}>mailboxes docs</a>. Coming from a Gmail mail merge tool? See
        the <a href="/alternatives/gmass" className={link}>GMass alternative</a> comparison.
      </p>
    </GuideShell>
  );
}
