import { firstPrompts as promptsFor } from "@meerko/sdk/first-prompts";
import { MCP_TOOL_CALLED_PROPERTY, MILESTONES } from "./sequence.ts";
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
  // The dev graph, a draft built on 2026-12-29: ai_client_connected (not the CLI) → wait 1 day → branch on
  // `mcp_tool_called_at` → exit (set), or this email → exit; `trigger_masking` once per person. prd has no copy yet.
  // The onboarding's day-1 email skips whoever this one goes to (`FIRST_PROMPTS_DUE`): build both changes in prd together.
  targets: {
    dev: { workflowId: "01a2c0e1-2dbc-0000-bb71-a52a617f62b4", actionId: "email_first_prompts" },
  },
  trigger: {
    event: "ai_client_connected",
    after: "1 day",
    skipIf: "they have called any MCP tool, before or since; the Meerko CLI connecting doesn't count; once per person",
    unlessSet: [MCP_TOOL_CALLED_PROPERTY],
  },
  sender: "iker",
  category: "marketing",
  subject: "What to ask your AI, now Meerko is connected",
  preheader: "Copy one of these into your AI to get started.",
  html: byIcp((s) => emailLayout(s).html),
  text: byIcp((s) => emailLayout(s).text),
};
