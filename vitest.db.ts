import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const file = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** Vitest config of the packages with database tests (*.db.test.ts): see packages/db/src/test-database.ts. */
export default defineConfig({
  test: {
    globalSetup: file("./packages/db/src/test-database.ts"),
    setupFiles: file("./packages/db/src/test-database-worker.ts"),
    // A slow machine isn't a failure: the default 5 seconds ran out on busy ones.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
