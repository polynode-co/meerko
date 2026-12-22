import { describe, expect, it } from "vitest";
import { createApp } from "./app.ts";

const app = () => createApp(undefined as never, { appUrl: "https://meerko.example" });

describe("the server's icons", () => {
  it("serves /favicon.ico as an .ico with 16, 32 and 48 px, to anyone", async () => {
    const res = await app().request("/favicon.ico", { headers: { origin: "https://claude.ai" } });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/x-icon");
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(res.headers.get("cache-control")).toContain("public");
    const ico = Buffer.from(await res.arrayBuffer());
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2)]).toEqual([0, 1]);
    expect(Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + i * 16])).toEqual([16, 32, 48]);
  });

  it("serves /icon.png as a 512x512 PNG", async () => {
    const res = await app().request("/icon.png");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    const png = Buffer.from(await res.arrayBuffer());
    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([512, 512]);
  });

  it("answers HEAD for both, as a crawler would ask", async () => {
    for (const path of ["/favicon.ico", "/icon.png"]) {
      const res = await app().request(path, { method: "HEAD" });
      expect(res.status, path).toBe(200);
      expect(res.headers.get("content-type"), path).toMatch(/^image\//);
    }
  });

  it("links both from the page at /", async () => {
    const res = await app().request("/");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();
    expect(html).toContain('<link rel="icon" href="/favicon.ico"');
    expect(html).toContain('<link rel="icon" type="image/png" sizes="512x512" href="/icon.png">');
    expect(html).toContain('href="https://meerko.example"');
  });

  it("leaves the other routes as they were", async () => {
    expect((await app().request("/health")).status).toBe(200);
    expect((await app().request("/mcp", { method: "POST" })).status).toBe(401);
    expect((await app().request("/nope")).status).toBe(404);
  });
});
