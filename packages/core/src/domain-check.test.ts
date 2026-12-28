import { describe, expect, it } from "vitest";
import { dnsDomainCheck, setAsideDeadDomains, type DomainStatus } from "./domain-check.ts";
import { rowDomain } from "./enrichment/icypeas.ts";

const fail = (code: string) => async () => Promise.reject(Object.assign(new Error(code), { code }));
const noData = { resolve4: fail("ENODATA"), resolve6: fail("ENODATA"), resolveMx: fail("ENODATA") };
type Resolve4 = (host: string) => Promise<string[]>;
/** Checks salon.example against a DNS server that, unless told otherwise, does find the control domain. */
const check = (dns: { resolve4?: Resolve4; [method: string]: unknown }, control: Resolve4 = async () => ["93.184.216.34"]) => {
  const resolve4 = dns.resolve4 ?? noData.resolve4;
  return dnsDomainCheck({ ...noData, ...dns, resolve4: (host: string) => (host === "example.com" ? control(host) : resolve4(host)) } as never)("salon.example");
};

describe("dnsDomainCheck", () => {
  it("says a domain with an address is live", async () => {
    expect(await check({ resolve4: async () => ["93.184.216.34"] })).toBe("live");
  });

  it("says a domain that isn't registered, or has no records at all, is dead", async () => {
    expect(await check({ resolve4: fail("ENOTFOUND") })).toBe("dead");
    expect(await check({})).toBe("dead");
  });

  it("keeps a domain that only has mail, IPv6 or a www site", async () => {
    expect(await check({ resolveMx: async () => [{ exchange: "mx.example", priority: 1 }] })).toBe("live");
    expect(await check({ resolve6: async () => ["2606:2800:220:1::1"] })).toBe("live");
    expect(await check({ resolve4: async (host: string) => (host.startsWith("www.") ? ["93.184.216.34"] : fail("ENODATA")()) })).toBe("live");
  });

  it.each(["ETIMEOUT", "ESERVFAIL", "ECONNREFUSED"])("never calls a domain dead because DNS failed (%s)", async (code) => {
    expect(await check({ resolve4: fail(code) })).toBe("unknown");
    expect(await check({ resolveMx: fail(code) })).toBe("unknown");
  });

  it("never calls a domain dead when the DNS server can't find any public name", async () => {
    expect(await check({ resolve4: fail("ENOTFOUND") }, fail("ENOTFOUND"))).toBe("unknown");
    expect(await check({}, fail("ENODATA"))).toBe("unknown");
    expect(await check({ resolve4: fail("ENOTFOUND") }, fail("ETIMEOUT"))).toBe("unknown");
  });

  it("looks up the control domain once for a whole search", async () => {
    const asked: string[] = [];
    const run = dnsDomainCheck({ ...noData, resolve4: async (host: string) => (asked.push(host), host === "example.com" ? ["93.184.216.34"] : fail("ENOTFOUND")()) } as never);
    expect(await Promise.all(["a.example", "b.example", "c.example"].map(run))).toEqual(["dead", "dead", "dead"]);
    expect(asked.filter((h) => h === "example.com")).toHaveLength(1);
  });
});

describe("setAsideDeadDomains", () => {
  const statuses: Record<string, DomainStatus> = { "gone.example": "dead", "slow.example": "unknown" };

  it("moves dead domains to dead_domain and leaves the rest", async () => {
    const asked: string[] = [];
    const rows: Record<string, unknown>[] = [{ domain: "gone.example" }, { domain: "gone.example" }, { domain: "acme.example" }, { domain: "slow.example" }, { domain: null }];
    const dead = await setAsideDeadDomains(rows, async (d) => (asked.push(d), statuses[d] ?? "live"));
    expect(dead).toBe(2);
    expect(rows).toEqual([
      { domain: null, dead_domain: "gone.example" },
      { domain: null, dead_domain: "gone.example" },
      { domain: "acme.example" },
      { domain: "slow.example" },
      { domain: null },
    ]);
    expect(asked.sort()).toEqual(["acme.example", "gone.example", "slow.example"]);
    // Email finding doesn't use it either: it falls back to the company's name.
    expect(rowDomain(rows[0]!)).toEqual({ domain: null, platformOnly: false });
  });

  it("keeps domains when the check fails or runs out of time", async () => {
    const rows = [{ domain: "acme.example" }];
    expect(await setAsideDeadDomains(rows, async () => Promise.reject(new Error("boom")))).toBe(0);
    expect(await setAsideDeadDomains(rows, () => new Promise(() => {}), 20)).toBe(0);
    expect(rows).toEqual([{ domain: "acme.example" }]);
  });
});
