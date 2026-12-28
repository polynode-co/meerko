import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CAPTURE_WAIT_MS, createAnalytics, EVENTS } from "./analytics.ts";

describe("capture when PostHog is unavailable", () => {
  let server: Server;
  afterEach(() => {
    vi.restoreAllMocks();
    server.closeAllConnections();
    server.close();
  });
  const analyticsAgainst = async (handler: Parameters<typeof createServer>[1]) => {
    server = createServer(handler);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    return createAnalytics({ POSTHOG_API_KEY: "k", POSTHOG_HOST: `http://127.0.0.1:${(server.address() as AddressInfo).port}` });
  };

  it("stops waiting for a PostHog that never answers", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const analytics = await analyticsAgainst(() => {});
    const startedAt = performance.now();
    await Promise.all([1, 2, 3].map(() => analytics.capture({ distinctId: "u", event: EVENTS.leadsCounted })));
    expect(performance.now() - startedAt).toBeLessThan(CAPTURE_WAIT_MS + 1_500);
  });

  it("doesn't throw when PostHog answers with an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const analytics = await analyticsAgainst((_req, res) => void res.writeHead(500).end());
    await expect(analytics.capture({ distinctId: "u", event: EVENTS.leadsCounted })).resolves.toBeUndefined();
  });
});
