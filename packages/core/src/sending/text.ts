import { createHash } from "node:crypto";

type Step = { subject: string | null; body: string };

/** What renderEmail fills in for a step: its body, and the first subject, which follow-ups reply to. Null past the last one. */
const textAt = (steps: Step[], i: number) => (steps[i] ? JSON.stringify([steps[0]!.subject, steps[i].body]) : null);

/** The positions whose email isn't the same after a change of steps, with those that appeared or are gone. */
export const changedPositions = (before: Step[], after: Step[]) =>
  Array.from({ length: Math.max(before.length, after.length) }, (_, i) => i).filter((i) => textAt(before, i) !== textAt(after, i));

/** Names a sequence's text, so an approval can say which text it's for. The same text always has the same name. */
export const textVersion = (steps: Step[]) =>
  createHash("sha256")
    .update(JSON.stringify(steps.map((_, i) => textAt(steps, i))))
    .digest("base64url")
    .slice(0, 16);
