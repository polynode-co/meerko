import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApiKey, createTable, GoogleOAuth, insertRows, MicrosoftOAuth, readOAuthState, SecretBox, type IcypeasClient } from "@meerko/core";
import { createDb, eq, mailboxes, workspaces, type Db } from "@meerko/db";
import { createApp } from "./app.ts";

// #216 on the hosted /mcp: a new workspace's first answers offer the mailbox connection, with links the OAuth callback
// accepts for that workspace, until a mailbox is connected.
describe.skipIf(!process.env.DATABASE_URL)("hosted MCP answers offer the mailbox connection (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const box = new SecretBox(randomBytes(32).toString("base64"));
  const run = randomBytes(4).toString("hex");
  const icypeas = {
    countPeople: async () => 7,
    findPeople: async () => ({ total: 0, leads: [] }),
    emailSearch: async () => ({ status: "NOT_FOUND", emails: [] }),
  } as unknown as IcypeasClient;
  const app = createApp(db, {
    secretBox: box,
    icypeas,
    appUrl: "https://app.example",
    gmailOAuthConnect: true,
    googleOAuth: new GoogleOAuth({ clientId: "g", clientSecret: "s", redirectUri: "https://api.example/oauth/google/callback" }),
    microsoftOAuth: new MicrosoftOAuth({ clientId: "m", clientSecret: "s", redirectUri: "https://api.example/oauth/microsoft/callback" }),
  });
  let ws: string;
  let key: string;
  let tableId: string;

  beforeAll(async () => {
    ws = (await db.insert(workspaces).values({ name: `mailbox-step-${run}` }).returning())[0]!.id;
    key = (await createApiKey(db, ws, "test")).key;
    tableId = (await createTable(db, ws, { name: "Leads" })).id;
    await insertRows(db, ws, tableId, [{ first_name: "Ana", last_name: "Ruiz", domain: "acme.example" }]);
  });
  afterAll(async () => {
    await db.delete(workspaces).where(eq(workspaces.id, ws));
  });

  const call = async (name: string, args: Record<string, unknown>) => {
    const res = await app.request("/mcp", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    });
    const { result } = await res.json();
    expect(result.isError, result.content[0].text).toBeFalsy();
    return JSON.parse(result.content[0].text);
  };
  const query = { currentJobTitle: { include: ["CTO"] } };
  const answers = async () => [
    await call("find_leads", { type: "people", query, count_only: true }),
    await call("find_leads", { type: "people", query, table_id: tableId }),
    await call("enrich_rows", { table_id: tableId, fields: ["email"] }),
    await call("import_rows", { table_id: tableId, rows: [{ company: "Beta" }] }),
    await call("get_workspace", {}),
  ];

  it("with sign-in links that work for this workspace, then nothing once a mailbox is connected", async () => {
    for (const { connect_mailbox: step } of await answers()) {
      const google = new URL(step.gmail_sign_in_url);
      const microsoft = new URL(step.outlook_sign_in_url);
      expect(google.host).toBe("accounts.google.com");
      expect(microsoft.host).toBe("login.microsoftonline.com");
      for (const link of [google, microsoft]) expect(readOAuthState(box, link.searchParams.get("state")!)).toBe(ws);
    }

    await db.insert(mailboxes).values({ workspaceId: ws, provider: "gmail", email: `box-${run}@acme.example`, encryptedRefreshToken: "x" });
    for (const answer of await answers()) expect(answer).not.toHaveProperty("connect_mailbox");
  });
});
