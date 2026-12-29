import { createHash } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { instrument } from "@posthog/mcp";
import { PostHog } from "posthog-node";
import type { MeerkoClient } from "@meerko/sdk";
import { TOOL_ANNOTATIONS } from "@meerko/mcp/annotations";
import { MCP_ANALYTICS_OPTIONS } from "@meerko/mcp/analytics";
import { answerModern, createModernServer, isModernRequest, mcpSkillsEnabled } from "@meerko/mcp/modern";
import { createServer } from "@meerko/mcp/server";
import { skillText, WORKFLOWS } from "@meerko/mcp/workflows";
import { describe, expect, it } from "vitest";

// Meerko's workflows as skills over MCP (#252): the Skills extension, served only on MCP revision 2026-07-28.

const REVISION = "2026-07-28";
const EXTENSION = "io.modelcontextprotocol/skills";
const nothingCalled = () => {
  throw new Error("nothing is called");
};

/** A request on 2026-07-28: every one carries its version, client and capabilities, and names its method in headers. */
function modernRequest(method: string, params: Record<string, unknown> = {}) {
  const rpc = {
    jsonrpc: "2.0",
    id: 1,
    method,
    params: {
      ...params,
      _meta: {
        "io.modelcontextprotocol/protocolVersion": REVISION,
        "io.modelcontextprotocol/clientInfo": { name: "test", version: "0" },
        "io.modelcontextprotocol/clientCapabilities": {},
      },
    },
  };
  const name = params.name ?? params.uri;
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    "mcp-protocol-version": REVISION,
    "mcp-method": method,
    ...(typeof name === "string" ? { "mcp-name": name } : {}),
  };
  return { rpc, request: new Request("http://localhost/mcp", { method: "POST", headers, body: JSON.stringify(rpc) }) };
}

