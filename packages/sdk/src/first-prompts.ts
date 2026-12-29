// Browser-safe, like constants.ts: no Node imports, so client components can use it.
import type { Icp } from "./index.ts";

/** What's known about the workspace when its first prompts are written. */
export interface FirstPromptsFor {
  /** Their website's host ("acme.com"). */
  website?: string | null;
  /** Who they sell to, once set; `{}` when it's set but its contents aren't at hand (the email). */
  icp?: Pick<Icp, "titles"> | null;
}

/** The find-leads request for someone Meerko knows nothing about yet: they fill in their website. */
export const FIND_FIRST_CUSTOMERS_PROMPT = "Use Meerko to find my first customers. My website is …";

/**
 * What to type into Claude, ChatGPT or any other AI once Meerko is connected to it: most people who connect never ask
 * for anything (#246). The page after connecting (apps/web/src/app/oauth/consent), the onboarding and the day-1 email
 * (apps/api/src/lifecycle/first-prompts.ts) all take them from here. Every prompt names Meerko, so the AI reaches for
 * its tools instead of answering from memory.
 */
export function firstPrompts({ website, icp }: FirstPromptsFor = {}): string[] {
  const titles = icp?.titles?.slice(0, 2).join(" or ");
  const find = website
    ? `Use Meerko to find 20 leads like my best customers. My website is ${website}.`
    : icp
      ? `Use Meerko to find 20 leads that fit who I sell to${titles ? `, such as ${titles}` : ""}.`
      : FIND_FIRST_CUSTOMERS_PROMPT;
  const learn = website
    ? `Use Meerko to read ${website} and tell me who I should sell to.`
    : icp
      ? "Use Meerko to count how many leads fit who I sell to, before we pick any."
      : "Use Meerko to read my website and tell me who I should sell to. It's …";
  return [find, learn, "Show me my Meerko workspace and what to do next."];
}
