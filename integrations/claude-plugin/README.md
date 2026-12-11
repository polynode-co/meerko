# Meerko plugin for Claude

Meerko is the open-source outbound engine. This plugin gives Claude Code (and Claude, through the Claude Directory) the
Meerko MCP server and five skills built on it, so you can find B2B leads, verify their work emails, send email sequences
from your own Gmail or Outlook, and sort and answer the replies from a chat. By default every email waits for your approval.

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
