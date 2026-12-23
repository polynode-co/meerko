import { describe, expect, it } from "vitest";
import { OFFICIAL_LISTINGS } from "./official-listings";

describe("official listings", () => {
  it("links each client's own directory, over HTTPS", () => {
    const hosts = Object.fromEntries(Object.entries(OFFICIAL_LISTINGS).map(([client, url]) => [client, new URL(url)]));
    expect(Object.values(hosts).every((u) => u.protocol === "https:")).toBe(true);
    expect(hosts.claude.hostname).toBe("claude.ai");
    expect(hosts.chatgpt.hostname).toBe("chatgpt.com");
    expect(hosts.perplexity.hostname).toBe("www.perplexity.ai");
  });
});
