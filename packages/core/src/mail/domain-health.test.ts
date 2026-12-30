import { describe, expect, it } from "vitest";
import { checkDomainHealth } from "./domain-health.ts";

const dns = (records: Record<string, string[]>) => async (name: string) => {
  if (!records[name]) throw Object.assign(new Error("ENODATA"), { code: "ENODATA" });
  return records[name].map((r) => [r]);
};

describe("checkDomainHealth", () => {
  it("passes a fully set up Google Workspace domain", async () => {
    const resolve = dns({
      "acme.com": ["v=spf1 include:_spf.google.com ~all", "google-site-verification=x"],
      "google._domainkey.acme.com": ["v=DKIM1; k=rsa; p=MIIBIjANBg"],
      "_dmarc.acme.com": ["v=DMARC1; p=none; rua=mailto:d@acme.com"],
    });
    expect(await checkDomainHealth("Acme.com", resolve)).toEqual({ domain: "acme.com", spf: "pass", dkim: "pass", dmarc: "pass", dkimNote: null });
  });

  it.each(["selector1", "selector2"])("finds Microsoft 365's DKIM key at %s", async (selector) => {
    const resolve = dns({ [`${selector}._domainkey.acme.com`]: ["v=DKIM1; k=rsa; p=MIIBIjANBg"] });
    expect(await checkDomainHealth("acme.com", resolve)).toMatchObject({ dkim: "pass", dkimNote: null });
  });

  it("says DKIM is unconfirmed, and how to check it, when the provider uses a name we don't know", async () => {
    const resolve = dns({
      "getacme.io": ["v=spf1 include:mail.example ~all"],
      "x7f3._domainkey.getacme.io": ["v=DKIM1; k=rsa; p=MIIBIjANBg"],
    });
    const health = await checkDomainHealth("getacme.io", resolve);
    expect(health).toMatchObject({ spf: "pass", dkim: "unconfirmed", dmarc: "missing" });
    expect(health.dkimNote).toContain("couldn't confirm DKIM for getacme.io");
    expect(health.dkimNote).toContain("Show original");
  });

  it.each(["v=DKIM1; p=", "v=DKIM1; p=; t=s"])("doesn't count a revoked DKIM key (%s)", async (record) => {
    const resolve = dns({ "google._domainkey.x.io": [record] });
    expect((await checkDomainHealth("x.io", resolve)).dkim).toBe("unconfirmed");
  });

  it("leaves consumer Gmail to Google", async () => {
    expect(await checkDomainHealth("gmail.com", dns({}))).toEqual({ domain: "gmail.com", spf: "managed", dkim: "managed", dmarc: "managed", dkimNote: null });
  });
});
