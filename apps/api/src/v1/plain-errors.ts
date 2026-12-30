import type { z } from "zod";

/**
 * Why a request was refused, in a sentence a person can act on. The dashboard shows it as it is, under the form it came
 * from. Fields people fill in there have a plain name; the rest keep their own, for whoever calls the API or its tools.
 */

const NAMES: Record<string, string> = {
  name: "The name",
  brief: "The brief",
  body: "The text",
  subject: "The subject",
  summary: "The ideal customer line",
  password: "The password",
  display_name: "The sender name",
  key: "The key",
};

/** Sentences for a field whose limits don't read well as "at least 1". */
const WHOLE: Record<string, string> = {
  "cadence.days": "Pick at least one day.",
  countries: "Countries are two-letter codes, like ES, US or GB.",
};

type Issue = z.core.$ZodIssue;

const upper = (s: string) => s.replace(/^the /, "The ");

function sentence(issue: Issue): string {
  // A list item is said with its list: `steps.0.body` is "steps 1, the text".
  const path = issue.path.map(String);
  const keys = path.filter((p) => !/^\d+$/.test(p));
  const last = keys.at(-1);
  const item = issue.path.find((p) => typeof p === "number");
  const known = last && NAMES[last];
  const field = !last ? "The request" : known ? (item !== undefined ? `${keys[0]} ${Number(item) + 1}: ${known.toLowerCase()}` : known) : path.join(".");

  if (issue.code === "custom") return issue.message.replace(/([^.!?])$/, "$1.");
  if (issue.code === "invalid_format" && issue.format === "email") return "Enter a full email address, like name@company.com.";
  if (issue.code === "too_small" && issue.origin === "array" && WHOLE[keys.join(".")]) return WHOLE[keys.join(".")]!;
  if (issue.code === "invalid_format" && last === "countries") return WHOLE.countries!;

  switch (issue.code) {
    case "too_small": {
      if (issue.origin === "string") return Number(issue.minimum) <= 1 ? `${field} can't be empty.` : `${field} is too short: use at least ${issue.minimum} characters.`;
      if (issue.origin === "array") return Number(issue.minimum) <= 1 ? `${field} can't be empty.` : `${field} needs at least ${issue.minimum} items.`;
      return `${field} must be ${issue.inclusive === false ? "more than" : "at least"} ${issue.minimum}.`;
    }
    case "too_big": {
      const max = Number(issue.maximum).toLocaleString("en");
      if (issue.origin === "string") return `${field} is too long: use up to ${max} characters.`;
      if (issue.origin === "array") return `${field} has too many items: use up to ${max}.`;
      return issue.inclusive === false ? `${field} must be less than ${max}.` : `${field} can be at most ${max}.`;
    }
    case "invalid_type":
      // Zod says "received undefined" only in its message.
      if (/received undefined$/.test(issue.message)) return `${field} is missing.`;
      return issue.expected === "int" ? `${field} must be a whole number.` : `${field} must be ${/^[aeiou]/.test(issue.expected) ? "an" : "a"} ${issue.expected}.`;
    case "invalid_value":
      return `${field} must be ${issue.values.length === 1 ? "" : "one of: "}${issue.values.map(String).join(", ")}.`;
    case "invalid_format":
      return `${field} isn't a valid ${issue.format === "url" ? "web address" : "value"}.`;
    case "unrecognized_keys":
      return `${field} has fields Meerko doesn't know: ${issue.keys.join(", ")}.`;
    default:
      return `${field} isn't valid.`;
  }
}

export function plainError(error: { issues: readonly Issue[] }): string {
  return [...new Set(error.issues.map((i) => upper(sentence(i))))].join(" ");
}