async function ask(method: string, params: Record<string, unknown> = {}, opts: { client?: () => MeerkoClient; analytics?: boolean } = {}) {
  const { rpc, request } = modernRequest(method, params);
  const res = await answerModern(request, rpc, async () => {
    const server = await createModernServer(opts.client ?? nothingCalled);
    if (opts.analytics) instrument(server, new PostHog("phc_test", { disabled: true }), { ...MCP_ANALYTICS_OPTIONS, logger: () => {} });
    return server;
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (await res.json()) as { result?: any; error?: { code: number; message: string } };
}

/** What a client on an earlier revision gets: today's server. */
async function earlier() {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createServer(nothingCalled).connect(serverSide);
  const client = new Client({ name: "test", version: "0" });
  await client.connect(clientSide);
  return client;
}

type Entry = { uri: string; frontmatter: { name: string; description: string }; resources: { uri: string; digest: string; size: number }[] };
const listSkills = async () => (await ask("skills/list")).result.skills as Entry[];
const readSkill = async (uri: string) => (await ask("resources/read", { uri })).result.contents[0].text as string;

describe("the flag", () => {
  it("is on in Meerko Cloud's dev, and off in prd and on any other server", () => {
    expect(mcpSkillsEnabled({ APP_ENV: "dev" })).toBe(true);
    for (const APP_ENV of ["prd", "local", "", undefined]) expect(mcpSkillsEnabled({ APP_ENV }), String(APP_ENV)).toBe(false);
  });

  it("MEERKO_MCP_SKILLS decides when it's set", () => {
    expect(mcpSkillsEnabled({ APP_ENV: "prd", MEERKO_MCP_SKILLS: "1" })).toBe(true);
    expect(mcpSkillsEnabled({ APP_ENV: "dev", MEERKO_MCP_SKILLS: "0" })).toBe(false);
  });
});

describe("skills over MCP", () => {
  it("server/discover offers 2026-07-28 and declares the extension", async () => {
    const { result } = await ask("server/discover");
    expect(result.supportedVersions).toContain(REVISION);
    expect(result.capabilities.extensions).toHaveProperty([EXTENSION]);
    expect(result.capabilities.resources).toBeDefined();
  });

  it("promises no change notifications, so no client holds a stream open", async () => {
    const { capabilities } = (await ask("server/discover")).result;
    for (const list of ["tools", "prompts", "resources"]) expect(capabilities[list].listChanged, list).toBe(false);
    expect((await ask("subscriptions/listen", { notifications: { toolsListChanged: true } })).error).toBeDefined();
  });

  it("lists one skill per prompt, by the same name", async () => {
    const { result } = await ask("skills/list");
    expect(result).toMatchObject({ resultType: "complete", cacheScope: "public" });
    expect(result.ttlMs).toBeGreaterThan(0);
    const { prompts } = await (await earlier()).listPrompts();
    expect((result.skills as Entry[]).map((s) => s.frontmatter.name).sort()).toEqual(prompts.map((p) => p.name).sort());
  });

  it("serves the files its listing describes: same bytes, same front matter", async () => {
    for (const skill of await listSkills()) {
      const text = await readSkill(skill.uri);
      const bytes = Buffer.from(text);
      expect(skill.uri).toBe(`skill://${skill.frontmatter.name}/SKILL.md`);
      expect(skill.resources).toEqual([{ uri: skill.uri, size: bytes.length, digest: `sha256:${createHash("sha256").update(bytes).digest("hex")}` }]);
      expect(text.startsWith(`---\nname: ${skill.frontmatter.name}\ndescription: ${JSON.stringify(skill.frontmatter.description)}\n---\n`)).toBe(true);
      expect((await ask("skills/get", { uri: skill.uri })).result.skill).toEqual(skill);
    }
  });

  it("answers an unknown skill with invalid params", async () => {
    expect((await ask("skills/get", { uri: "skill://nope/SKILL.md" })).error?.code).toBe(-32602);
    expect((await ask("resources/read", { uri: "skill://nope/SKILL.md" })).error?.code).toBe(-32602);
  });

  it("lists the skills with analytics on too, as the hosted /mcp serves them", async () => {
    expect((await ask("skills/list", {}, { analytics: true })).result).toEqual((await ask("skills/list")).result);
  });
});

describe("what the skills say", async () => {
  const texts = Object.fromEntries(await Promise.all((await listSkills()).map(async (s) => [s.frontmatter.name, await readSkill(s.uri)] as const)));

  it("each carries its prompt's recipe word for word", () => {
    for (const w of WORKFLOWS) expect(texts[w.name], w.name).toContain(skillText(w));
  });

  /** The tools in the order a text first names them after `from`. */
  const order = (text: string, from: string, names: string[]) => {
    const flow = text.slice(text.indexOf(from));
    const at = names.map((n) => flow.indexOf(n));
    expect(at.every((i) => i >= 0), `${from} names ${names.join(", ")}`).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  };

  it("finding leads, first customers, a sequence and the pipeline walk from the ICP to a send the user approves", () => {
    for (const name of ["find-leads", "first-customers", "write-sequence", "pipeline"]) {
      order(texts[name]!, "## From an ideal customer", ["set_icp", "find_leads", "enrich_rows", "manage_sequence", 'view "preview"', "once I've approved", "start_sequence"]);
    }
  });

  it("replies go list, classify, draft, approve", () => {
    for (const name of ["triage-replies", "pipeline"]) order(texts[name]!, "## From a reply", ["list_replies", "classify_reply", "draft_reply", "approve_emails"]);
  });

  it("each says to ask before sending", () => {
    for (const [name, text] of Object.entries(texts)) expect(text, name).toContain("never start, approve or send an email I haven't told you to");
  });

  it("names only tools Meerko has", () => {
    // Words with an underscore are tool names, or one of these arguments and fields.
    const fields = ["count_only", "company_urn", "check_domains", "icp_reviews", "sending_mode"];
    for (const [name, text] of Object.entries(texts)) {
      const named = [...new Set(text.match(/\b[a-z]+(?:_[a-z]+)+\b/g))].filter((n) => !fields.includes(n));
      expect(named.filter((n) => !(n in TOOL_ANNOTATIONS)), name).toEqual([]);
    }
  });
});

describe("everything else a client sees stays the same", () => {
  it("tools and prompts on 2026-07-28 match the ones on earlier revisions", async () => {
    const client = await earlier();
    // The SDKs differ in the JSON Schema dialect they name and in v1's default `execution` field, not in what a tool takes.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const plain = ({ execution: _, inputSchema: { $schema: __, ...inputSchema }, ...tool }: any) => ({ ...tool, inputSchema });
    const modern = await ask("tools/list");
    expect(modern.result.tools.map(plain)).toEqual((await client.listTools()).tools.map(plain));
    expect((await ask("prompts/list")).result.prompts).toEqual((await client.listPrompts()).prompts);
  });

  it("analytics changes no tool on 2026-07-28", async () => {
    expect((await ask("tools/list", {}, { analytics: true })).result.tools).toEqual((await ask("tools/list")).result.tools);
  });

  it("clients on earlier revisions see no extension and no resources", async () => {
    const client = await earlier();
    expect(client.getServerCapabilities()?.extensions).toBeUndefined();
    expect(client.getServerCapabilities()?.resources).toBeUndefined();
    expect(client.getInstructions()).toBeUndefined();
    expect((await ask("server/discover")).result.instructions).toBeUndefined();
  });

  it("a tool call reaches Meerko, under a retired name too", async () => {
    const calls: unknown[][] = [];
    const fake = new Proxy({}, { get: (_, method: string) => async (...args: unknown[]) => (calls.push([method, ...args]), {}) }) as MeerkoClient;
    const call = async (name: string, args: Record<string, unknown>) => (await ask("tools/call", { name, arguments: args }, { client: () => fake })).result;
    expect((await call("manage_table", { action: "rename", table_id: "t1", name: "T" })).isError).toBeFalsy();
    expect((await call("rename_table", { table_id: "t1", name: "T" })).isError).toBeFalsy();
    expect(calls).toEqual([
      ["renameTable", "t1", "T"],
      ["renameTable", "t1", "T"],
    ]);
  });

  it("only requests on 2026-07-28 go to the new server", async () => {
    const { rpc, request } = modernRequest("tools/list");
    expect(await isModernRequest(request, rpc)).toBe(true);
    for (const method of ["initialize", "tools/list", "prompts/get", "notifications/initialized"]) {
      const old = { jsonrpc: "2.0", id: 1, method, params: {} };
      const req = new Request("http://localhost/mcp", { method: "POST", headers: { "content-type": "application/json", "mcp-protocol-version": "2025-11-25" }, body: JSON.stringify(old) });
      expect(await isModernRequest(req, old), method).toBe(false);
    }
  });
});
