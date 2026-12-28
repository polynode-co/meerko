import { describe, expect, it } from "vitest";
import { clientName, requestChannel } from "./request-channel.ts";

describe("clientName", () => {
  it("names the AI client from its registered name, else its user agent", () => {
    expect(clientName("Claude Code (meerko)", "node")).toBe("claude_code");
    expect(clientName("Claude")).toBe("claude");
    expect(clientName(null, "openai-mcp/1.0.0 (Codex)")).toBe("codex");
    expect(clientName(null, "openai-mcp/1.0.0")).toBe("chatgpt");
    expect(clientName("My app", "Cursor/1.2")).toBe("cursor");
  });
  it("never passes a client's own text on", () => {
    expect(clientName("Ana Ruiz's agent")).toBe("other");
    expect(clientName(null, undefined, " ")).toBe("unknown");
  });
});

describe("requestChannel", () => {
  it("tells the dashboard, the MCP, the CLI and an API key apart", () => {
    expect(requestChannel({ session: true })).toEqual({ channel: "web" });
    expect(requestChannel({ session: false })).toEqual({ channel: "api" });
    expect(requestChannel({ session: false, declared: "cli" })).toEqual({ channel: "cli" });
    expect(requestChannel({ session: false, declared: "mcp" })).toEqual({ channel: "mcp", client_name: "unknown" });
    expect(requestChannel({ session: false, mcpClient: "claude" })).toEqual({ channel: "mcp", client_name: "claude" });
  });
  it("ignores a header it doesn't know, and one on a dashboard session", () => {
    expect(requestChannel({ session: false, declared: "ana@acme.example" })).toEqual({ channel: "api" });
    expect(requestChannel({ session: true, declared: "cli" })).toEqual({ channel: "web" });
  });
});
