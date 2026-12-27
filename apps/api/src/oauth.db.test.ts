import { createHash, randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createSession, SecretBox } from "@meerko/core";
import { createDb, eq, memberships, oauthClients, oauthGrants, users, workspaces, type Db } from "@meerko/db";
import { createApp } from "./app.ts";

describe.skipIf(!process.env.DATABASE_URL)("OAuth for MCP clients (db)", () => {
  const db: Db = process.env.DATABASE_URL ? createDb() : (undefined as never);
  const run = randomBytes(4).toString("hex");
  const app = createApp(db, { secretBox: new SecretBox(randomBytes(32).toString("base64")), appUrl: "https://app.example", publicUrl: "https://api.example" });
  const redirectUri = "http://127.0.0.1:33418/callback";
  let session = "";
  let workspaceId = "";
  let userId = "";
  const clientIds: string[] = [];

  beforeAll(async () => {
    const [ws] = await db.insert(workspaces).values({ name: `OAuth ${run}` }).returning();
    const [user] = await db.insert(users).values({ googleSub: `oauth-${run}`, email: `oauth-${run}@test.example` }).returning();
    await db.insert(memberships).values({ userId: user!.id, workspaceId: ws!.id, role: "owner" });
    workspaceId = ws!.id;
    userId = user!.id;
    session = (await createSession(db, userId, workspaceId)).token;
  });
  afterAll(async () => {
    for (const id of clientIds) await db.delete(oauthClients).where(eq(oauthClients.id, id));
    // Brands made in the test bill to this workspace, so they go first.
    await db.delete(workspaces).where(eq(workspaces.billingWorkspaceId, workspaceId));
    await db.delete(workspaces).where(eq(workspaces.id, workspaceId));
    await db.delete(users).where(eq(users.id, userId));
  });

  const json = (path: string, body: unknown, token?: string) =>
    app.request(path, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  const form = (path: string, fields: Record<string, string>) =>
    app.request(path, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(fields).toString() });
  const mcp = (body: unknown, token?: string) =>
    app.request("/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });

  async function register(extra: Record<string, unknown> = {}) {
    const res = await json("/oauth/register", { client_name: "Claude Code", redirect_uris: [redirectUri], ...extra });
    expect(res.status).toBe(201);
    const client = (await res.json()) as { client_id: string; token_endpoint_auth_method: string; scope: string };
    expect(client.token_endpoint_auth_method).toBe("none");
    // Whatever was asked for, or nothing, the client is granted the one scope.
    expect(client.scope).toBe("meerko");
    clientIds.push(client.client_id);
    return client.client_id;
  }

  /** /authorize → consent page → approve; returns the code and the PKCE verifier. */
  async function authorize(clientId: string, port = 33418, scope?: string) {
    const verifier = randomBytes(32).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const q = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      redirect_uri: `http://127.0.0.1:${port}/callback`,
      code_challenge: challenge,
      code_challenge_method: "S256",
      state: "xyz",
      ...(scope === undefined ? {} : { scope }),
    });
    const res = await app.request(`/oauth/authorize?${q}`);
    expect(res.status).toBe(302);
    const consent = new URL(res.headers.get("location")!);
    expect(`${consent.origin}${consent.pathname}`).toBe("https://app.example/oauth/consent");
    const request = consent.searchParams.get("request")!;

    const described = await json("/v1/oauth/requests/describe", { request }, session);
    expect(await described.json()).toEqual({
      client_name: "Claude Code",
      redirect_to: `127.0.0.1:${port}`,
      workspace: `OAuth ${run}`,
      client_logo: { type: "known", app: "claude" },
    });

    const decided = (await (await json("/v1/oauth/requests/decide", { request, approve: true }, session)).json()) as { redirect_to: string };
    const back = new URL(decided.redirect_to);
    expect(back.searchParams.get("state")).toBe("xyz");
    expect(back.searchParams.get("iss")).toBe("https://api.example");
    return { code: back.searchParams.get("code")!, verifier, redirect: `http://127.0.0.1:${port}/callback` };
  }

  it("publishes discovery metadata", async () => {
    const resource = await (await app.request("/.well-known/oauth-protected-resource/mcp")).json();
    expect(resource).toMatchObject({ resource: "https://api.example/mcp", authorization_servers: ["https://api.example"], scopes_supported: ["meerko"] });
    const server = await (await app.request("/.well-known/oauth-authorization-server")).json();
    expect(server).toMatchObject({
      issuer: "https://api.example",
      code_challenge_methods_supported: ["S256"],
      registration_endpoint: "https://api.example/oauth/register",
      scopes_supported: ["meerko"],
    });
  });

  // Muse won't register without a scope; Claude, ChatGPT and Cursor send none, or one of their own.
  it.each([
    ["the meerko scope", "meerko"],
    ["no scope", undefined],
    ["an empty scope", ""],
    ["a scope it doesn't know", "openid profile mcp:tools"],
  ])("registers, authorizes and issues a token with %s", async (_, scope) => {
    const clientId = await register(scope === undefined ? {} : { scope });
    const { code, verifier, redirect } = await authorize(clientId, 33418, scope);
    const res = await form("/oauth/token", { grant_type: "authorization_code", code, client_id: clientId, redirect_uri: redirect, code_verifier: verifier, ...(scope === undefined ? {} : { scope }) });
    expect(res.status).toBe(200);
    const tokens = (await res.json()) as { access_token: string; refresh_token: string; scope: string };
    expect(tokens.scope).toBe("meerko");
    expect((await mcp({ jsonrpc: "2.0", id: 1, method: "tools/list" }, tokens.access_token)).status).toBe(200);
    const refreshed = (await (await form("/oauth/token", { grant_type: "refresh_token", refresh_token: tokens.refresh_token, client_id: clientId, ...(scope ? { scope } : {}) })).json()) as {
      access_token: string;
      scope: string;
    };
    expect(refreshed.scope).toBe("meerko");
    // Leaves Connected apps as it found it.
    expect((await form("/oauth/revoke", { token: refreshed.access_token })).status).toBe(200);
  });

  it("keeps an https logo_uri and client_uri, and shows the logo on the consent page", async () => {
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7, 7, 7]);
    const logoApp = createApp(db, {
      secretBox: new SecretBox(randomBytes(32).toString("base64")),
      appUrl: "https://app.example",
      publicUrl: "https://api.example",
      websiteFetch: {
        resolve: async () => ["93.184.216.34"],
        fetch: (async (url: string | URL) =>
          url.toString() === `https://cdn.acme.example/${run}.png` ? new Response(png, { headers: { "content-type": "image/png" } }) : new Response(null, { status: 404 })) as typeof fetch,
      },
    });
    const post = (path: string, body: unknown, token?: string) =>
      logoApp.request(path, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
    const registered = (await (
      await post("/oauth/register", {
        client_name: "Acme Agent",
        redirect_uris: ["https://app.acme.example/cb"],
        logo_uri: `https://cdn.acme.example/${run}.png`,
        client_uri: "http://acme.example",
      })
    ).json()) as { client_id: string; logo_uri?: string; client_uri?: string };
    clientIds.push(registered.client_id);
    expect(registered.logo_uri).toBe(`https://cdn.acme.example/${run}.png`);
    expect(registered.client_uri).toBeUndefined(); // http isn't kept
    const q = new URLSearchParams({ response_type: "code", client_id: registered.client_id, redirect_uri: "https://app.acme.example/cb", code_challenge: "x", code_challenge_method: "S256" });
    const request = new URL((await logoApp.request(`/oauth/authorize?${q}`)).headers.get("location")!).searchParams.get("request")!;
    const described = (await (await post("/v1/oauth/requests/describe", { request }, session)).json()) as { client_logo: unknown };
    expect(described.client_logo).toEqual({ type: "image", data_url: `data:image/png;base64,${Buffer.from(png).toString("base64")}` });
  });

  it("refuses unsafe redirect URIs and bad authorize requests", async () => {
    expect((await json("/oauth/register", { redirect_uris: ["http://evil.example/cb"] })).status).toBe(400);
    expect((await json("/oauth/register", { redirect_uris: ["javascript:alert(1)"] })).status).toBe(400);
    const clientId = await register();
    // An unregistered redirect is shown as an error, never followed.
    const wrong = await app.request(`/oauth/authorize?response_type=code&client_id=${clientId}&redirect_uri=https://evil.example/cb&code_challenge=x&code_challenge_method=S256`);
    expect(wrong.status).toBe(400);
    // No PKCE: the error goes back to the client.
    const noPkce = await app.request(`/oauth/authorize?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&state=s`);
    expect(new URL(noPkce.headers.get("location")!).searchParams.get("error")).toBe("invalid_request");
  });

  it("asks MCP clients to sign in", async () => {
    const res = await mcp({ jsonrpc: "2.0", id: 1, method: "tools/list" });
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toBe('Bearer resource_metadata="https://api.example/.well-known/oauth-protected-resource/mcp"');
  });

  it("runs the whole flow: code with PKCE, MCP tools, refresh, revoke", async () => {
    const clientId = await register();

    // A wrong verifier fails, and burns the code.
    const first = await authorize(clientId, 50111); // any loopback port is accepted
    const bad = await form("/oauth/token", { grant_type: "authorization_code", code: first.code, client_id: clientId, redirect_uri: first.redirect, code_verifier: "nope" });
    expect(await bad.json()).toMatchObject({ error: "invalid_grant" });
    const reused = await form("/oauth/token", { grant_type: "authorization_code", code: first.code, client_id: clientId, redirect_uri: first.redirect, code_verifier: first.verifier });
    expect(reused.status).toBe(400);

    const { code, verifier, redirect } = await authorize(clientId);
    const res = await form("/oauth/token", { grant_type: "authorization_code", code, client_id: clientId, redirect_uri: redirect, code_verifier: verifier });
    expect(res.status).toBe(200);
    const tokens = (await res.json()) as { access_token: string; refresh_token: string; expires_in: number };
    expect(tokens.access_token).toMatch(/^mo_/);
    expect(tokens.expires_in).toBe(3600);

    // The hosted MCP server, calling the API as this workspace.
    const init = await mcp(
      { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } } },
      tokens.access_token,
    );
    expect(init.status).toBe(200);
    const list = (await (await mcp({ jsonrpc: "2.0", id: 2, method: "tools/list" }, tokens.access_token)).json()) as { result: { tools: unknown[] } };
    expect(list.result.tools).toHaveLength(26);
    const call = (await (
      await mcp({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "list_tables", arguments: {} } }, tokens.access_token)
    ).json()) as { result: { isError?: boolean; content: { text: string }[] } };
    expect(call.result.isError).toBeUndefined();
    expect(JSON.parse(call.result.content[0]!.text)).toMatchObject({ tables: [], pipeline: { total: 0 } });

    // An app token uses the API but can't mint keys or connect more apps.
    expect((await json("/v1/api-keys", { name: "x" }, tokens.access_token)).status).toBe(403);

    // Connected apps lists it.
    const apps = (await (await app.request("/v1/connected-apps", { headers: { authorization: `Bearer ${session}` } })).json()) as { apps: { id: string; name: string }[] };
    expect(apps.apps.map((a) => a.name)).toEqual(["Claude Code"]);

    // The agent makes a second brand and moves this connection to it; the dashboard session stays put.
    const tool = async (name: string, args: Record<string, unknown> = {}) => {
      const out = (await (await mcp({ jsonrpc: "2.0", id: 10, method: "tools/call", params: { name, arguments: args } }, tokens.access_token)).json()) as {
        result: { isError?: boolean; content: { text: string }[] };
      };
      expect(out.result.isError, out.result.content[0]?.text).toBeUndefined();
      return JSON.parse(out.result.content[0]!.text);
    };
    const brand = await tool("manage_workspace", { action: "create", name: `Brand ${run}` });
    expect((await tool("get_workspace")).workspace.id).toBe(workspaceId);
    await tool("manage_workspace", { action: "switch", workspace_id: brand.id });
    const now = await tool("get_workspace");
    expect(now.workspace).toEqual({ id: brand.id, name: `Brand ${run}` });
    expect(now.workspaces.map((w: { name: string; current: boolean }) => [w.name, w.current])).toEqual([
      [`OAuth ${run}`, false],
      [`Brand ${run}`, true],
    ]);
    const me = (await (await app.request("/v1/me", { headers: { authorization: `Bearer ${session}` } })).json()) as { workspace: { id: string } };
    expect(me.workspace.id).toBe(workspaceId);
    // A client with the tool list from before #81 still switches back by the old name.
    await tool("switch_workspace", { workspace_id: workspaceId });
    expect((await tool("whoami")).workspace.id).toBe(workspaceId);

    // Refresh rotates both tokens.
    const refreshed = (await (await form("/oauth/token", { grant_type: "refresh_token", refresh_token: tokens.refresh_token, client_id: clientId })).json()) as {
      access_token: string;
      refresh_token: string;
    };
    expect(refreshed.access_token).toMatch(/^mo_/);
    expect(refreshed.refresh_token).not.toBe(tokens.refresh_token);
    expect((await mcp({ jsonrpc: "2.0", id: 4, method: "tools/list" }, tokens.access_token)).status).toBe(401);
    expect((await mcp({ jsonrpc: "2.0", id: 5, method: "tools/list" }, refreshed.access_token)).status).toBe(200);

    // Disconnecting from Settings ends access.
    const del = await app.request(`/v1/connected-apps/${apps.apps[0]!.id}`, { method: "DELETE", headers: { authorization: `Bearer ${session}` } });
    expect(del.status).toBe(204);
    expect((await mcp({ jsonrpc: "2.0", id: 6, method: "tools/list" }, refreshed.access_token)).status).toBe(401);
  });

  type Tokens = { access_token: string; refresh_token: string; expires_in: number };
  const connect = async (clientId: string) => {
    const { code, verifier, redirect } = await authorize(clientId);
    const res = await form("/oauth/token", { grant_type: "authorization_code", code, client_id: clientId, redirect_uri: redirect, code_verifier: verifier });
    expect(res.status).toBe(200);
    return (await res.json()) as Tokens;
  };
  const refresh = (clientId: string, refreshToken: string) => form("/oauth/token", { grant_type: "refresh_token", refresh_token: refreshToken, client_id: clientId });
  const refreshOk = async (clientId: string, refreshToken: string) => {
    const res = await refresh(clientId, refreshToken);
    expect(res.status).toBe(200);
    return (await res.json()) as Tokens;
  };
  const works = async (accessToken: string) => (await mcp({ jsonrpc: "2.0", id: 1, method: "tools/list" }, accessToken)).status === 200;
  const connectedApps = async () =>
    ((await (await app.request("/v1/connected-apps", { headers: { authorization: `Bearer ${session}` } })).json()) as { apps: { id: string; name: string; lastUsedAt: string | null }[] }).apps;
  const disconnect = (id: string) => app.request(`/v1/connected-apps/${id}`, { method: "DELETE", headers: { authorization: `Bearer ${session}` } });

  // ChatGPT is one client_id for everyone, so a second chat, or Codex, connects as the same app (#209).
  it("keeps the first connection when the same app connects again, and disconnects both as one app", async () => {
    const clientId = await register();
    const first = await connect(clientId);
    const second = await connect(clientId);
    const first2 = await refreshOk(clientId, first.refresh_token);
    const second2 = await refreshOk(clientId, second.refresh_token);
    expect(await works(first2.access_token)).toBe(true);

    // One row, used as recently as its most recent connection, though the newest one hasn't been used.
    const apps = await connectedApps();
    expect(apps).toHaveLength(1);
    expect(apps[0]!.lastUsedAt).not.toBeNull();
    expect(await works(second2.access_token)).toBe(true);

    expect((await disconnect(apps[0]!.id)).status).toBe(204);
    expect(await works(first2.access_token)).toBe(false);
    expect(await works(second2.access_token)).toBe(false);
    expect(await connectedApps()).toEqual([]);
  });

  it("signs out one connection without the others", async () => {
    const clientId = await register();
    const first = await connect(clientId);
    const second = await connect(clientId);
    await form("/oauth/revoke", { token: first.refresh_token });
    expect(await works(first.access_token)).toBe(false);
    expect(await works(second.access_token)).toBe(true);
    await form("/oauth/revoke", { token: second.refresh_token });
    expect(await connectedApps()).toEqual([]);
  });

  it("drops expired connections and the one refreshed longest ago past 20", async () => {
    const clientId = await register();
    const mine = eq(oauthGrants.clientId, clientId);
    const inDays = (days: number) => new Date(Date.now() + days * 24 * 60 * 60_000);
    const old = (name: string, refreshExpiresAt: Date) => ({ clientId, userId, workspaceId, accessHash: `a-${run}-${name}`, accessExpiresAt: inDays(-1), refreshHash: `r-${run}-${name}`, refreshExpiresAt });
    await db.insert(oauthGrants).values([old("expired", inDays(-1)), ...Array.from({ length: 20 }, (_, i) => old(`${i}`, inDays(i + 1)))]);
    const tokens = await connect(clientId);
    const left = (await db.select().from(oauthGrants).where(mine)).map((g) => g.refreshHash);
    expect(left).toHaveLength(20);
    expect(left).not.toContain(`r-${run}-expired`);
    expect(left).not.toContain(`r-${run}-0`);
    expect(left).toContain(`r-${run}-1`);
    expect(await works(tokens.access_token)).toBe(true);
    // An expired connection has no access, so it isn't listed.
    await db.update(oauthGrants).set({ refreshExpiresAt: inDays(-1) }).where(mine);
    expect(await connectedApps()).toEqual([]);
  });

  it("answers a retried refresh with the same tokens for a minute", async () => {
    const clientId = await register();
    const tokens = await connect(clientId);
    // Two at once: whichever comes second is a retry.
    const [a, b] = await Promise.all([refreshOk(clientId, tokens.refresh_token), refreshOk(clientId, tokens.refresh_token)]);
    expect([b.access_token, b.refresh_token]).toEqual([a.access_token, a.refresh_token]);
    const retried = await refreshOk(clientId, tokens.refresh_token);
    expect(retried.refresh_token).toBe(a.refresh_token);
    expect(retried.expires_in).toBeGreaterThan(3500);
    expect(await works(retried.access_token)).toBe(true);

    // Another client can't use it, and after the grace period nobody can.
    expect((await refresh(await register(), tokens.refresh_token)).status).toBe(400);
    await db.update(oauthGrants).set({ previousRefreshExpiresAt: new Date(Date.now() - 1000) }).where(eq(oauthGrants.clientId, clientId));
    expect(await (await refresh(clientId, tokens.refresh_token)).json()).toMatchObject({ error: "invalid_grant" });

    // The current token still works, and only the one it replaces is kept: the first is gone for good.
    const next = await refreshOk(clientId, a.refresh_token);
    expect((await refresh(clientId, tokens.refresh_token)).status).toBe(400);
    expect((await refreshOk(clientId, a.refresh_token)).refresh_token).toBe(next.refresh_token);
    // Signing out with the replaced token (its response was lost) still ends the connection.
    await form("/oauth/revoke", { token: a.refresh_token });
    expect(await works(next.access_token)).toBe(false);
  });

  it("logs which app was refused a token and why, without the token", async () => {
    const clientId = await register();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect((await refresh(clientId, "mr_unknown")).status).toBe(400);
      expect(warn).toHaveBeenCalledTimes(1);
      const line = warn.mock.calls[0]![0] as string;
      expect(JSON.parse(line)).toMatchObject({ event: "oauth_token_refused", error: "invalid_grant", grantType: "refresh_token", clientId, clientName: "Claude Code" });
      expect(line).not.toContain("mr_unknown");
    } finally {
      warn.mockRestore();
    }
  });

  it("sends a declined request back with access_denied", async () => {
    const clientId = await register();
    const challenge = createHash("sha256").update("v").digest("base64url");
    const res = await app.request(
      `/oauth/authorize?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&code_challenge=${challenge}&code_challenge_method=S256&state=s`,
    );
    const request = new URL(res.headers.get("location")!).searchParams.get("request")!;
    const decided = (await (await json("/v1/oauth/requests/decide", { request, approve: false }, session)).json()) as { redirect_to: string };
    expect(new URL(decided.redirect_to).searchParams.get("error")).toBe("access_denied");
  });
});
