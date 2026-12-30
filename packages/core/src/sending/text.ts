import { createHash } from "node:crypto";

type Step = { subject: string | null; body: string };

/** What an email takes from the steps: its body, and the first subject, which follow-ups reply to. Null past the last one. */
const textAt = (steps: Step[], i: number) => (steps[i] ? JSON.stringify([steps[0]!.subject, steps[i].body]) : null);

/** What a change of steps does to the emails: whether the first subject is another one, which bodies are, and which steps appeared or are gone. */
export function stepChanges(before: Step[], after: Step[]) {
  const positions = Array.from({ length: Math.max(before.length, after.length) }, (_, i) => i);
  return {
    subject: before[0]?.subject !== after[0]?.subject,
    bodies: positions.filter((i) => before[i] && after[i] && before[i].body !== after[i].body),
    moved: positions.filter((i) => !before[i] !== !after[i]),
  };
}

const version = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("base64url").slice(0, 16);

/** Names a sequence's text, so an approval can say which text it's for. The same text always has the same name. */
export const textVersion = (steps: Step[]) => version(steps.map((_, i) => textAt(steps, i)));

/** Names the steps as a whole, delays too: someone editing them sends it back, so they don't save over a change they haven't seen. */
export const stepsVersion = (steps: (Step & { delayDays: number })[]) => version(steps.map((s) => [s.subject, s.body, s.delayDays]));
