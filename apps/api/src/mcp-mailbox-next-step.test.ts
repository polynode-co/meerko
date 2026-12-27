import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ONBOARDING_STEPS, type MeerkoClient, type OnboardingStep } from "@meerko/sdk";
import { createServer } from "@meerko/mcp/server";
import { describe, expect, it } from "vitest";

// #216: until a mailbox is connected, the answers people get first in their AI client (their workspace, a lead search,
// emails found, an import) end with the mailbox step and this server's sign-in links. mcp-mailbox-next-step.db.test.ts
// runs the same tools on the hosted /mcp.

const PASSWORD_FORM = "https://app.example/app/settings?connect=gmail";
const GOOGLE = "https://accounts.google.com/o/oauth2/v2/auth?client_id=x";
const MICROSOFT = "https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=x";

const query = { currentJobTitle: { include: ["CTO"] } };
const CALLS: [label: string, name: string, args: Record<string, unknown>][] = [
  ["get_workspace", "get_workspace", {}],
  ["find_leads", "find_leads", { type: "people", query }],
  ["find_leads (count_only)", "find_leads", { type: "people", query, count_only: true }],
  ["enrich_rows", "enrich_rows", { table_id: "t1" }],
  ["import_rows", "import_rows", { table_id: "t1", rows: [{ company: "Acme" }] }],
];

type Setup = { oauth?: boolean; outlook?: boolean; connected?: boolean; next?: OnboardingStep | null; broken?: string[] };

async function connect({ oauth = true, outlook = true, connected = false, next = "find_emails", broken = [] }: Setup = {}) {
  const answers: Record<string, unknown> = {
    me: { workspace: { id: "w1" } },
    listWorkspaces: [],
    searchLeads: { inserted: 1 },
    checkLeads: { total: 7 },
    enrichRows: { processed: 1 },
    insertRows: { inserted: 1 },
    getOnboarding: {
      steps: ONBOARDING_STEPS.map((id) => ({ id, done: false })),
      next_step: next,
      done_count: 0,
      credits_low: false,
      milestones: { icp_set: false, ai_client_connected: true, leads_found: true, emails_found: false, mailbox_connected: connected, sequence_started: false },
    },
    mailboxConnectOptions: { oauth, outlook, url: PASSWORD_FORM },
    connectGmail: { url: GOOGLE },
    connectOutlook: { url: MICROSOFT },
  };
  const fake = new Proxy({}, {
    get: (_, method: string) => async () => {
      if (broken.includes(method)) throw new Error(`${method} failed`);
      return answers[method] ?? null;
    },
  }) as MeerkoClient;
  const server = createServer(() => fake);
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: "test", version: "0" });
  await client.connect(clientSide);
  return async (name: string, args: Record<string, unknown>) => {
    const res = (await client.callTool({ name, arguments: args })) as { isError?: boolean; content: { text: string }[] };
    expect(res.isError, res.content[0]!.text).toBeFalsy();
    return { text: res.content[0]!.text, body: JSON.parse(res.content[0]!.text) };
  };
}

describe("the mailbox step in MCP answers", () => {
  for (const [label, name, args] of CALLS) {
    it(`ends ${label} with the sign-in links while no mailbox is connected`, async () => {
      const { body } = await (await connect())(name, args);
      expect(Object.keys(body).at(-1)).toBe("connect_mailbox");
      expect(body.connect_mailbox).toMatchObject({ gmail_sign_in_url: GOOGLE, outlook_sign_in_url: MICROSOFT });
      expect(body.connect_mailbox.note).toMatch(/^No mailbox is connected .*Gmail or Outlook connects with the sign-in link/);
    });

    it(`leaves it out of ${label} once a mailbox is connected`, async () => {
      const { text } = await (await connect({ connected: true, next: "start_sequence" }))(name, args);
      expect(text).not.toMatch(/connect_mailbox"?: ?\{|sign_in_url|No mailbox is connected/);
    });

    it(`says it once in ${label} when it is also the onboarding step`, async () => {
      const { body } = await (await connect({ next: "connect_mailbox" }))(name, args);
      expect(body).not.toHaveProperty("next_step");
      expect(body.connect_mailbox.gmail_sign_in_url).toBe(GOOGLE);
    });

    it(`answers ${label} without it when the server can't say how mailboxes connect`, async () => {
      const { body } = await (await connect({ broken: ["mailboxConnectOptions"] }))(name, args);
      expect(body).not.toHaveProperty("connect_mailbox");
    });
  }

  it("keeps the other onboarding steps next to it", async () => {
    const { body } = await (await connect())("find_leads", { type: "people", query });
    expect(body).toMatchObject({ inserted: 1, next_step: { step: "find_emails" }, connect_mailbox: {} });
  });

  it("offers only the links the server has, and the dashboard for the rest", async () => {
    const step = async (setup: Setup) => (await (await connect(setup))("get_workspace", {})).body.connect_mailbox;

    const outlookOnly = await step({ oauth: false });
    expect(outlookOnly).toEqual({ note: expect.stringMatching(/Outlook connects with the sign-in link.*Gmail can be connected from the Meerko dashboard\.$/), outlook_sign_in_url: MICROSOFT });

    const gmailOnly = await step({ outlook: false });
    expect(gmailOnly).toEqual({ note: expect.not.stringMatching(/Outlook|dashboard/), gmail_sign_in_url: GOOGLE });

    const neither = await step({ oauth: false, outlook: false });
    expect(neither).toEqual({ note: expect.stringMatching(/A mailbox can be connected from the Meerko dashboard\.$/) });
    expect(neither.note).not.toContain("sign-in link");

    expect(await step({ broken: ["connectGmail"] })).toEqual({ note: expect.stringContaining("Outlook connects"), outlook_sign_in_url: MICROSOFT });
  });

  it("is plain text: no orders to the model, and no password form", async () => {
    for (const oauth of [true, false]) {
      for (const outlook of [true, false]) {
        const { body } = await (await connect({ oauth, outlook }))("get_workspace", {});
        const text = JSON.stringify(body.connect_mailbox);
        expect(text).not.toMatch(/\byou\b|\bmust\b|\balways\b|\bnever\b|\b(tell|ask|show|remind) (the user|them)\b/i);
        expect(text).not.toMatch(/password|imap|smtp|\/app\/settings/i);
      }
    }
  });
});
