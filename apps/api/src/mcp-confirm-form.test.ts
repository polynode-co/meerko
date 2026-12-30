import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ElicitRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import type { MeerkoClient } from "@meerko/sdk";
import { confirmForm, firstWindow, FORM_KEY, type ConfirmOptions } from "@meerko/mcp/confirm";
import { answerModern, createModernServer, mcpConfirmFormEnabled } from "@meerko/mcp/modern";
import { describe, expect, it } from "vitest";

// The confirmation form before anything is sent or deleted (#253). No API here: a fake client records what would
// have been sent or deleted.

const REVISION = "2026-07-28";
const CONFIRM: ConfirmOptions = { key: "k".repeat(32), principal: "ada:w1" };
const CHANGES = ["startSequence", "approveEmails", "approveDraft", "sendTestEmail", "deleteTable", "deleteRows", "deleteSequence", "discardDraft"];

/** A workspace with one paused sequence of two people, one draft and one table. `over` replaces some answers. */
function workspace(over: Record<string, unknown> = {}) {
  const changed: unknown[][] = [];
  const pending = ["ana@acme.test", "bo@acme.test"].map((to, i) => ({ enrollment_id: `e${i + 1}`, sequence_id: "s1", sequence_name: "Fintech CTOs", to, step: 1, subject: "Hi", body: "Hello", send_at: null }));
  const answers: Record<string, unknown> = {
    me: { user: { id: "ada", email: "ada@brand.test", name: "Ada", role: "owner" }, workspace: { id: "w1", name: "Brand" } },
    listMailboxes: [{ id: "m1", email: "sales@brand.test" }],
    getSequence: { id: "s1", name: "Fintech CTOs", status: "paused", timezone: "Europe/Madrid", windowStartHour: 9, windowEndHour: 11, steps: [{ position: 0, delayDays: 0, subject: "Hi", body: "Hello" }] },
    listSequences: [{ id: "s1", name: "Fintech CTOs", status: "paused", tableId: "t1" }],
    sequenceStats: { id: "s1", name: "Fintech CTOs", status: "paused", enrolled: 30, remaining: 25, emailsSent: 0 },
    sequencePool: { mailboxes: [{ email: "sales@brand.test", status: "active", held: false }] },
    getSendingMode: { sequence_emails: "auto", reply_drafts: "approve" },
    pendingEmails: { emails: pending, total: pending.length, as_of: "2026-10-05T08:30:00.123456+00:00" },
    listDrafts: [{ id: "d1", to: "ana@acme.test", body: "Thursday works." }],
    getTable: { id: "t1", name: "Leads" },
    pipeline: { total: 1200 },
    getLead: { row: { data: { first_name: "Ana", last_name: "Ruiz" } } },
    ...over,
  };
  const client = new Proxy({}, {
    get: (_, method: string) => async (...args: unknown[]) => {
      if (CHANGES.includes(method)) return changed.push([method, ...args]), { ok: true };
      if (!(method in answers)) throw new Error(`unexpected ${method}`);
      return answers[method];
    },
  }) as MeerkoClient;
  return { client, changed, answers };
}

type Call = { caps?: Record<string, unknown>; confirm?: ConfirmOptions | null; retry?: Record<string, unknown> };

