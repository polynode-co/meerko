import { liquidByStep, type NextStep } from "./sequence.ts";
import { APP_URL, button, layout, p, prompt, SETTINGS_URL } from "./shell.ts";
import { STEP_COPY } from "./steps.ts";
import type { LifecycleEmail } from "./types.ts";

/**
 * The event-driven emails, picked from the funnel on #38 (aha = first sequence started, value = first email sent):
 * - welcome: every sign-up, the one email everyone gets;
 * - approval waiting: a sequence started in approve mode whose emails nobody approved within a day;
 * - first emails approved: the first approval, the point a sequence starts sending (#139, not wired yet);
 * - mailbox disconnected: a working mailbox lost its sign-in, so its sequences stop and its replies go unread;
 * - credits low: the balance crossed CREDITS_LOW_AT, before search and enrichment stop;
 * - payment failed: a Pro renewal's first charge failed, while Stripe retries the card (#156).
 *
 * Copy for the four #38 ones approved by Iker on #38 (2026-11-24), redone in the shared layout on #139.
 */

/**
 * The welcome names the user's next step, chosen at send like the onboarding emails: someone who signed up from
 * ChatGPT already has their AI connected and isn't asked to connect it again.
 */
const welcomeLayout = (step: NextStep) =>
  layout({
    kind: "note",
    hero: { name: "welcome", alt: "Welcome to Meerko: your AI finds the leads, Meerko sends from your inbox" },
    preheader: "What Meerko does, and your first step.",
    headline: "Welcome to Meerko",
    blocks: [
      p("Thanks for signing up. I'm Iker, and I build Meerko."),
      p("Meerko is outbound for your AI. You tell Claude, ChatGPT or any MCP client who you sell to; Meerko finds the people, finds their emails and sends the sequence from your own inbox. You approve every email before it goes out."),
      p(STEP_COPY[step].welcome),
      // The step's prompt and button, without its explanation: the line above is the welcome's version of it.
      ...STEP_COPY[step].blocks.filter((b) => !("p" in b)),
    ],
    help: "Who are you hoping to reach? Reply and tell me: I read every reply.",
    reason: "You get this because you signed up for Meerko.",
    unsubscribe: true,
  });

export const welcome: LifecycleEmail = {
  key: "welcome",
  name: "Welcome",
  targets: {
    dev: { workflowId: "01a20e2d-0591-0000-1334-f40ebf559f32", actionId: "email_welcome" },
    prd: { workflowId: "01a20e43-fc0e-0000-6694-2f17618cfe1e", actionId: "email_welcome" },
  },
  // 15 minutes, so an AI-first sign-up's `ai_client_connected` (after its OAuth consent) lands before the welcome picks
  // its step. In dev since 2026-12-11 (#139); prd still sends right away until its graph gets the same wait.
  trigger: { event: "sign_up", after: "15 minutes" },
  sender: "iker",
  category: "marketing",
  known: [],
  subject: "Welcome to Meerko",
  preheader: "What Meerko does, and your first step.",
  html: liquidByStep((s) => welcomeLayout(s).html),
  text: liquidByStep((s) => welcomeLayout(s).text),
};

export const approvalWaiting: LifecycleEmail = {
  key: "approval-waiting",
  name: "Emails waiting for approval",
  targets: {
    dev: { workflowId: "01a20e2d-461b-0000-ca80-6c31d0f5e301", actionId: "email_approval" },
    prd: { workflowId: "01a20e44-3275-0000-69c0-bf6d14c66325", actionId: "email_approval" },
  },
  trigger: { event: "sequence_started", after: "1 day", skipIf: "the sequence sends without approval, or emails were approved" },
  sender: "iker",
  category: "marketing",
  subject: "Your first emails are waiting for your OK",
  preheader: "Nothing sends until you approve it.",
  ...layout({
    kind: "note",
    hero: { name: "approval-waiting", alt: "A drafted email waiting for your approval" },
    preheader: "Nothing sends until you approve it.",
    headline: "Your emails are waiting for your OK",
    blocks: [
      p("You started a sequence yesterday, but none of its emails have gone out: Meerko waits for you to approve each one first. Read them in the sequence, or ask your AI:"),
      prompt("Show me the emails waiting for approval and approve the ones that look right."),
      button("Review the emails", `${APP_URL}/sequences/{{ event.properties.sequence_id }}`),
    ],
    help: "Each follow-up waits for its own approval. To let Meerko send on its own, change it in Settings, under Sending.",
    reason: "You get this because you started a sequence that sends only what you approve.",
    unsubscribe: true,
  }),
};

export const firstEmailsApproved: LifecycleEmail = {
  key: "first-emails-approved",
  name: "First emails approved",
  // Built in dev on 2026-12-11 (#139): emails_approved → this email → exit, `trigger_masking` once per person. prd has no
  // copy yet, so it stays unpublished there.
  targets: {
    dev: { workflowId: "01a2653a-ba34-0000-413a-e48eebed0df4", actionId: "email_first_approved" },
  },
  trigger: { event: "emails_approved", skipIf: "the person already approved emails before (send once per person)" },
  sender: "iker",
  category: "marketing",
  subject: "Your first emails are on their way",
  preheader: "What happens next, and where replies land.",
  ...layout({
    kind: "note",
    hero: { name: "first-emails-approved", alt: "Your first approved emails on their way" },
    preheader: "What happens next, and where replies land.",
    headline: "Your first emails are on their way",
    blocks: [
      p("You approved your first emails, so your sequence is live. Each one sends when its step is due, and a new mailbox starts with a few a day so it stays out of spam."),
      p("Replies land in your own inbox and in Meerko, and once a day you get one email listing who replied. Each follow-up waits for your OK, unless you let Meerko send on its own."),
      button("See your sequence", `${APP_URL}/sequences`),
    ],
    help: "Tell me how it goes: reply to this email, I read every one.",
    reason: "You get this once, when you approve your first emails in Meerko.",
    unsubscribe: true,
  }),
};

