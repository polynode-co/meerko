#!/usr/bin/env -S npx tsx
import { MeerkoClient } from "@meerko/sdk";
import { program } from "./program.ts";

MeerkoClient.channel = "cli";

program.parseAsync().catch((err: Error) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
