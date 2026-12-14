import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { MeerkoClient } from "@meerko/sdk";
import { NEXT_STEP_GUIDE } from "@meerko/mcp/onboarding";
import { createServer, withoutPasswordLinks } from "@meerko/mcp/server";
import { describe, expect, it } from "vitest";

// #186: app directories don't list a connector whose tools send people to a page where they type a third-party
// password. Through MCP, manage_mailbox offers sign-in links only: Microsoft's for Outlook, Google's for Gmail where
// the server enables it (MEERKO_GMAIL_OAUTH). Gmail by app password and IMAP/SMTP stay on the dashboard and CLI, and
// no MCP text or link points at them.

const PASSWORD_FORM = "https://app.example/app/settings?connect=gmail";
const GOOGLE = "https://accounts.google.com/o/oauth2/v2/auth?client_id=x";
const MICROSOFT = "https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=x";
/** Anything that describes or links a password form. */
const PASSWORD_TEXT = /password|imap|smtp|apppasswords|\/app\/settings|meerko mailboxes connect/i;

async function connect(options: { oauth: boolean; outlook: boolean }) {
  const calls: string[] = [];
  const fake = {
    mailboxConnectOptions: async () => (calls.push("mailboxConnectOptions"), { ...options, url: PASSWORD_FORM }),
    connectGmail: async () => (calls.push("connectGmail"), { url: GOOGLE }),
    connectOutlook: async () => (calls.push("connectOutlook"), { url: MICROSOFT }),
  } as unknown as MeerkoClient;
  const server = createServer(() => fake);
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: "test", version: "0" });
  await client.connect(clientSide);
  const call = async (args: Record<string, unknown>) => {
    calls.length = 0;
    const res = (await client.callTool({ name: "manage_mailbox", arguments: { action: "connect", ...args } })) as {
      isError?: boolean;
      content: { text: string }[];
    };
    return { text: res.content[0]!.text, isError: !!res.isError, calls: [...calls] };
  };
  return { client, call };
}

describe("manage_mailbox connect with Gmail OAuth off (Meerko Cloud today)", async () => {
  const { call } = await connect({ oauth: false, outlook: true });

  for (const provider of [undefined, "gmail", "other"]) {
    it(`answers provider ${provider ?? "(none)"} with the dashboard, and no password form`, async () => {
      const r = await call(provider ? { provider } : {});
      expect(r.isError).toBe(false);
      expect(r.text).not.toMatch(PASSWORD_TEXT);
      expect(r.text).not.toMatch(/https?:/);
      const body = JSON.parse(r.text);
      expect(body).toMatchObject({ method: "dashboard", connected: false });
      expect(body.message).toContain("Meerko dashboard");
      if (provider !== "other") expect(body.message).toMatch(/^Gmail can be connected from the Meerko dashboard/);
      expect(body.outlook).toContain('provider "outlook"');
      expect(r.calls).toEqual(["mailboxConnectOptions"]);
    });
  }

  it("still returns Microsoft's sign-in link for Outlook", async () => {
    const r = await call({ provider: "outlook", email: "someone@example.com" });
    expect(JSON.parse(r.text)).toEqual({ method: "microsoft_sign_in", url: MICROSOFT });
    expect(r.text).not.toMatch(PASSWORD_TEXT);
  });

  it("leaves out the Outlook hint where Outlook isn't set up", async () => {
    const { call: call2 } = await connect({ oauth: false, outlook: false });
    const body = JSON.parse((await call2({})).text);
    expect(body.method).toBe("dashboard");
    expect(body).not.toHaveProperty("outlook");
  });
});

describe("manage_mailbox connect with Gmail OAuth on", async () => {
  const { call } = await connect({ oauth: true, outlook: true });

  for (const provider of [undefined, "gmail"]) {
    it(`returns Google's sign-in link for provider ${provider ?? "(none)"}`, async () => {
      const r = await call(provider ? { provider } : {});
      expect(JSON.parse(r.text)).toEqual({ method: "google_consent", url: GOOGLE });
      expect(r.text).not.toMatch(PASSWORD_TEXT);
      expect(r.calls).toEqual(["mailboxConnectOptions", "connectGmail"]);
    });
  }

  it("returns Microsoft's sign-in link for Outlook", async () => {
    expect(JSON.parse((await call({ provider: "outlook" })).text)).toEqual({ method: "microsoft_sign_in", url: MICROSOFT });
  });

  it("sends other providers to the dashboard, with no password form", async () => {
    const r = await call({ provider: "other" });
    expect(JSON.parse(r.text)).toMatchObject({ method: "dashboard" });
    expect(r.text).not.toMatch(PASSWORD_TEXT);
    expect(r.text).not.toMatch(/https?:/);
  });
});

describe("MCP text about connecting a mailbox", async () => {
  const { client } = await connect({ oauth: false, outlook: true });
  const { tools } = await client.listTools();

  it("describes no password form in manage_mailbox or any other tool", () => {
    for (const t of tools) {
      expect(t.description ?? "", t.name).not.toMatch(PASSWORD_TEXT);
      expect(JSON.stringify(t.inputSchema), t.name).not.toMatch(PASSWORD_TEXT);
    }
  });

  it("guides the connect_mailbox step to sign-in links, not a password", () => {
    expect(NEXT_STEP_GUIDE.connect_mailbox).not.toMatch(PASSWORD_TEXT);
    expect(NEXT_STEP_GUIDE.connect_mailbox).toContain("sign-in link");
  });

  it("rewrites core's app-password errors to point at the dashboard", () => {
    // The messages core gives for a mailbox connected with an app password (packages/core/src/mail, mailboxes.ts).
    for (const msg of [
      "Gmail didn't accept the app password. Create a new one at myaccount.google.com/apppasswords and connect the mailbox again",
      "Google wants an app password, not your account password. Create one at https://myaccount.google.com/apppasswords.",
      "Gmail sign-in isn't configured on this server; connect the mailbox with an app password",
    ]) {
      const out = withoutPasswordLinks(msg);
      expect(out).not.toMatch(/apppasswords|with an app password/);
      expect(out).toContain("Meerko dashboard");
    }
  });
});
