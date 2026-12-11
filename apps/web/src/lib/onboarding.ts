import type { OnboardingStep } from "@meerko/sdk";

// The getting-started steps as the dashboard says them: the Overview's checklist (components/app/getting-started.tsx)
// and the empty states' "Next" links. The steps and which is next come from GET /v1/onboarding.

export const STEP_TITLE: Record<OnboardingStep, string> = {
  connect_ai: "Connect your AI",
  find_leads: "Find your first leads",
  find_emails: "Find their emails",
  connect_mailbox: "Connect your mailbox",
  start_sequence: "Start your first sequence",
};

export const STEP_SUB: Record<OnboardingStep, string> = {
  connect_ai: "Claude, ChatGPT, Cursor or any MCP client",
  find_leads: "People who fit who you sell to",
  find_emails: "A verified work email for each lead; misses are free",
  connect_mailbox: "Gmail, Outlook or any IMAP inbox you send from",
  start_sequence: "You approve every email before it goes",
};

/** Where each step is done in the dashboard. */
export const STEP_HREF: Record<OnboardingStep, string> = {
  connect_ai: "/app/settings#agent",
  find_leads: "/app/leads/find",
  find_emails: "/app/leads",
  connect_mailbox: "/app/settings?connect=gmail",
  start_sequence: "/app/sequences/new",
};

/** What to paste into the AI for a step: the same sentence the onboarding emails give. */
export const STEP_PROMPT: Partial<Record<OnboardingStep, string>> = {
  find_leads: "Use Meerko to find my first customers. My website is …",
  find_emails: "Find the work emails for the leads in my Meerko table.",
  start_sequence: "Draft a 3-step sequence for my leads and start it.",
};
