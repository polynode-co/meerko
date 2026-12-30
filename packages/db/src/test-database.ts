// Vitest globalSetup for the packages with database tests (*.db.test.ts). DATABASE_URL only names the server: every
// worker gets its own scratch database there, migrated from nothing and dropped at the end, so the tests never touch
// the database the URL names, and files running at once (or core's and the API's suites) can't see each other's
// workspaces. test-database-worker.ts points each worker at its own. Without DATABASE_URL, those tests skip.
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import type { TestProject } from "vitest/node";

export default async function setup(project: TestProject) {
  const url = process.env.DATABASE_URL;
  if (!url) return;
  const prefix = `meerko_test_${randomBytes(4).toString("hex")}`;
  const at = (name: string) => Object.assign(new URL(url), { pathname: `/${name}` }).href;
  const names = Array.from({ length: project.vitest.config.maxWorkers }, (_, i) => `${prefix}_${i + 1}`);

  const server = postgres(url, { max: 1, onnotice: () => {} });
  const teardown = async () => {
    for (const name of [...names, prefix]) await server.unsafe(`drop database if exists ${name} with (force)`);
    await server.end();
  };
  try {
    await server.unsafe(`create database ${prefix}`);
    const template = postgres(at(prefix), { max: 1, onnotice: () => {} });
    await migrate(drizzle(template), { migrationsFolder: fileURLToPath(new URL("../migrations", import.meta.url)) });
    await template.end();
    for (const name of names) await server.unsafe(`create database ${name} template ${prefix}`);
  } catch (err) {
    await teardown().catch(() => {});
    throw err;
  }
  // Workers start after this and inherit it.
  process.env.MEERKO_TEST_DATABASES = at(prefix);
  return teardown;
}
