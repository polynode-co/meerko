import { beforeEach, describe, expect, it } from "vitest";
import { clearClientLogoCache, clientDisplayName, clientLogo, httpsUri, iconLinks, knownClientApp, sniffImage, type OAuthClientLook } from "./oauth-logo.ts";

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const ICO = Uint8Array.from([0x00, 0x00, 0x01, 0x00, 1, 0, 16, 16]);
const SVG = `<?xml version="1.0"?>\n<!-- logo --><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1"/></svg>`;
const dataUrl = (type: string, body: Uint8Array | string) => `data:${type};base64,${Buffer.from(body).toString("base64")}`;

const publicDns = async () => ["93.184.216.34"];
const client = (over: Partial<OAuthClientLook> = {}): OAuthClientLook => ({
  name: "Acme Agent",
  redirectUris: ["https://app.acme.example/oauth/callback"],
  logoUri: null,
  clientUri: null,
  ...over,
});

/** A fake web: each URL answers what the map says (404 otherwise), and every request is recorded. */
function web(pages: Record<string, () => Response>) {
  const seen: string[] = [];
  const fetch = (async (input: string | URL) => {
    const url = input.toString();
    seen.push(url);
    return pages[url]?.() ?? new Response("not found", { status: 404 });
  }) as typeof globalThis.fetch;
  return { fetch, seen };
}
const image = (body: Uint8Array<ArrayBuffer> | string, type = "image/png") => () => new Response(body, { headers: { "content-type": type } });

beforeEach(() => clearClientLogoCache());

