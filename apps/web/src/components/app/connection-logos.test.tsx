import { existsSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ConnectedApp, Mailbox } from "@meerko/sdk";
import { Mail } from "lucide-react";
import { ConnectedAppsCard } from "@/components/app/connected-apps-card";
import { IconTile } from "@/components/ui/card";
import { connectedAis } from "@/lib/connect-agents";
import { knownAi, mailBrand, mailLogo } from "@/lib/connection-logos";

vi.mock("@/components/app/act", () => ({ actions: {} }));

const brandOf = (name: string) => knownAi(name)?.brand ?? null;
const imap = (host: string): Pick<Mailbox, "provider" | "servers"> => ({ provider: "imap", servers: { imap: { host, port: 993 }, smtp: { host, port: 465 } } });

describe("a connected AI's logo (#344)", () => {
  it.each([
    ["Claude", "claude"],
    ["Claude.ai", "claude"],
    ["Claude Code (meerko)", "claude_code"],
    ["claude-code", "claude_code"],
    ["Claude (Cursor workspace)", "claude"],
    ["Claude Duet", "claude_duet"],
    ["ChatGPT", "chatgpt"],
    ["OpenAI", "chatgpt"],
    ["Codex", "codex"],
    ["OpenAI Codex", "codex"],
    ["Cursor", "cursor"],
    ["Perplexity", "perplexity"],
    ["Gemini CLI MCP Client", "gemini"],
    ["Mistral AI", "mistral"],
    ["Grok", "grok"],
    ["Visual Studio Code", "vscode"],
    ["Antigravity CLI", "antigravity"],
    ["LM Studio", "lm_studio"],
    ["Windsurf", "windsurf"],
    ["OpenClaw", "openclaw"],
    ["Raycast", "raycast"],
    ["n8n", "n8n"],
    ["Cline", "cline"],
    ["goose", "goose"],
    ["Hermes Agent", "hermes"],
    ["Muse", "muse"],
    ["Make", "make"],
    ["Connector (Claude Code)", "claude_code"],
  ])("%s is %s", (name, brand) => expect(brandOf(name)).toBe(brand));

  it.each(["Acme Agent", "", "Museum guide", "Make my day", "Decline bot", "Meerko CLI (claude-code)"])("doesn't know %j", (name) => expect(brandOf(name)).toBeNull());

  it("shows in Settings, and the robot for one it doesn't know", () => {
    const app = (name: string): ConnectedApp => ({ id: name, name, userEmail: "sam@north.example", createdAt: "2026-01-01T00:00:00Z", lastUsedAt: null });
    const html = (name: string) => renderToStaticMarkup(<ConnectedAppsCard apps={[app(name)]} canManage mcpUrl="https://north.example/mcp" />);
    expect(html("Claude Code (north)")).toContain('src="/logos/onboarding/claude-code.png" alt=""');
    expect(html("Claude Code (north)")).not.toContain("lucide-bot");
    expect(html("Acme Agent")).toContain("lucide-bot");
    expect(html("Acme Agent")).not.toContain("<img");
  });

  it("is the one the sidebar names", () => {
    const at = { userEmail: "sam@north.example", createdAt: "2026-01-01T00:00:00Z", lastUsedAt: null };
    expect(connectedAis([{ id: "1", name: "Visual Studio Code", ...at }, { id: "2", name: "Acme Agent", ...at }])).toEqual([
      { name: "VS Code", brand: "vscode" },
      { name: "Acme Agent", brand: null },
    ]);
  });
});

describe("a connected mailbox's logo (#344)", () => {
  it("comes from how it's connected", () => {
    expect(mailBrand({ provider: "gmail", servers: null })).toBe("gmail");
    expect(mailBrand({ provider: "gmail_imap", servers: null })).toBe("gmail");
    expect(mailBrand({ provider: "outlook", servers: null })).toBe("outlook");
  });

  it.each([
    ["imap.gmail.com", "gmail"],
    ["outlook.office365.com", "outlook"],
    ["imap-mail.outlook.com", "outlook"],
    ["imappro.zoho.com", "zoho"],
    ["imappro.zoho.eu", "zoho"],
    ["IMAP.fastmail.com", "fastmail"],
    ["mail.north.example", null],
    ["notgmail.com", null],
    ["imap.gmail.com.north.example", null],
  ])("or its server: %s is %s", (host, brand) => expect(mailBrand(imap(host))).toBe(brand));

  it("is named only when the text beside it doesn't say it", () => {
    const gmail = { provider: "gmail_imap", servers: null } as const;
    expect(mailLogo(gmail, "sam@north.example")).toEqual({ brand: "gmail", label: "Gmail" });
    expect(mailLogo(gmail, "sam@gmail.com")).toEqual({ brand: "gmail" });
    expect(mailLogo(imap("imappro.zoho.eu"), "sam@north.example via imappro.zoho.eu")).toEqual({ brand: "zoho" });
    expect(mailLogo(imap("mail.north.example"), "sam@north.example")).toEqual({});
    expect(mailLogo(undefined, "sam@north.example")).toEqual({});
  });

  it("is read out on its tile when it has a name, and the envelope never is", () => {
    const named = renderToStaticMarkup(<IconTile icon={Mail} brand="gmail" label="Gmail" />);
    expect(named).toContain('alt="Gmail"');
    expect(named).not.toContain("aria-hidden");
    const envelope = renderToStaticMarkup(<IconTile icon={Mail} {...mailLogo(imap("mail.north.example"), "")} />);
    expect(envelope).toContain("lucide-mail");
    expect(envelope).toMatch(/^<span aria-hidden="true"/);
  });
});

it("has a file for every logo", () => {
  const names = ["Claude", "Claude Code", "Claude Duet", "ChatGPT", "Codex", "Cursor", "Gemini", "Perplexity", "Mistral", "Grok", "VS Code", "Antigravity", "LM Studio", "Windsurf", "OpenClaw", "Raycast", "n8n", "Cline", "goose", "Hermes", "Muse", "Make"];
  for (const brand of [...names.map((n) => knownAi(n)!.brand), "gmail", "outlook", "zoho", "fastmail"] as const) {
    const src = /src="([^"]+)"/.exec(renderToStaticMarkup(<IconTile icon={Mail} brand={brand} />))![1]!;
    expect(existsSync(path.join(import.meta.dirname, "../../../public", src)), src).toBe(true);
  }
});
