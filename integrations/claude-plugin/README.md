# Meerko plugin for Claude

Meerko is the open-source outbound engine. This plugin gives Claude Code (and Claude, through the Claude Directory) the
Meerko MCP server and five skills built on it, so you can find B2B leads, verify their work emails, send email sequences
from your own Gmail or Outlook, and sort and answer the replies from a chat. Some of its tools send email, delete data,
change mailbox settings or spend credits: the section on what the tools can do lists them. By default every email waits
for your approval.

## Getting started

Add Meerko from the Claude Directory, or from Claude Code's plugin menu. The first time Claude uses Meerko, it asks you
to sign in: your browser opens Meerko's sign-in page, where you continue with Google and click Allow. There is nothing
to paste or set up. The [setup guide](https://meerko.ai/docs/claude-code) walks through each step.

## What's in it

- Meerko's MCP server, reached over HTTP and signed in with OAuth.
- The find-leads skill: Build a lead list from your ideal customer, with verified emails.
- The first-customers skill: From your website, find 10 companies that could buy from you and who to talk to at each.
- The write-sequence skill: Draft a 3-step email sequence for a table, in your voice.
- The triage-replies skill: Sort new replies by intent and draft answers for you to approve.
- The pipeline skill: See who's interested, booked and won, and what needs you.

The skills are the same workflows as the MCP server's prompts, so a skill and a prompt of the same name do the same thing.

## What the tools can do

Meerko's MCP server has 26 tools. 7 of them only read:
get_workspace, list_tables, query_rows, read_website, list_mailboxes, list_sequences, list_replies.
The others change something in your Meerko workspace or outside it. These are the ones that send, delete, change a
mailbox, spend credits or lead to a payment page:

- **Tools that send email.** Real emails go to real people, from the Gmail or Outlook mailboxes you connected.
  start_sequence starts or resumes a sequence for the leads enrolled in it. approve_emails releases the sequence
  emails that were waiting for you, and sends a reply draft at once. enroll_rows adds leads to a sequence, and in one
  that is already running they get its emails. draft_reply saves an answer to a reply as a draft. send_test_email
  sends one test email, at once, from a mailbox to the address you give.
- **Sends wait for your approval by default.** A new workspace approves every email: each sequence email and each
  reply draft waits until you approve it, in the Meerko dashboard or by telling Claude to approve it. Starting a
  sequence doesn't skip that. Only you can turn this off, signed in to the dashboard's Connections page: no tool
  changes the setting. If you do turn it off, sequence emails go when they are due and draft_reply sends its answer
  at once. The tools that start, approve or test a send tell Claude to confirm with you first.
- **Tools that delete or overwrite.** delete_data permanently deletes a table with its rows, the rows you choose, a
  sequence or a reply draft, and can't be undone; it refuses a table or sequence that is still sending.
  manage_routine can delete an Autopilot routine. set_icp replaces your ideal customer profile and rescores every
  lead. update_rows overwrites cell values, pipeline stages and score adjustments. manage_table renames a table and
  can replace an AI column's instruction. manage_sequence replaces a sequence's steps, mailboxes or send window, or
  pauses it. enrich_rows can replace the emails it found before.
- **Tools that change mailboxes and workspaces.** manage_mailbox gives you a Google or Microsoft sign-in link to
  connect an inbox, which you open and approve yourself, and it changes a connected mailbox's daily send limit,
  sender name and warm-up ramp, or lifts a hold Meerko put on it after too many bounces. manage_workspace switches
  the workspace Claude acts on, creates one or renames one. No tool invites people, changes who can open a workspace
  or closes your account.
- **Tools that spend credits or link to payment.** On Meerko Cloud, find_leads costs 1 credit for each lead it saves
  (counting matches is free) and enrich_rows costs 5 credits for an email found, 1 for a verification and 80 for a
  phone number. No tool takes a payment or holds a card: when credits run low or out, get_workspace and enrich_rows
  return a link to Meerko's page where you buy more, and you pay there yourself.
- **Tools that reach other services.** sync_crm creates contacts in the HubSpot or Attio account you connected and
  overwrites the fields of the ones it matches. manage_routine can start the Claude routine or webhook you connected
  for Autopilot, and creates, edits or pauses routines. read_website fetches a public web page, and list_mailboxes
  can look up your sending domains' DNS records.
- **Other tools that write.** import_rows adds rows to a table, classify_reply labels a reply, and start_routine_run
  records that an Autopilot run began.

## Data sources, legal basis and opt-out

Meerko returns named people's work emails, so here is where they come from and how a person opts out.

- **Sources.** Lead search and email finding run on [Icypeas](https://www.icypeas.com), a B2B data provider. A data
  provider a workspace connects with its own account (on Pro, or self-hosted) also finds emails or phone numbers for
  that workspace. Users can also import their own leads (a CSV, say). Meerko keeps no database of people of its own:
  it stores only the leads a user's searches and imports put into their workspace, until they delete them or close
  their account.
- **Legal basis.** The Meerko user who holds the leads, and sends the emails, is the controller of that data; on
  Meerko Cloud, Polynode Technologies, S.L. processes it on their instructions. B2B prospecting relies on the
  sender's legitimate interest (GDPR Art. 6(1)(f)), and a person can object to it at any time (Art. 21).
- **If you're listed.** To be removed at the source, use [Icypeas's opt-out form](https://www.icypeas.com/opt-out).
  To ask a Meerko user about the data they hold on you, contact them, or write to us through
  [Meerko support](https://meerko.ai/docs/claude-code#support) and we'll pass your request on.
- **If you got an email sent through Meerko.** Every sequence email ends with an unsubscribe link and carries a
  one-click unsubscribe header. Either one puts your address on the sending workspace's do-not-email list: its
  sequences to you stop at once, and from any of its mailboxes it can't put you in another sequence or send you a
  reply. Replying stops that workspace's sequences to you, and a short opt-out reply ("unsubscribe", "remove me",
  in English, Spanish, French or German) also puts you on the list.

## Help and license

For help, see [Meerko support](https://meerko.ai/docs/claude-code#support). The [privacy policy](https://meerko.ai/privacy) says how Meerko
handles data. This plugin is MIT-licensed, like Meerko's MCP server package; the rest of the
[Meerko repository](https://github.com/polynode-co/meerko) is AGPL-3.0.
