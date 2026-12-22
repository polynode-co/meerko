import { readFileSync } from "node:fs";
import type { Hono } from "hono";

// The Meerko logo for whoever lists this server: a connector directory (Claude's, for one) takes a connector's icon
// from the favicon at the server's URL. Both files are made from docs/design/meerko-icon-512.png and committed
// (favicon.ico holds 16, 32 and 48 px), so nothing is drawn at build time.
const asset = (name: string) => new Uint8Array(readFileSync(new URL(`../assets/${name}`, import.meta.url)));
const ICONS = [
  { path: "/favicon.ico", type: "image/x-icon", body: asset("favicon.ico") },
  { path: "/icon.png", type: "image/png", body: asset("icon.png") },
] as const;

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);

const rootPage = (appUrl: string | undefined) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Meerko API</title>
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" type="image/png" sizes="512x512" href="/icon.png">
<link rel="apple-touch-icon" href="/icon.png">
</head>
<body style="font-family:system-ui,sans-serif;margin:3rem auto;max-width:32rem;padding:0 1rem;text-align:center">
<img src="/icon.png" alt="" width="96" height="96">
<h1 style="font-size:1.25rem">Meerko API</h1>
<p>The REST API is under <code>/v1</code> and the MCP server is at <code>/mcp</code>.</p>${
  appUrl ? `\n<p><a href="${escapeHtml(appUrl)}">${escapeHtml(appUrl.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</a></p>` : ""
}
</body>
</html>
`;

/**
 * `GET /favicon.ico`, `GET /icon.png` and a small page at `/` that links them. Public: no sign-in, readable from any
 * origin, cached for a day. Not `/v1` capabilities: no user calls them.
 */
export function iconRoutes(app: Hono<any>, opts: { appUrl?: string }) {
  for (const icon of ICONS) {
    app.get(icon.path, (c) =>
      c.body(icon.body, 200, {
        "content-type": icon.type,
        "cache-control": "public, max-age=86400",
        "access-control-allow-origin": "*",
        "cross-origin-resource-policy": "cross-origin",
      }),
    );
  }
  app.get("/", (c) => c.html(rootPage(opts.appUrl), 200, { "cache-control": "public, max-age=3600" }));
}
