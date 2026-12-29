import { FIND_FIRST_CUSTOMERS_PROMPT } from "@meerko/sdk/first-prompts";
import type { NextStep } from "./sequence.ts";
import { APP_URL, button, p, prompt, SETTINGS_URL, SITE, type Block, type Hero } from "./shell.ts";

/**
 * What each onboarding step asks, written once and reused by every email that can land on it (the welcome, day 1,
 * day 3 and day 7). `blocks` end with the step's one button.
 */
export interface StepCopy {
  hero: Hero;
  /** Day 1's subject and headline: the step, said plainly. */
  subject: string;
  /** Day 3's: a reminder, still the step. */
  again: string;
  preheader: string;
  headline: string;
  blocks: Block[];
  /** The welcome's one-line version of the step. */
  welcome: string;
}

export const CONNECT_MAILBOX_URL = `${SETTINGS_URL}?connect=gmail`;

export const STEP_COPY: Record<NextStep, StepCopy> = {
  connect_ai: {
    hero: { name: "connect-ai", alt: "Meerko connected to Claude, ChatGPT and Cursor" },
    subject: "Connect Meerko to your AI",
    again: "Your AI can't use Meerko yet",
    preheader: "One connection, then you ask for leads in plain words.",
    headline: "Connect Meerko to your AI",
    blocks: [
      p("Meerko works through the AI you already use: Claude, ChatGPT, Cursor or any MCP client. Connect it once and you can ask for leads, emails and sequences in plain words."),
      button("Connect your AI", `${APP_URL}/welcome`),
    ],
    welcome: "First, connect Meerko to the AI you use: Claude, ChatGPT, Cursor or any MCP client.",
  },
  find_leads: {
    hero: { name: "find-leads", alt: "A list of leads that fit your customer profile" },
    subject: "Find your first leads",
    again: "Your first leads are one message away",
    preheader: "Give your AI your website and it finds who to sell to.",
    headline: "Find your first leads",
    blocks: [
      p("Your AI is connected. Give it your website and it works out who you sell to, then finds them:"),
      prompt(FIND_FIRST_CUSTOMERS_PROMPT),
      button("Or search in the dashboard", `${APP_URL}/leads/find`),
    ],
    welcome: "Your AI is connected, so ask it to find your first customers from your website.",
  },
  find_emails: {
    hero: { name: "find-emails", alt: "Leads with their verified work emails" },
    subject: "Find the emails for your leads",
    again: "Your leads still need emails",
    preheader: "A verified email for each lead, then you can write to them.",
    headline: "Find their emails",
    blocks: [
      p("You have leads. Next, find a verified work email for each one; a miss costs nothing. Ask your AI:"),
      prompt("Find the work emails for the leads in my Meerko table."),
      button("Open your leads", `${APP_URL}/leads`),
    ],
    welcome: "You've found leads, so the next step is finding their emails.",
  },
  connect_mailbox: {
    hero: { name: "connect-mailbox", alt: "A Gmail or Outlook mailbox connected to Meerko" },
    subject: "Connect the mailbox you'll send from",
    again: "Your leads are ready. Connect a mailbox",
    preheader: "Two minutes with Gmail, one click with Outlook.",
    headline: "Connect your mailbox",
    blocks: [
      p("Meerko sends from your own inbox, so replies land where you already read mail. Gmail or Google Workspace takes about two minutes with an app password; Outlook and Microsoft 365 is one click."),
      button("Connect a mailbox", CONNECT_MAILBOX_URL),
    ],
    welcome: "Your leads have emails, so connect the mailbox you'll send from.",
  },
  start_sequence: {
    hero: { name: "start-sequence", alt: "A three-step email sequence ready to send" },
    subject: "Start your first sequence",
    again: "Your mailbox is ready. Start your first sequence",
    preheader: "One message to your AI drafts it. You approve every email.",
    headline: "Start your first sequence",
    blocks: [
      p("Your leads and mailbox are ready. Ask your AI:"),
      prompt("Draft a 3-step sequence for my leads and start it."),
      p("You see every email before it goes out. A new mailbox starts with a few sends a day and ramps up on its own, so it stays out of spam."),
      button("Open Meerko", APP_URL),
    ],
    welcome: "Everything's connected: ask your AI to draft and start your first sequence.",
  },
  done: {
    hero: { name: "first-emails-approved", alt: "Your first emails on their way" },
    subject: "Your first sequence is running",
    again: "Your first sequence is running",
    preheader: "What happens next, and where replies land.",
    headline: "Your first sequence is running",
    blocks: [
      p("Replies land in your inbox and in Meerko, and you get one email a day when people have replied."),
      button("Open Meerko", APP_URL),
    ],
    welcome: "You're set up: your sequence is running.",
  },
};

/** The docs page with the mailbox blockers, for day 7. */
export const MAILBOX_HELP_URL = `${SITE}/docs/mailboxes#no-app-password`;
