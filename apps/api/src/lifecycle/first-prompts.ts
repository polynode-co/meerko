import { firstPrompts as promptsFor } from "@meerko/sdk/first-prompts";
import { CONNECTED_SINCE_RECORDED, MCP_TOOL_CALLED_PROPERTY, MILESTONES } from "./sequence.ts";
import { APP_URL, button, layout, p, prompt } from "./shell.ts";
import type { LifecycleEmail } from "./types.ts";

/**
 * A day after someone connects Meerko to their AI without asking it for anything (#246): what to type, with the same
 * prompts as the page after connecting (@meerko/sdk/first-prompts). Someone who has said who they sell to gets the
 * prompts that use it; the ICP itself isn't on the PostHog person, so its contents aren't named here.
 */
const emailLayout = (icpSet: boolean) =>
  layout({
    kind: "note",
    hero: { name: "find-leads", alt: "A list of leads that fit your customer profile" },
    preheader: "Copy one of these into your AI to get started.",
    headline: "Meerko is connected. Here's what to ask",
    blocks: [
      p("You connected Meerko to your AI, but haven't asked it for anything yet. Paste one of these into the AI you connected:"),
      ...promptsFor({ icp: icpSet ? {} : null }).map(prompt),
      button("Open Meerko", APP_URL),
    ],
    help: "Not working, or not sure what to ask? Reply to this email: I read every one.",
    reason: "You get this once, because you connected Meerko to your AI.",
    unsubscribe: true,
  });

const byIcp = (render: (icpSet: boolean) => string) =>
  `{% if person.properties.${MILESTONES.icp_set.property} == blank %}${render(false)}{% else %}${render(true)}{% endif %}`;

export const firstPrompts: LifecycleEmail = {
  key: "first-prompts",
  name: "Connected, nothing asked yet: first prompts",
  // The graph, the same in dev and prd: ai_client_connected (not the CLI) → wait 1 day → branch on `mcp_tool_called_at` →
  // exit (set), or branch on `ai_client_connected_at` → this email (after `TOOL_CALLS_RECORDED_SINCE`) → exit, or exit;
  // `trigger_masking` once per person. Built in prd on 2027-01-01 (#360) as a draft: Iker switches it on. The onboarding's
  // day-1 email skips whoever this one goes to (`FIRST_PROMPTS_DUE`), so its staged draft is published right after.
  targets: {
    prd: { workflowId: "01a2d0b3-7625-0000-a466-6190b3f05fd6", actionId: "email_first_prompts" },
    dev: { workflowId: "01a2c0e1-2dbc-0000-bb71-a52a617f62b4", actionId: "email_first_prompts" },
  },
  trigger: {
    event: "ai_client_connected",
    after: "1 day",
    skipIf: "they have called any MCP tool, before or since; the Meerko CLI connecting doesn't count; or they first connected before tool calls were recorded; once per person",
    unlessSet: [MCP_TOOL_CALLED_PROPERTY],
    onlyAfter: CONNECTED_SINCE_RECORDED,
  },
  sender: "iker",
  category: "marketing",
  subject: "What to ask your AI, now Meerko is connected",
  preheader: "Copy one of these into your AI to get started.",
  html: byIcp((s) => emailLayout(s).html),
  text: byIcp((s) => emailLayout(s).text),
};
