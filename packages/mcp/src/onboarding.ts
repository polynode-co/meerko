// First-run guidance through MCP. Someone who signs up from Claude or ChatGPT sees the login, "about you" and consent
// pages, then goes straight back to their AI and never opens the dashboard, where the getting-started checklist is.
// So the results an agent reads first (get_workspace, list_tables, find_leads, enrich_rows, list_mailboxes) carry
// the next step while the workspace hasn't started its first sequence, and a note when credits run low: the same
// steps, in the same order, as the dashboard's checklist and the onboarding emails (GET /v1/onboarding).
//
// Written for the agent, not the user: it says what the step is, which tools do it, and what needs the user's OK. No
// web addresses in the step guides: tools that need the user in a browser (manage_mailbox connect) return their own
// links. The credits note carries the link to buy credits on Meerko Cloud (GET /v1/onboarding's buy_url), and
// `connect_mailbox` the mailbox sign-in links, since people who live in their AI client find leads without ever asking
// to connect a mailbox (#216).
import type { MeerkoClient, Onboarding, OnboardingStep } from "@meerko/sdk";

export const NEXT_STEP_GUIDE: Record<OnboardingStep, string> = {
  connect_ai:
    "This workspace has no AI client connected yet. You are one, so this step completes on its own; carry on with what the user asked.",
  find_leads:
    "This workspace has no leads yet, so the usual first step is finding them: ask the user for their website and read it with read_website, agree with them who they sell to (set_icp), then find_leads (count_only first is free; each lead found costs 1 credit).",
  find_emails:
    "The workspace has leads but none has an email yet. Next is finding them: enrich_rows on the table (5 credits per email found, misses are free), with min_icp_score to spend only on good fits. Say what it will cost before running it on many rows.",
  connect_mailbox:
    "The leads have emails, but no mailbox is connected, so nothing can be sent. Next: manage_mailbox with action connect, which returns the Microsoft or Google sign-in link the user opens to connect Outlook or Gmail, or says when the inbox is connected from the Meerko dashboard instead.",
  start_sequence:
    "Leads and a mailbox are ready, and no sequence has started yet. Next: draft a short sequence with manage_sequence (create), show the user a preview (list_sequences view preview), enroll the leads, and start it with start_sequence only once the user says so.",
};

export const CREDITS_LOW_NOTE =
  "The workspace's credits are running low. Searches and email finding stop when they run out; sending and replies keep working. Tell the user once: they top up in the Meerko dashboard.";

/** The low-credits note, with the link to buy credits when there is one (Meerko Cloud). */
export function creditsLowNote(buyUrl?: string): string {
  return buyUrl ? CREDITS_LOW_NOTE.replace(/in the Meerko dashboard\.$/, `here: ${buyUrl}`) : CREDITS_LOW_NOTE;
}

/** What a result carries: the next step and, when it applies, the credits note. Nothing once both are clear. */
export function firstRunFields(onboarding: Onboarding): { next_step?: { step: OnboardingStep; guide: string }; credits_note?: string } {
  return {
    ...(onboarding.next_step ? { next_step: { step: onboarding.next_step, guide: NEXT_STEP_GUIDE[onboarding.next_step] } } : {}),
    ...(onboarding.credits_low ? { credits_note: creditsLowNote(onboarding.buy_url) } : {}),
  };
}

/**
 * The result with the first-run fields added. A failed onboarding read leaves the result as it is: the guidance is
 * a hint, and the tool's own answer matters more. Arrays and results that already say what's next are left alone.
 */
export async function withFirstRun<T>(client: MeerkoClient, result: T): Promise<T> {
  if (!result || typeof result !== "object" || Array.isArray(result) || "next_step" in result) return result;
  try {
    return { ...result, ...firstRunFields(await client.getOnboarding()) };
  } catch {
    return result;
  }
}

/** The mailbox step an answer ends with: what's missing and how it's connected, with the sign-in links this server has. */
export interface MailboxStep {
  note: string;
  gmail_sign_in_url?: string;
  outlook_sign_in_url?: string;
}

/**
 * `connect_mailbox` while the workspace has no mailbox, nothing once it has one. The links are the ones manage_mailbox
 * connect returns: sign-in links only (#186), so an inbox without one is connected from the dashboard. Making a link
 * stores nothing. A link that can't be made is left out, and if the server can't say what it offers so is the step.
 */
export async function mailboxStep(client: MeerkoClient, onboarding: Onboarding): Promise<{ connect_mailbox?: MailboxStep }> {
  if (onboarding.milestones?.mailbox_connected !== false) return {};
  const options = await client.mailboxConnectOptions().catch(() => null);
  if (!options) return {};
  const link = (made: Promise<{ url: string }>) => made.then((r) => r.url).catch(() => undefined);
  const [gmail, outlook] = await Promise.all([
    options.oauth ? link(client.connectGmail()) : undefined,
    options.outlook ? link(client.connectOutlook()) : undefined,
  ]);
  const note = ["No mailbox is connected to this workspace yet, and emailing leads needs one."];
  if (gmail || outlook) {
    const offered = [gmail && "Gmail", outlook && "Outlook"].filter(Boolean).join(" or ");
    note.push(`${offered} connects with the sign-in link here, which works for 10 minutes; manage_mailbox (connect) makes a new one.`);
  }
  if (!gmail) note.push(`${outlook ? "Gmail" : "A mailbox"} can be connected from the Meerko dashboard.`);
  return {
    connect_mailbox: { note: note.join(" "), ...(gmail ? { gmail_sign_in_url: gmail } : {}), ...(outlook ? { outlook_sign_in_url: outlook } : {}) },
  };
}

/** The first-run fields, ending with the mailbox step. `next_step` is left out when it would say the same thing twice. */
export async function firstRunWithMailbox(client: MeerkoClient, onboarding: Onboarding) {
  const { next_step, ...rest } = firstRunFields(onboarding);
  const mailbox = await mailboxStep(client, onboarding);
  const repeated = mailbox.connect_mailbox && next_step?.step === "connect_mailbox";
  return { ...(next_step && !repeated ? { next_step } : {}), ...rest, ...mailbox };
}

/**
 * The result ending with the mailbox step (find_leads, enrich_rows, import_rows), and with `firstRun` the other
 * first-run fields before it. Like withFirstRun, a failed onboarding read leaves the result as it is.
 */
export async function withMailboxStep<T>(client: MeerkoClient, result: T, opts: { firstRun?: boolean } = {}): Promise<T> {
  if (!result || typeof result !== "object" || Array.isArray(result)) return result;
  try {
    const onboarding = await client.getOnboarding();
    return { ...result, ...(await (opts.firstRun ? firstRunWithMailbox : mailboxStep)(client, onboarding)) };
  } catch {
    return result;
  }
}
