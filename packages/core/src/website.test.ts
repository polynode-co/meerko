import { describe, expect, it } from "vitest";
import { extractWebsite, normalizeWebsite, readWebsite, WebsiteError } from "./website.ts";

const page = `<!doctype html><html><head><title>Acme &amp; Co — Payroll for agencies</title>
<meta name="description" content="Payroll software for creative agencies in Spain.">
<script>var x = "<h1>not me</h1>";</script><style>h1{}</style></head>
<body><h1>Payroll that agencies love</h1><h2>Built for teams of 10 to 200</h2><p>Trusted by 300&nbsp;agencies.</p></body></html>`;

const publicDns = async () => ["93.184.216.34"];
const html = (body: string, init: ResponseInit = {}) => new Response(body, { status: 200, headers: { "content-type": "text/html" }, ...init });

describe("website reading", () => {
  it("normalizes what people type", () => {
    expect(normalizeWebsite("acme.com").toString()).toBe("https://acme.com/");
    expect(normalizeWebsite(" http://www.acme.com/about#x ").toString()).toBe("https://www.acme.com/about");
    expect(() => normalizeWebsite("")).toThrow(WebsiteError);
    expect(() => normalizeWebsite("localhost")).toThrow(WebsiteError);
    expect(() => normalizeWebsite("ftp://acme.com")).toThrow(WebsiteError);
  });

  it("extracts title, description, headings and visible text", () => {
    const site = extractWebsite("https://acme.com/", page);
    expect(site.title).toBe("Acme & Co — Payroll for agencies");
    expect(site.description).toBe("Payroll software for creative agencies in Spain.");
    expect(site.headings).toEqual(["Payroll that agencies love", "Built for teams of 10 to 200"]);
    expect(site.text).toContain("Trusted by 300 agencies.");
    expect(site.text).not.toContain("not me");
    expect(site.truncated).toBe(false);
  });

  it("follows redirects and refuses private addresses", async () => {
    const fetch = (async (url: URL) =>
      url.hostname === "acme.com" ? new Response(null, { status: 301, headers: { location: "https://www.acme.com/" } }) : html(page)) as unknown as typeof globalThis.fetch;
    const site = await readWebsite("acme.com", { fetch, resolve: publicDns });
    expect(site.url).toBe("https://www.acme.com/");

    await expect(readWebsite("intranet.example", { fetch, resolve: async () => ["10.0.0.5"] })).rejects.toThrow(/public websites/);
    const toMetadata = (async () => new Response(null, { status: 302, headers: { location: "https://169.254.169.254/" } })) as unknown as typeof globalThis.fetch;
    await expect(readWebsite("acme.com", { fetch: toMetadata, resolve: publicDns })).rejects.toThrow(/public websites/);
    // IPv4-mapped IPv6, which new URL() rewrites to hex (#156): never fetched.
    let fetched = false;
    const spy = (async () => ((fetched = true), html(page))) as unknown as typeof globalThis.fetch;
    for (const raw of ["https://[::ffff:169.254.169.254]/", "https://[::ffff:a9fe:a9fe]/", "https://[::ffff:127.0.0.1]:8080/"])
      await expect(readWebsite(raw, { fetch: spy, resolve: publicDns })).rejects.toThrow(/public websites/);
    expect(fetched).toBe(false);
  });

  it("explains pages it can't read", async () => {
    const pdf = (async () => new Response("%PDF", { headers: { "content-type": "application/pdf" } })) as unknown as typeof globalThis.fetch;
    await expect(readWebsite("acme.com", { fetch: pdf, resolve: publicDns })).rejects.toThrow(/isn't a web page/);
  });

  const errorFor = async (status: number) => {
    const fetch = (async () => new Response("no", { status })) as unknown as typeof globalThis.fetch;
    const error = await readWebsite("acme.com", { fetch, resolve: publicDns }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(WebsiteError);
    return (error as WebsiteError).message;
  };

  it.each([401, 403, 429])("says the site blocks Meerko, not that the address is wrong (%i)", async (status) => {
    const message = await errorFor(status);
    expect(message).toContain(`acme.com doesn't let Meerko read it (it answered ${status})`);
    expect(message).toMatch(/Paste the page's text or describe the company/);
    expect(message).not.toMatch(/Check the address/);
  });

  it.each([404, 410])("asks to check the address when the page isn't there (%i)", async (status) => {
    expect(await errorFor(status)).toBe(`acme.com answered ${status}. Check the address.`);
  });

  it.each([500, 503])("says to try later when the site is failing (%i)", async (status) => {
    expect(await errorFor(status)).toBe(`acme.com has a problem right now (it answered ${status}). Try again later.`);
  });
});
