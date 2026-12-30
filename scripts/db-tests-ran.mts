// CI, after `pnpm test`: fails unless every database test (*.db.test.ts) ran. Without DATABASE_URL they skip and vitest
// still succeeds, which once hid them from every pull request (#322). Reads the JSON report each package's vitest wrote.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { relative } from "node:path";

type Report = { testResults: { name: string; assertionResults: { fullName: string; status: string }[] }[] };

const REPORT = ".turbo/vitest.json";
const files = execFileSync("git", ["ls-files", "*.db.test.ts"], { encoding: "utf8" }).split("\n").filter(Boolean);
const packages = [...new Set(files.map((f) => f.split("/").slice(0, 2).join("/")))];
const results = new Map(
  packages
    .map((p) => `${p}/${REPORT}`)
    .filter((path) => existsSync(path))
    .flatMap((path) => (JSON.parse(readFileSync(path, "utf8")) as Report).testResults)
    .map((r) => [relative(process.cwd(), r.name), r.assertionResults]),
);

const problems: string[] = [];
let ran = 0;
for (const file of files) {
  const tests = results.get(file) ?? [];
  if (!tests.length) problems.push(`${file}: no test ran`);
  for (const t of tests) {
    if (t.status === "passed") ran++;
    else problems.push(`${file}: "${t.fullName}" ${t.status}`);
  }
}
if (!files.length) problems.push("no *.db.test.ts file found");

console.log(`Database tests: ${ran} ran and passed, in ${files.length} files.`);
if (problems.length) {
  console.log(`::error::${problems.length} database tests did not run or did not pass.`);
  for (const p of problems) console.log(`  ${p}`);
  process.exit(1);
}
