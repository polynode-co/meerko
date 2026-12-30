import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { DomainHealth, SequencePool } from "@meerko/sdk";

vi.mock("@/components/app/act", () => ({ actions: {} }));

const pool = {
  assignment: "capacity",
  sentToday: 0,
  capacityToday: 10,
  mailboxes: [{ id: "m1", email: "ana@acme.com", status: "active", sentToday: 0, effectiveLimit: 10, leads: 0, rampDay: null, held: false }],
} as unknown as SequencePool;

const render = async (domain: Partial<DomainHealth>) => {
  const { MailboxPoolCard } = await import("./mailbox-pool");
  const health: DomainHealth = { domain: "acme.com", spf: "pass", dkim: "pass", dmarc: "pass", dkimNote: null, ...domain };
  return renderToStaticMarkup(<MailboxPoolCard sequenceId="s1" pool={pool} domains={[health]} mailboxes={[]} />);
};

describe("a sending domain's DKIM (#296)", () => {
  it("shows an unconfirmed key with how to check it, and never asks to add DKIM", async () => {
    const html = await render({ dkim: "unconfirmed", dkimNote: "How to check it.", dmarc: "missing" });
    expect(html).toContain("DKIM unconfirmed");
    expect(html).toContain("How to check it.");
    expect(html).toContain("Add DMARC where you manage the domain.");
  });

  it("says nothing more when the key is found", async () => {
    const html = await render({});
    expect(html).not.toContain("unconfirmed");
    expect(html).not.toContain("Add ");
    expect(html).toContain("Set up: inboxes can check");
  });

  it("doesn't say all is set up while the key is unconfirmed", async () => {
    const html = await render({ dkim: "unconfirmed", dkimNote: "How to check it." });
    expect(html).toContain("one check is left for you");
    expect(html).not.toContain("Set up: inboxes can check");
  });
});