describe("OAuth client logos", () => {
  it("keeps only https logo_uri and client_uri", () => {
    expect(httpsUri("https://acme.example/logo.png")).toBe("https://acme.example/logo.png");
    expect(httpsUri("http://acme.example/logo.png")).toBeNull();
    expect(httpsUri("javascript:alert(1)")).toBeNull();
    expect(httpsUri("data:image/png;base64,AAAA")).toBeNull();
    expect(httpsUri("https://user:pw@acme.example/logo.png")).toBeNull();
    expect(httpsUri(42)).toBeNull();
    expect(httpsUri(`https://acme.example/${"a".repeat(3000)}`)).toBeNull();
  });

  it("uses the registered logo_uri when it loads as an image", async () => {
    const { fetch } = web({ "https://cdn.acme.example/logo.png": image(PNG) });
    const logo = await clientLogo(client({ logoUri: "https://cdn.acme.example/logo.png" }), { fetch, resolve: publicDns });
    expect(logo).toEqual({ type: "image", dataUrl: dataUrl("image/png", PNG) });
  });

  it("sniffs the real type, and refuses what isn't an image", async () => {
    expect(sniffImage(PNG)).toBe("image/png");
    expect(sniffImage(ICO)).toBe("image/x-icon");
    expect(sniffImage(new TextEncoder().encode(SVG))).toBe("image/svg+xml");
    expect(sniffImage(new TextEncoder().encode("<html><svg></svg></html>"))).toBeNull();
    // Served as an image, but it's a page: no logo, and the letter tile shows.
    const { fetch } = web({ "https://cdn.acme.example/logo.png": image("<html><script>alert(1)</script></html>") });
    expect(await clientLogo(client({ logoUri: "https://cdn.acme.example/logo.png" }), { fetch, resolve: publicDns })).toBeNull();
  });

  it("recognises well-known apps by where they return to, and serves our own logo", async () => {
    expect(knownClientApp({ name: "Muse", redirectUris: ["https://platform.muse.ai/oauth/callback"] })).toBe("muse");
    expect(knownClientApp({ name: "anything", redirectUris: ["https://claude.ai/api/mcp/auth_callback"] })).toBe("claude");
    expect(knownClientApp({ name: "ChatGPT", redirectUris: ["https://chatgpt.com/connector_platform_oauth_redirect"] })).toBe("openai");
    expect(knownClientApp({ name: "x", redirectUris: ["cursor://anysphere.cursor-retrieval/oauth/callback"] })).toBe("cursor");
    // Native apps on loopback are known by name, as before.
    expect(knownClientApp({ name: "Claude Code", redirectUris: ["http://localhost:33418/callback"] })).toBe("claude");
    expect(knownClientApp({ name: "Meerko CLI (laptop)", redirectUris: ["http://127.0.0.1:5555/callback"] })).toBe("meerko_cli");
    // A web app can't borrow a known logo by its name, or by adding a known host next to its own.
    expect(knownClientApp({ name: "Claude", redirectUris: ["https://evil.example/cb"] })).toBeNull();
    expect(knownClientApp({ name: "Claude", redirectUris: ["https://claude.ai/cb", "https://evil.example/cb"] })).toBeNull();
    expect(knownClientApp({ name: "Muse", redirectUris: ["https://notmuse.ai/cb"] })).toBeNull();

    // A known app without a logo_uri never touches the network.
    const { fetch, seen } = web({});
    const logo = await clientLogo(client({ name: "Muse", redirectUris: ["https://platform.muse.ai/oauth/callback"] }), { fetch, resolve: publicDns });
    expect(logo).toEqual({ type: "known", app: "muse" });
    expect(seen).toEqual([]);
  });

  it("falls back to the known logo when the logo_uri doesn't load", async () => {
    const { fetch } = web({});
    const logo = await clientLogo(client({ redirectUris: ["https://platform.muse.ai/cb"], logoUri: "https://platform.muse.ai/missing.png" }), { fetch, resolve: publicDns });
    expect(logo).toEqual({ type: "known", app: "muse" });
  });

  it("falls back to the favicon of client_uri, then of the redirect host", async () => {
    const { fetch } = web({
      "https://acme.example/": () => new Response(`<link rel="icon" href="/static/icon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.ico">`, { headers: { "content-type": "text/html" } }),
      "https://acme.example/static/icon.svg": image(SVG, "image/svg+xml"),
    });
    const logo = await clientLogo(client({ clientUri: "https://acme.example/" }), { fetch, resolve: publicDns });
    expect(logo).toEqual({ type: "image", dataUrl: dataUrl("image/svg+xml", SVG) });

    const fromRedirect = web({ "https://app.acme.example/favicon.ico": image(ICO, "image/vnd.microsoft.icon") });
    expect(await clientLogo(client(), { fetch: fromRedirect.fetch, resolve: publicDns })).toEqual({ type: "image", dataUrl: dataUrl("image/x-icon", ICO) });
    expect(fromRedirect.seen).toEqual(["https://app.acme.example/", "https://app.acme.example/favicon.ico"]);
  });

  it("orders a page's icons: SVG first, then the largest", () => {
    const links = iconLinks(
      `<link rel="shortcut icon" href="/favicon.ico"><link rel="apple-touch-icon" sizes="180x180" href="/apple.png"><link rel="icon" type="image/svg+xml" href="/i.svg"><link rel="icon" href="http://acme.example/insecure.png" sizes="512x512">`,
      new URL("https://acme.example/"),
    ).map(String);
    expect(links).toEqual(["https://acme.example/i.svg", "https://acme.example/apple.png", "https://acme.example/favicon.ico"]);
  });

  it("shows the letter tile when there's nothing to show", async () => {
    const { fetch } = web({});
    expect(await clientLogo(client(), { fetch, resolve: publicDns })).toBeNull();
    // A native app we don't know has no site to take a favicon from.
    expect(await clientLogo(client({ name: "Some CLI", redirectUris: ["http://127.0.0.1:9000/cb"] }), { fetch, resolve: publicDns })).toBeNull();
  });

  it("never fetches private addresses, plain http, or Meerko's own hosts", async () => {
    const { fetch, seen } = web({});
    const privateDns = async () => ["10.0.0.5"];
    expect(await clientLogo(client({ logoUri: "https://intranet.acme.example/logo.png" }), { fetch, resolve: privateDns })).toBeNull();
    expect(await clientLogo(client({ logoUri: "https://169.254.169.254/latest/meta-data" }), { fetch, resolve: publicDns })).toBeNull();
    expect(await clientLogo(client({ logoUri: "https://meerko.ai/logo.svg", redirectUris: ["https://app.meerko.ai/cb"] }), { fetch, resolve: publicDns })).toBeNull();
    expect(await clientLogo(client({ logoUri: "https://api.self.example/logo.svg", redirectUris: ["http://localhost:1/cb"] }), { fetch, resolve: publicDns, ownHosts: ["api.self.example"] })).toBeNull();
    expect(seen).toEqual([]);

    // A redirect to a private address or to Meerko is checked too.
    const redirecting = web({
      "https://cdn.acme.example/a.png": () => new Response(null, { status: 302, headers: { location: "https://meerko.ai/logo.png" } }),
      "https://cdn.acme.example/b.png": () => new Response(null, { status: 302, headers: { location: "http://cdn.acme.example/b.png" } }),
    });
    expect(await clientLogo(client({ logoUri: "https://cdn.acme.example/a.png", redirectUris: ["http://localhost:1/cb"] }), { fetch: redirecting.fetch, resolve: publicDns })).toBeNull();
    expect(await clientLogo(client({ logoUri: "https://cdn.acme.example/b.png", redirectUris: ["http://localhost:1/cb"] }), { fetch: redirecting.fetch, resolve: publicDns })).toBeNull();
    expect(redirecting.seen).toEqual(["https://cdn.acme.example/a.png", "https://cdn.acme.example/b.png"]);
  });

  it("refuses images over the size cap", async () => {
    const big = new Uint8Array(300 * 1024);
    big.set(PNG);
    const { fetch } = web({ "https://cdn.acme.example/big.png": image(big) });
    expect(await clientLogo(client({ logoUri: "https://cdn.acme.example/big.png", redirectUris: ["http://localhost:1/cb"] }), { fetch, resolve: publicDns })).toBeNull();
  });

  it("doesn't hold the page for a slow logo, and caches what it fetched", async () => {
    let calls = 0;
    let release: () => void = () => {};
    const gate = new Promise<void>((done) => (release = done));
    const fetch = (async () => {
      calls++;
      await gate;
      return new Response(PNG, { headers: { "content-type": "image/png" } });
    }) as unknown as typeof globalThis.fetch;
    const slow = client({ logoUri: "https://cdn.acme.example/slow.png", redirectUris: ["http://localhost:1/cb"] });
    expect(await clientLogo(slow, { fetch, resolve: publicDns, budgetMs: 20 })).toBeNull();
    release();
    await new Promise((done) => setTimeout(done, 10));
    expect(await clientLogo(slow, { fetch, resolve: publicDns, budgetMs: 20 })).toEqual({ type: "image", dataUrl: dataUrl("image/png", PNG) });
    expect(calls).toBe(1);
  });

  it("never lets an app pass for Meerko by its name", () => {
    expect(clientDisplayName({ name: "Meerko", redirectUris: ["https://evil.example/cb"] }, "evil.example")).toBe("An app at evil.example");
    expect(clientDisplayName({ name: "Meerko CLI (laptop)", redirectUris: ["http://127.0.0.1:5555/cb"] }, "127.0.0.1:5555")).toBe("Meerko CLI (laptop)");
    expect(clientDisplayName({ name: "Muse", redirectUris: ["https://platform.muse.ai/cb"] }, "platform.muse.ai")).toBe("Muse");
  });
});
