#!/usr/bin/env -S npx tsx
import { randomBytes } from "node:crypto";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { instrument } from "@posthog/mcp";
import { PostHog } from "posthog-node";
import { MeerkoClient } from "@meerko/sdk";
import { MCP_ANALYTICS_OPTIONS } from "./analytics.ts";
import { createModernServer, mcpConfirmFormEnabled, mcpSkillsEnabled } from "./modern.ts";
import { createServer } from "./server.ts";

MeerkoClient.channel = "mcp";
let client: MeerkoClient | undefined;
const getClient = () => (client ??= MeerkoClient.fromEnv());
/** Adds analytics to a server, when they're on. */
let instrumented = <T extends object>(server: T): T => server;

// Analytics are off unless POSTHOG_API_KEY is set: a self-hosted install sends nothing anywhere.
// Meerko Cloud's hosted /mcp is instrumented on the API side instead.
const key = process.env.POSTHOG_API_KEY;
if (key) {
  // Sent one by one: agents end stdio servers abruptly, so a batch waiting in memory would be lost.
  const posthog = new PostHog(key, { host: process.env.POSTHOG_HOST || "https://eu.i.posthog.com", flushAt: 1, flushInterval: 0 });
  let workspace: Promise<{ id: string; name: string } | null> | undefined;
  instrumented = (server) => {
    instrument(server, posthog, {
      ...MCP_ANALYTICS_OPTIONS,
      // The key acts on one workspace; look it up once.
      identify: async () => {
        workspace ??= getClient()
          .me()
          .then((me) => me.workspace)
          .catch(() => null);
        const ws = await workspace;
        return ws ? { distinctId: ws.id, properties: { workspace_name: ws.name }, groups: { workspace: ws.id } } : null;
      },
      eventProperties: async () => ({ app_env: process.env.APP_ENV || "local", surface: "mcp" }),
      // stdout carries the protocol, so warnings go to stderr.
      logger: (message) => console.error(`[posthog-mcp] ${message}`),
    });
    return server;
  };
  const flush = async () => {
    await posthog.shutdown().catch(() => {});
    process.exit(0);
  };
  process.once("SIGINT", flush);
  process.once("SIGTERM", flush);
  process.stdin.once("end", flush);
}

const skills = mcpSkillsEnabled();
// One process serves one person, so a key made here is enough to check their answers.
const confirm = mcpConfirmFormEnabled() ? { key: randomBytes(32), principal: "stdio" } : undefined;
if (skills || confirm) {
  // The skills need MCP revision 2026-07-28 (modern.ts). A client that opens on an earlier one gets the same tools and
  // prompts without them, and the form before sending or deleting if it shows forms.
  const { serveStdio } = await import("@modelcontextprotocol/server/stdio");
  serveStdio(async ({ era }) => instrumented(await createModernServer(getClient, { skills: skills && era === "modern", confirm })));
} else {
  await instrumented(createServer(getClient)).connect(new StdioServerTransport());
}