export const mailboxDisconnected: LifecycleEmail = {
  key: "mailbox-disconnected",
  name: "Mailbox disconnected: sending stopped",
  targets: {
    dev: { workflowId: "01a20e2d-8681-0000-5495-43131d2b5454", actionId: "email_disconnected" },
    prd: { workflowId: "01a20e43-bafb-0000-7036-e5a8cdec7ca1", actionId: "email_disconnected" },
  },
  trigger: { event: "mailbox_disconnected" },
  sender: "meerko",
  category: "transactional",
  subject: "Sending stopped: reconnect {{ event.properties.mailbox }}",
  preheader: "Meerko can't sign in to this mailbox anymore.",
  ...layout({
    kind: "notice",
    hero: { name: "mailbox-disconnected", alt: "A mailbox that lost its connection to Meerko" },
    preheader: "Meerko can't sign in to this mailbox anymore.",
    headline: "Your mailbox lost its connection",
    broken: true,
    blocks: [
      p("Meerko can no longer sign in to {{ event.properties.mailbox }}, so nothing sends from it and its replies aren't read. Usually its password or app password changed, or its access was revoked."),
      p("Your other mailboxes keep sending. Reconnect this one and its emails pick up where they stopped."),
      button("Reconnect the mailbox", `${SETTINGS_URL}#mailboxes`),
    ],
    help: "Can't reconnect it? Reply to this email and I'll help.",
    reason: "You get this because you own the Meerko workspace this mailbox is in.",
    unsubscribe: false,
  }),
};

export const creditsLow: LifecycleEmail = {
  key: "credits-low",
  name: "Credits running low",
  targets: {
    dev: { workflowId: "01a20e2c-861f-0000-f274-a0ac7ecbd068", actionId: "email_credits" },
    prd: { workflowId: "01a20e43-5f82-0000-c0bc-627018c08ce9", actionId: "email_credits" },
  },
  trigger: { event: "credits_low" },
  sender: "meerko",
  category: "transactional",
  subject: "You have {{ event.properties.balance }} Meerko credits left",
  preheader: "Add credits before lead search and enrichment stop.",
  ...layout({
    kind: "notice",
    hero: { name: "credits-low", alt: "Your Meerko credit balance running low" },
    preheader: "Add credits before lead search and enrichment stop.",
    headline: "Your credits are running low",
    blocks: [
      p("Your workspace has {{ event.properties.balance }} credits left. A found email costs 5, a verification 1 and each search result 1; misses are free."),
      p("When they run out, lead search and enrichment stop until you add more. Running sequences keep sending: sending uses no credits."),
      button("Add credits", `${SETTINGS_URL}#billing`),
    ],
    help: "A credit pack tops you up once; Pro adds credits every month.",
    reason: "You get this because you own the Meerko workspace these credits belong to.",
    unsubscribe: false,
  }),
};

export const paymentFailed: LifecycleEmail = {
  key: "payment-failed",
  name: "Pro renewal payment failed",
  // Built in dev on 2026-12-12 (#156): payment_failed → this email → exit, `trigger_masking` on
  // `event.properties.invoice` (90 days) so each renewal sends once. The prd workflow, the same graph, was made on
  // 2026-12-12 as a draft: Iker enables it after the release with this code (copy OKed by him on #156).
  targets: {
    dev: { workflowId: "01a26a07-76b2-0000-d380-b621b7617b34", actionId: "email_payment_failed" },
    prd: { workflowId: "01a26a14-08b5-0000-785b-78f076fa7fb0", actionId: "email_payment_failed" },
  },
  trigger: { event: "payment_failed", skipIf: "an email already went for this invoice (masked on event.properties.invoice)" },
  sender: "meerko",
  category: "transactional",
  subject: "Your Meerko Pro payment didn't go through",
  preheader: "Update your card to keep Pro: Stripe will try again.",
  ...layout({
    kind: "notice",
    hero: { name: "payment-failed", alt: "A bank card whose Meerko Pro renewal was declined" },
    preheader: "Update your card to keep Pro: Stripe will try again.",
    headline: "Your Pro renewal didn't go through",
    broken: true,
    blocks: [
      p("We couldn't charge your card {{ event.properties.amount }} to renew Meerko Pro. Stripe will try it again {{ event.properties.next_attempt | default: \"in a few days\" }}."),
      p("Pro and its credits stay on while Stripe retries. If the last retry fails too, Pro ends and the workspace moves to Free: one mailbox, and Pro's monthly credits lapse. Credits you bought stay."),
      button("Update your card", `${SETTINGS_URL}#billing`),
    ],
    help: "Think the charge is wrong? Reply to this email and I'll look into it.",
    reason: "You get this because you own the Meerko workspace that pays for Pro.",
    unsubscribe: false,
  }),
};
