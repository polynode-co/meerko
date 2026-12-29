// Meerko's workflows served as skills over MCP: the Skills extension, `io.modelcontextprotocol/skills`
// (https://modelcontextprotocol.io/extensions/skills/overview, #252). A client that speaks it lists the five skills
// with `skills/list`, and reads each SKILL.md with `resources/read` when it needs it, checked against the digest in
// the listing. The text comes from workflows.ts, the same source as the prompts and the plugins' skills.
//
// Clients load skills only on MCP revision 2026-07-28 (Claude: https://claude.com/docs/connectors/building/skills),
// which `@modelcontextprotocol/sdk` 1.x doesn't speak. So a request on that revision is served by this server, on
// `@modelcontextprotocol/server` 2.x, with the same tools and prompts (server.ts registers them), and every other
// request stays on the 1.x server exactly as before. With the flag off this server is never made: a client that asks
// for 2026-07-28 is refused, as always, and falls back to `initialize`.
import { createMcpHandler, isLegacyRequest, McpServer } from "@modelcontextprotocol/server";
import { memorySkillFiles, SkillsExtension } from "@modelcontextprotocol/server/ext/skills";
import type { MeerkoClient } from "@meerko/sdk";
import { createServer, SERVER_INFO } from "./server.ts";
import { servedSkillFile, WORKFLOWS } from "./workflows.ts";

/**
 * MEERKO_MCP_SKILLS: 1 turns the skills on, 0 off. Unset, they're on only where APP_ENV is "dev" (Meerko Cloud's dev),
 * so prd and self-hosted servers, whatever their APP_ENV, stay off until someone turns them on.
 */
export function mcpSkillsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const flag = env.MEERKO_MCP_SKILLS?.trim();
  return flag ? flag === "1" : env.APP_ENV?.trim() === "dev";
}

/** How long a client may keep the list and the files: they change only with a deploy, and are the same for everyone. */
const CACHE = { ttlMs: 600_000, cacheScope: "public" as const };

const skills = SkillsExtension.load(memorySkillFiles(Object.fromEntries(WORKFLOWS.map((w) => [`${w.name}/SKILL.md`, servedSkillFile(w)]))), {
  strict: true,
  cacheHint: CACHE,
});
// A skill that breaks the format fails where it's served (and in the tests), not as an unhandled rejection at import.
skills.catch(() => {});

// Nothing changes while a server runs, so no list announces changes: a client told otherwise would hold a stream open.
const FIXED = { listChanged: false };

/** Every Meerko tool and prompt on SDK 2.x, plus the skills unless `skills` is false (a client on an earlier revision). */
export async function createModernServer(client: () => MeerkoClient, opts: { skills?: boolean } = {}): Promise<McpServer> {
  const withSkills = opts.skills !== false;
  const server = new McpServer(SERVER_INFO, {
    capabilities: { tools: FIXED, prompts: FIXED, ...(withSkills ? { resources: FIXED } : {}) },
    ...(withSkills ? { extensions: [await skills] } : {}),
  });
  // The two SDKs' servers register tools and prompts the same way; their types don't know it.
  createServer(client, { server: server as unknown as NonNullable<NonNullable<Parameters<typeof createServer>[1]>["server"]> });
  return server;
}

/** Whether a request (its parsed body in `rpc`) is on revision 2026-07-28, so answerModern answers it and not the 1.x server. */
export const isModernRequest = async (request: Request, rpc: unknown) => !(await isLegacyRequest(request, rpc));

/** One HTTP request on revision 2026-07-28, answered as JSON by a server made for it. */
export async function answerModern(request: Request, rpc: unknown, server: () => Promise<McpServer>): Promise<Response> {
  // No list ever changes (FIXED), so there is nothing to subscribe to and no stream to hold open.
  const handler = createMcpHandler(server, { legacy: "reject", maxSubscriptions: 0 });
  try {
    return await handler.fetch(request, { parsedBody: rpc });
  } finally {
    await handler.close();
  }
}
