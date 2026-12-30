import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

const root = path.join(import.meta.dirname, "../../../..");

/** Where things are: mailboxes, your agent, sending, notifications and the CRM in Connections; the rest in Settings. */
const WRONG = [
  /Connections(<\/L>)? → (Connected apps|Slack|API keys|Manage billing)/,
  /(Plan & credits|Plan &amp; credits|Provider keys|ideal customer|same list|store one per workspace) in Connections/,
  /(Icypeas key|Firecrawl key|rename a workspace)[^.]*in Connections/,
  /(turn it|digest)[^.]*in Settings/i,
  /see Settings|Settings → (Slack|Wake your agent|Mailboxes|Connected apps|Notifications)/,
];

it("texts and links name the page where the thing is", () => {
  const files = execFileSync("git", ["ls-files", ".env.example", "*.md", "apps", "packages", "integrations"], { cwd: root, encoding: "utf8" })
    .split("\n")
    .filter((f) => /\.(tsx?|md|json)$|\.env\.example$/.test(f) && !/\.test\.tsx?$|migrations\//.test(f));
  expect(files.length).toBeGreaterThan(300);
  const found = files.flatMap((f) => {
    // One line, so a sentence broken over two is read whole.
    const text = readFileSync(path.join(root, f), "utf8").replace(/\s+/g, " ");
    return WRONG.flatMap((re) => text.match(re)?.[0] ?? []).map((m) => `${f}: ${m.slice(0, 120)}`);
  });
  expect(found).toEqual([]);
});