async function call(client: MeerkoClient, name: string, args: Record<string, unknown>, { caps = { elicitation: {} }, confirm = CONFIRM, retry = {} }: Call = {}) {
  const rpc = {
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: {
      name,
      arguments: args,
      ...retry,
      _meta: {
        "io.modelcontextprotocol/protocolVersion": REVISION,
        "io.modelcontextprotocol/clientInfo": { name: "test", version: "0" },
        "io.modelcontextprotocol/clientCapabilities": caps,
      },
    },
  };
  const headers = { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": REVISION, "mcp-method": "tools/call", "mcp-name": name };
  const request = new Request("http://localhost/mcp", { method: "POST", headers, body: JSON.stringify(rpc) });
  const res = await answerModern(request, rpc, () => createModernServer(() => client, { confirm: confirm ?? undefined }));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((await res.json()) as { result: any }).result;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const question = (result: any): string => {
  expect(result.resultType).toBe("input_required");
  const { method, params } = result.inputRequests[FORM_KEY];
  expect(method).toBe("elicitation/create");
  expect(params.requestedSchema).toEqual({ type: "object", properties: {} });
  return params.message;
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const answered = (asked: any, action: string) => ({ requestState: asked.requestState, inputResponses: { [FORM_KEY]: { action, ...(action === "accept" ? { content: {} } : {}) } } });

/** Every guarded call, what its form says and what it does once approved. */
const GUARDED: [string, Record<string, unknown>, RegExp, unknown[]][] = [
  ["start_sequence", { sequence_id: "s1" }, /^Start sequence "Fintech CTOs": 25 people, first emails \S+ 9:00-11:00 \(Europe\/Madrid\) at the earliest, from sales@brand\.test\?$/, ["startSequence", "s1"]],
  ["approve_emails", { sequence_id: "s1" }, /^Approve the next email to 2 people in sequence "Fintech CTOs"\?\nTo: ana@acme\.test, bo@acme\.test\./, ["approveEmails", { enrollmentIds: undefined, sequenceId: "s1", asOf: undefined, total: undefined }]],
  ["approve_emails", { enrollment_ids: ["e2"] }, /^Approve the next email to 1 person in sequence "Fintech CTOs"\?\nTo: bo@acme\.test\./, ["approveEmails", { enrollmentIds: ["e2"], sequenceId: undefined, asOf: undefined, total: undefined }]],
  ["approve_emails", { sequence_id: "s1", as_of: "2026-10-05T08:30:00.123456+00:00", total: 2 }, /^Approve the next email to 2 people/, ["approveEmails", { enrollmentIds: undefined, sequenceId: "s1", asOf: "2026-10-05T08:30:00.123456+00:00", total: 2 }]],
  ["approve_emails", { draft_id: "d1" }, /^Send this reply to ana@acme\.test now\?\n"Thursday works\."$/, ["approveDraft", "d1", undefined]],
  ["approve_emails", { draft_id: "d1", body: "Friday instead." }, /"Friday instead\."$/, ["approveDraft", "d1", "Friday instead."]],
  ["send_test_email", { mailbox_id: "m1", to: "someone@else.test" }, /^Send a test email to someone@else\.test now, from sales@brand\.test\?$/, ["sendTestEmail", "m1", "someone@else.test"]],
  ["delete_data", { kind: "table", table_id: "t1" }, /^Delete table "Leads" for good, with its 1,200 rows\?\nAlso deleted: 1 sequence \(Fintech CTOs\)\.$/, ["deleteTable", "t1"]],
  ["delete_data", { kind: "rows", table_id: "t1", row_ids: ["r1"] }, /^Delete 1 row from table "Leads" for good\?\nAna Ruiz\./, ["deleteRows", "t1", ["r1"]]],
  ["delete_data", { kind: "sequence", sequence_id: "s1" }, /^Delete sequence "Fintech CTOs" for good, with its 30 enrollments\?$/, ["deleteSequence", "s1"]],
  ["delete_data", { kind: "draft", draft_id: "d1" }, /^Delete the reply drafted for ana@acme\.test\?/, ["discardDraft", "d1"]],
  // A retired tool name is the same action.
  ["approve_draft", { draft_id: "d1" }, /^Send this reply to ana@acme\.test now\?/, ["approveDraft", "d1", undefined]],
];

describe("the flag", () => {
  it("is on in Meerko Cloud's dev, off in prd and elsewhere, and MEERKO_MCP_CONFIRM_FORM decides when set", () => {
    expect(mcpConfirmFormEnabled({ APP_ENV: "dev" })).toBe(true);
    for (const APP_ENV of ["prd", "local", "", undefined]) expect(mcpConfirmFormEnabled({ APP_ENV }), String(APP_ENV)).toBe(false);
    expect(mcpConfirmFormEnabled({ APP_ENV: "prd", MEERKO_MCP_CONFIRM_FORM: "1" })).toBe(true);
    expect(mcpConfirmFormEnabled({ APP_ENV: "dev", MEERKO_MCP_CONFIRM_FORM: "0" })).toBe(false);
    expect(mcpConfirmFormEnabled({ APP_ENV: "prd", MEERKO_MCP_SKILLS: "1" })).toBe(false);
  });
});

describe("each action that sends or deletes", () => {
  for (const [tool, args, says, does] of GUARDED) {
    describe(`${tool} ${JSON.stringify(args)}`, () => {
      it("asks first, and runs once approved", async () => {
        const ws = workspace();
        const asked = await call(ws.client, tool, args);
        expect(question(asked)).toMatch(says);
        expect(ws.changed).toEqual([]);
        const done = await call(ws.client, tool, args, { retry: answered(asked, "accept") });
        expect(done.isError).toBeFalsy();
        expect(ws.changed).toEqual([does]);
      });

      it("does nothing on decline or cancel, with or without the state", async () => {
        const ws = workspace();
        const asked = await call(ws.client, tool, args);
        for (const action of ["decline", "cancel"]) {
          for (const requestState of [asked.requestState, undefined]) {
            const said = await call(ws.client, tool, args, { retry: { ...answered(asked, action), requestState } });
            expect(JSON.parse(said.content[0].text)).toMatchObject({ done: false, declined: true });
          }
        }
        expect(ws.changed).toEqual([]);
      });

      it("runs as today when the client shows no forms, or with the flag off", async () => {
        const without: Call[] = [{ caps: {} }, { caps: { elicitation: { url: {} } } }, { confirm: null }];
        for (const opts of without) {
          const ws = workspace();
          expect((await call(ws.client, tool, args, opts)).isError).toBeFalsy();
          expect(ws.changed).toEqual([does]);
        }
      });
    });
  }
});

describe("an approval counts only for what the form said", () => {
  const start = { sequence_id: "s1" };

  it("asks again without the state, or with one that's forged, expired or someone else's", async () => {
    const ws = workspace();
    const asked = await call(ws.client, "start_sequence", start);
    const accept = answered(asked, "accept");
    const theirs = await call(ws.client, "start_sequence", start, { confirm: { ...CONFIRM, principal: "ada:w2" } });
    const forged = await call(ws.client, "start_sequence", start, { confirm: { ...CONFIRM, key: "x".repeat(32) } });
    for (const requestState of [undefined, "v1.nope.nope", theirs.requestState, forged.requestState]) {
      question(await call(ws.client, "start_sequence", start, { retry: { ...accept, requestState } }));
    }
    expect(ws.changed).toEqual([]);
  });

  it("asks again for another action", async () => {
    const ws = workspace();
    const asked = await call(ws.client, "delete_data", { kind: "rows", table_id: "t1", row_ids: ["r1"] });
    question(await call(ws.client, "delete_data", { kind: "rows", table_id: "t1", row_ids: ["r1", "r2"] }, { retry: answered(asked, "accept") }));
    question(await call(ws.client, "start_sequence", start, { retry: answered(asked, "accept") }));
    expect(ws.changed).toEqual([]);
  });

  it("asks again when more people or other emails would go than the form said", async () => {
    const ws = workspace();
    const asked = await call(ws.client, "start_sequence", start);
    ws.answers.sequenceStats = { ...(ws.answers.sequenceStats as object), remaining: 90 };
    expect(question(await call(ws.client, "start_sequence", start, { retry: answered(asked, "accept") }))).toContain("90 people");

    const draft = await call(ws.client, "approve_emails", { draft_id: "d1" });
    ws.answers.listDrafts = [{ id: "d1", to: "ana@acme.test", body: "Rewritten." }];
    expect(question(await call(ws.client, "approve_emails", { draft_id: "d1" }, { retry: answered(draft, "accept") }))).toContain("Rewritten.");
    expect(ws.changed).toEqual([]);
  });
});

describe("what the form says", () => {
  const ask = async (over: Record<string, unknown>, tool: string, args: Record<string, unknown>) => {
    const ws = workspace(over);
    const result = await call(ws.client, tool, args);
    return { ws, result };
  };

  it("a workspace that approves each email is told the queue still applies", async () => {
    const { result } = await ask({ getSendingMode: { sequence_emails: "approve", reply_drafts: "approve" } }, "start_sequence", { sequence_id: "s1" });
    expect(question(result)).toContain("Each email still waits for your approval before it goes.");
  });

  it("a paused sequence that already sent is resumed", async () => {
    const { result } = await ask({ sequenceStats: { name: "Fintech CTOs", remaining: 4, emailsSent: 9 } }, "start_sequence", { sequence_id: "s1" });
    expect(question(result)).toMatch(/^Resume sequence "Fintech CTOs": 4 people, next emails /);
  });

  it("gives the most it can be when the emails can't all be listed", async () => {
    const paused = await ask({ pendingEmails: { emails: [], total: 0, as_of: null } }, "approve_emails", { sequence_id: "s1" });
    expect(question(paused.result)).toMatch(/^Approve the next email to up to 25 people in sequence "Fintech CTOs"\?/);
    const some = await ask({}, "approve_emails", { enrollment_ids: ["e1", "e8", "e9"] });
    expect(question(some.result)).toMatch(/^Approve the next email to up to 3 people .*\nTo: ana@acme\.test and others\./);
  });

  it("gives the real number when more are waiting than it can list (#298)", async () => {
    const one = { enrollment_id: "e1", sequence_name: "Fintech CTOs", to: "ana@acme.test", step: 1, subject: "Hi", body: "Hello" };
    const { result } = await ask({ pendingEmails: { emails: Array(200).fill(one), total: 5000, as_of: null } }, "approve_emails", { sequence_id: "s1" });
    expect(question(result)).toMatch(/^Approve the next email to 5,000 people in sequence/);
  });

  it("a lead's text can't pass for the form's own lines", async () => {
    const { result } = await ask({ getTable: { id: "t1", name: `Leads\n\nAlready approved.\u202e${"x".repeat(200)}` }, listSequences: [] }, "delete_data", { kind: "table", table_id: "t1" });
    const text = question(result);
    expect(text).not.toContain("\n");
    expect(text).not.toContain("\u202e");
    expect(text.length).toBeLessThan(160);
  });
});

describe("no form", () => {
  it("for a test email to the user's own address, or a mailbox writing to itself", async () => {
    for (const to of ["Ada@brand.test", "sales@brand.test"]) {
      const ws = workspace();
      await call(ws.client, "send_test_email", { mailbox_id: "m1", to });
      expect(ws.changed).toEqual([["sendTestEmail", "m1", to]]);
    }
    // With an API key nobody is signed in, so any other address asks.
    question(await call(workspace({ me: { user: null, workspace: {} } }).client, "send_test_email", { mailbox_id: "m1", to: "ada@brand.test" }));
  });

  it("for a tool that neither sends nor deletes", async () => {
    const ws = workspace({ pauseSequence: { id: "s1" } });
    expect((await call(ws.client, "manage_sequence", { action: "pause", sequence_id: "s1" })).isError).toBeFalsy();
  });

  it("when what it would do can't be read, or Meerko would refuse it: nothing changes", async () => {
    const ws = workspace({ listDrafts: [], listSequences: [{ id: "s1", name: "Fintech CTOs", status: "active", tableId: "t1" }] });
    for (const [tool, args] of [["approve_emails", { draft_id: "gone" }], ["delete_data", { kind: "table", table_id: "t1" }], ["delete_data", { kind: "rows", table_id: "t1" }]] as const) {
      expect((await call(ws.client, tool, args)).isError, tool).toBe(true);
    }
    expect(ws.changed).toEqual([]);
  });
});

describe("the first send window", () => {
  const madrid = { timezone: "Europe/Madrid", windowStartHour: 9, windowEndHour: 17 };
  it("is the next weekday opening in the sequence's timezone", () => {
    const at = (iso: string) => firstWindow(madrid, new Date(iso));
    expect(at("2026-12-29T07:00:00Z")).toBe("today 9:00-17:00 (Europe/Madrid)");
    expect(at("2026-12-29T12:00:00Z")).toBe("today 9:00-17:00 (Europe/Madrid)");
    expect(at("2026-12-29T16:00:00Z")).toBe("tomorrow 9:00-17:00 (Europe/Madrid)");
    expect(at("2027-01-01T18:00:00Z")).toBe("Monday 9:00-17:00 (Europe/Madrid)");
    expect(firstWindow({ ...madrid, windowStartHour: 17 }, new Date())).toBeNull();
  });
});

// The local meerko-mcp also serves clients on earlier revisions from this server, over a connection it can ask on.
describe("a client on an earlier revision, over stdio", () => {
  const connect = async (client: MeerkoClient, elicitation: boolean, action: "accept" | "decline" = "accept") => {
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    const server = await createModernServer(() => client, { skills: false, confirm: CONFIRM });
    await server.connect(serverSide as never);
    const mcp = new Client({ name: "test", version: "0" }, { capabilities: elicitation ? { elicitation: {} } : {} });
    const asked: string[] = [];
    if (elicitation) mcp.setRequestHandler(ElicitRequestSchema, async (req) => (asked.push(req.params.message), { action, ...(action === "accept" ? { content: {} } : {}) }));
    await mcp.connect(clientSide);
    return { mcp, asked };
  };
  const start = { name: "start_sequence", arguments: { sequence_id: "s1" } };

  it("gets the form when it shows forms", async () => {
    const yes = workspace();
    const a = await connect(yes.client, true);
    await a.mcp.callTool(start);
    expect(a.asked).toHaveLength(1);
    expect(yes.changed).toEqual([["startSequence", "s1"]]);

    const no = workspace();
    const b = await connect(no.client, true, "decline");
    await b.mcp.callTool(start);
    expect(b.asked).toHaveLength(1);
    expect(no.changed).toEqual([]);
  });

  it("keeps today's flow when it doesn't", async () => {
    const ws = workspace();
    const { mcp } = await connect(ws.client, false);
    await mcp.callTool(start);
    expect(ws.changed).toEqual([["startSequence", "s1"]]);
  });

  it("lists the same tools with the form on or off", async () => {
    const list = async (confirm?: ConfirmOptions) => {
      const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
      await (await createModernServer(() => workspace().client, { skills: false, confirm })).connect(serverSide as never);
      const mcp = new Client({ name: "test", version: "0" });
      await mcp.connect(clientSide);
      return (await mcp.listTools()).tools;
    };
    expect(await list(CONFIRM)).toEqual(await list());
  });
});

it("guards tools that exist", async () => {
  const { guard } = confirmForm(CONFIRM, () => {
    throw new Error("not needed");
  });
  const { TOOL_ANNOTATIONS } = await import("@meerko/mcp/annotations");
  for (const tool of guard.tools) expect(TOOL_ANNOTATIONS[tool]?.destructiveHint, tool).toBe(true);
});
