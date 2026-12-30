import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

const root = path.join(import.meta.dirname, "../../../..");

/** Everything is in Settings: Connections is a group of its parts, not a page. */
const WRONG = [/Connections(<\/L>)? →/, /\b(in|from|to|under) (<L href="[^"]*">)?Connections\b/, /Connections page/, /see Connections/];

/** The person's AI has one name. The public home, comparison and search pages, and comments, may say agent. */
const AI_NAMES = [/\byour (own )?agents?\b(?!-)/i, /\bask the agent\b/i, /\bagent (drafted|connected|pending)\b/i];
const SAYS_YOUR_AI = /^(apps\/web\/src\/(app\/(app|onboarding|oauth|docs)|components\/(app|ui)|lib\/(docs|onboarding|connect-agents))|apps\/api\/(src|posthog)|packages\/(core|mcp|cli)\/src)/;

it("texts name the page where the thing is, and the person's AI the same way", () => {
  const files = execFileSync("git", ["ls-files", ".env.example", "*.md", "apps", "packages", "integrations"], { cwd: root, encoding: "utf8" })
    .split("\n")
    .filter((f) => /\.(tsx?|md|json)$|\.env\.example$/.test(f) && !/\.test\.tsx?$|migrations\//.test(f));
  expect(files.length).toBeGreaterThan(300);
  const found = files.flatMap((f) => {
    // One line, so a sentence broken over two is read whole.
    const text = readFileSync(path.join(root, f), "utf8").replace(/\s+/g, " ");
    return [...WRONG, ...(SAYS_YOUR_AI.test(f) ? AI_NAMES : [])].flatMap((re) => text.match(re)?.[0] ?? []).map((m) => `${f}: ${m.slice(0, 120)}`);
  });
  expect(found).toEqual([]);
});
