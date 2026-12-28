/** Where a request came from, as the `channel` of an analytics event. */
export type Channel = "web" | "mcp" | "cli" | "api";

/**
 * AI clients by what their name or user agent contains, first match wins. Names are free text a client picks, so
 * analytics only gets one of these or `other`.
 */
const CLIENTS: [string, RegExp][] = [
  ["claude_code", /claude[\s_-]?code/i],
  ["claude", /claude|anthropic/i],
  ["codex", /codex/i],
  ["chatgpt", /chatgpt|openai/i],
  ["cursor", /cursor/i],
  ["gemini", /gemini/i],
  ["windsurf", /windsurf/i],
  ["vscode", /vs\s?code|visual studio code|copilot/i],
  ["perplexity", /perplexity/i],
  ["muse", /\bmuse\b/i],
];

/** The first of `names` that is a known AI client, else `other`; `unknown` when there's no name at all. */
export function clientName(...names: (string | null | undefined)[]): string {
  const given = names.filter((n): n is string => !!n?.trim());
  for (const name of given) for (const [id, re] of CLIENTS) if (re.test(name)) return id;
  return given.length ? "other" : "unknown";
}

/**
 * The channel properties of a /v1 request. `mcpClient` is set by the hosted /mcp on its in-process calls, which carry
 * the caller's own credential; a dashboard request carries a session. `declared` is the SDK's x-meerko-channel header
 * (the CLI and the stdio MCP server). It's only a label for analytics: it grants nothing.
 */
export function requestChannel(r: { mcpClient?: string; session: boolean; declared?: string }): { channel: Channel; client_name?: string } {
  if (r.mcpClient) return { channel: "mcp", client_name: r.mcpClient };
  if (r.session) return { channel: "web" };
  if (r.declared === "mcp") return { channel: "mcp", client_name: "unknown" };
  return { channel: r.declared === "cli" ? "cli" : "api" };
}
