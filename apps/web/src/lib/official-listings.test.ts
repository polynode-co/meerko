import { readFileSync } from "node:fs";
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

  it("opens Meerko's plugin page in Claude, not the connector's", () => {
    expect(OFFICIAL_LISTINGS.claude).toBe("https://claude.ai/plugins/id/282fff19-f313-494f-9320-d9846d8eadb5%40anthropic-plugin-directory");
  });

  it("has the same links in the README", () => {
    const readme = readFileSync(new URL("../../../../README.md", import.meta.url), "utf8");
    for (const url of Object.values(OFFICIAL_LISTINGS)) expect(readme).toContain(`](${url})`);
    expect(readme.match(/https:\/\/claude\.ai\/plugins\/[^)\s]+/g)).toEqual([OFFICIAL_LISTINGS.claude]);
  });
});
