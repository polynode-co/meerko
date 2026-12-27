import { describe, expect, it } from "vitest";
import { bodyText, header } from "./parse.ts";
import { fakeGmail } from "./fake-gmail-imap.ts";
import { GmailImapClient } from "./gmail-imap.ts";
import type { ListTimings } from "./client.ts";
import { decodeWords, ImapSessionPool, parseHeaders, type ImapConnectors, type ImapSession } from "./imap-common.ts";

const account = { email: "iker@meerko.ai", login: "iker@polynode.co", password: "abcdabcdabcdabcd" };
const email = (n: number, extra = "") => ({
  raw: `From: Iker <iker@meerko.ai>\r\nTo: pia@slalom.example\r\nSubject: Quick question\r\nMessage-ID: <m${n}@meerko.ai>\r\n${extra}\r\nHi Pia`,
  messageId: `<m${n}@meerko.ai>`,
  from: "iker@meerko.ai",
  to: "pia@slalom.example",
});

describe("GmailImapClient", () => {
  it("sends over SMTP from the address with the envelope set, and returns the sent copy's ids in hex", async () => {
    const g = fakeGmail();
    const client = new GmailImapClient(account, g.connectors);
    const sent = await client.send(email(1));
    expect(g.outbox[0]!.envelope).toEqual({ from: "iker@meerko.ai", to: ["pia@slalom.example"] });
    expect(sent).toEqual({ id: BigInt("1879569508915794710").toString(16), threadId: BigInt("1879569508915794710").toString(16) });
    expect(g.openedReadOnly).toBe(true);
    await client.close();
    expect(g.loggedOut).toBe(true);
  });

  it("keeps a follow-up in the first email's thread", async () => {
    const g = fakeGmail();
    const client = new GmailImapClient(account, g.connectors);
    const first = await client.send(email(1));
    const second = await client.send(email(2, "In-Reply-To: <m1@meerko.ai>\r\n"));
    expect(second.threadId).toBe(first.threadId);
    expect(second.id).not.toBe(first.id);
  });

  it("retries the lookup while Gmail indexes the sent copy, then gives up without failing the send", async () => {
    const waits: number[] = [];
    const sleep = async (ms: number) => void waits.push(ms);
    const slow = fakeGmail({ indexAfterLookups: 2 });
    expect((await new GmailImapClient(account, { ...slow.connectors, sleep }).send(email(1))).id).toBeTruthy();
    expect(waits).toEqual([1000, 2000]);

    const never = fakeGmail({ indexAfterLookups: 99 });
    expect(await new GmailImapClient(account, never.connectors).send(email(1))).toEqual({ id: null, threadId: null });
    expect(never.outbox).toHaveLength(1);
  });

  it("lists matches newest first and reads them in the Gmail API's shape", async () => {
    const g = fakeGmail();
    const client = new GmailImapClient(account, g.connectors);
    const sent = await client.send(email(1));
    g.store(
      [
        "From: =?UTF-8?Q?Pia_M=C3=BCller?= <Pia@slalom.example>",
        "Subject: =?UTF-8?B?UmU6IFF1aWNr?=",
        " question",
        "Message-ID: <r1@slalom.example>",
        "In-Reply-To: <m1@meerko.ai>",
        "Content-Type: text/plain; charset=utf-8",
        "Content-Transfer-Encoding: quoted-printable",
        "",
        "S=C3=AD, hablamos el martes.",
      ].join("\r\n"),
      BigInt(`0x${sent.threadId}`).toString(),
    );
    g.store("From: Bob <bob@x.com>\r\nMessage-ID: <b@x.com>\r\n\r\nunrelated");

    const ids = await client.listMessageIds("after:1 -from:me");
    expect(ids.map((i) => i.threadId)).toEqual([BigInt("1879569508915794712").toString(16), sent.threadId]);
    // The sender comes with the listing, so the reply tick needn't fetch each message's headers.
    expect(ids.map((i) => i.from)).toEqual(["bob@x.com", "pia@slalom.example"]);
    expect(g.searches).toContainEqual({ gmraw: "after:1 -from:me" });

    const meta = await client.getMessage(ids[1]!.id, "metadata", ["From"]);
    expect(header(meta, "From")).toBe("Pia Müller <Pia@slalom.example>");

    const full = await client.getMessage(ids[1]!.id, "full");
    expect(full.threadId).toBe(sent.threadId);
    expect(header(full, "Subject")).toBe("Re: Quick question");
    expect(header(full, "In-Reply-To")).toBe("<m1@meerko.ai>");
    expect(bodyText(full)).toBe("Sí, hablamos el martes.");
    expect(full.internalDate).toBe(String(Date.parse("2026-10-05T09:00:00Z")));
  });

  it("finds a message it hasn't listed by its id", async () => {
    const g = fakeGmail();
    const stored = g.store("From: Pia <pia@slalom.example>\r\nMessage-ID: <r1@slalom.example>\r\n\r\nhola");
    const msg = await new GmailImapClient(account, g.connectors).getMessage(BigInt(stored.emailId).toString(16));
    expect(bodyText(msg)).toBe("hola");
  });

  it("asks for a reconnect when Gmail rejects the app password", async () => {
    const g = fakeGmail({ authFails: true });
    const client = new GmailImapClient(account, g.connectors);
    await expect(client.send(email(1))).rejects.toMatchObject({ needsReconnect: true, status: 535 });
    await expect(client.listMessageIds("x")).rejects.toMatchObject({ needsReconnect: true });
    await expect(client.verify()).rejects.toMatchObject({ needsReconnect: true });
  });

  it("with a pool, leaves its session signed in for the next client, and signs in again once the server closed it", async () => {
    const g = fakeGmail();
    const opened: ImapSession[] = [];
    const connectors: ImapConnectors = { ...g.connectors, imap: (auth, server) => opened[opened.push(g.connectors.imap(auth, server)) - 1]! };
    const pool = new ImapSessionPool();
    const list = async (client: GmailImapClient) => {
      const timings: ListTimings = {};
      await client.listInbound(new Date(0), timings);
      await client.close();
      return timings;
    };

    expect(await list(new GmailImapClient(account, connectors, pool))).toEqual({ search: expect.any(Number), fetch: expect.any(Number) });
    expect(g.loggedOut).toBe(false);
    await list(new GmailImapClient(account, connectors, pool));
    expect(g.signIns).toBe(1);

    // Gmail closed the kept session while it sat unused.
    opened[0]!.close();
    await list(new GmailImapClient(account, connectors, pool));
    expect(g.signIns).toBe(2);
    // A new app password never gets the old sign-in.
    await list(new GmailImapClient({ ...account, password: "efghefghefghefgh" }, connectors, pool));
    expect(g.signIns).toBe(3);
  });

  describe("when Gmail drops the connection", () => {
    const reply = "From: Pia <pia@slalom.example>\r\nMessage-ID: <r1@slalom.example>\r\n\r\nhola";
    /** Like ImapFlow: a close during sign-in has its own error; once closed, noop and fetches reject, and a search answers undefined. `drops` says which command, on which session (from 1), finds the connection gone. */
    const dropping = (drops: (command: "connect" | "noop" | "search" | "fetchOne", session: number) => boolean) => {
      const g = fakeGmail();
      g.store(reply);
      let sessions = 0;
      const lost = () => Object.assign(new Error("Connection not available"), { code: "NoConnection" });
      const connectors: ImapConnectors = {
        ...g.connectors,
        imap: (auth, server) => {
          const s = g.connectors.imap(auth, server);
          const n = ++sessions;
          const { connect, noop, search, fetchOne } = s;
          const alive = (command: Parameters<typeof drops>[0]) => {
            if (!s.usable) return false;
            if (drops(command, n)) s.close();
            return s.usable;
          };
          s.connect = async () => {
            if (!alive("connect")) throw Object.assign(new Error("Unexpected close"), { code: "ClosedAfterConnectTLS" });
            return connect();
          };
          s.noop = async () => {
            if (!s.usable) throw lost();
            // Closed while the NOOP was under way: ImapFlow swallows it.
            if (alive("noop")) await noop();
          };
          s.search = (async (...args: Parameters<typeof search>) => {
            if (!s.usable) return undefined;
            if (!alive("search")) throw lost();
            return search(...args);
          }) as typeof search;
          s.fetchOne = async (...args) => {
            if (!alive("fetchOne")) throw lost();
            return fetchOne(...args);
          };
          return s;
        },
      };
      return { connectors, opened: () => sessions };
    };

    it.each(["connect", "noop", "search"] as const)("lists on a new connection when it drops in %s", async (at) => {
      const { connectors, opened } = dropping((command, session) => command === at && session === 1);
      expect(await new GmailImapClient(account, connectors).listMessageIds("after:1 -from:me")).toHaveLength(1);
      expect(opened()).toBe(2);
    });

    it("reads a message on a new connection, shared by the reads that ran alongside", async () => {
      const { connectors, opened } = dropping((command, session) => command === "fetchOne" && session === 1);
      const client = new GmailImapClient(account, connectors);
      const [listed] = await client.listMessageIds("after:1 -from:me");
      const read = await Promise.all([client.getMessage(listed!.id), client.getMessage(listed!.id)]);
      expect(read.map(bodyText)).toEqual(["hola", "hola"]);
      expect(opened()).toBe(2);
    });

    it.each(["connect", "noop", "search"] as const)("reconnects once, then reports it (%s)", async (at) => {
      const { connectors, opened } = dropping((command) => command === at);
      await expect(new GmailImapClient(account, connectors).listMessageIds("after:1 -from:me")).rejects.toMatchObject({
        message: `Gmail IMAP/SMTP: ${at === "connect" ? "Unexpected close" : "Connection not available"}`,
        needsReconnect: false,
      });
      expect(opened()).toBe(2);
    });

    it("doesn't reconnect a client that was aborted", async () => {
      const aborting: { client?: GmailImapClient } = {};
      const { connectors, opened } = dropping((command) => {
        if (command === "search") aborting.client!.abort();
        return command === "search";
      });
      aborting.client = new GmailImapClient(account, connectors);
      await expect(aborting.client.listMessageIds("after:1 -from:me")).rejects.toThrow("Connection not available");
      expect(opened()).toBe(1);
    });

    it("never lends a kept session that closed during the pool's check", async () => {
      let idle = false;
      const { connectors, opened } = dropping((command, session) => idle && command === "noop" && session === 1);
      const pool = new ImapSessionPool();
      const first = new GmailImapClient(account, connectors, pool);
      await first.open();
      await first.close();
      idle = true;
      expect(await pool.take(connectors, first["poolKey"])).toBeUndefined();
      expect(opened()).toBe(1);
    });
  });

  it("fails when Gmail refuses a search, instead of finding nothing, and doesn't reconnect", async () => {
    const g = fakeGmail();
    const connectors: ImapConnectors = {
      ...g.connectors,
      // What ImapFlow answers when the server says NO or BAD.
      imap: (auth, server) => Object.assign(g.connectors.imap(auth, server), { search: async () => false }),
    };
    const client = new GmailImapClient(account, connectors);
    const refused = { message: "Gmail IMAP/SMTP: the server refused the search", needsReconnect: false, connectionLost: false };
    await expect(client.listInbound(new Date(0))).rejects.toMatchObject(refused);
    await expect(client.getMessage("1a")).rejects.toMatchObject({ ...refused, status: undefined });
    // The email went out, so a refused lookup of its copy doesn't fail the send.
    expect(await client.send(email(1))).toEqual({ id: null, threadId: null });
    expect(g.signIns).toBe(1);
  });

  it("refuses an account that isn't Gmail", async () => {
    const g = fakeGmail({ gmail: false });
    await expect(new GmailImapClient(account, g.connectors).listMessageIds("x")).rejects.toMatchObject({
      message: expect.stringContaining("isn't a Gmail"),
      needsReconnect: true,
    });
  });
});

describe("header parsing", () => {
  it("unfolds lines and decodes encoded words", () => {
    expect(parseHeaders("Subject: =?UTF-8?B?w4lsw6g=?=\r\n =?UTF-8?Q?_y_m=C3=A1s?=\r\nX-A: b")).toEqual([
      { name: "Subject", value: "Élè y más" },
      { name: "X-A", value: "b" },
    ]);
    expect(decodeWords("=?ISO-8859-1?Q?Jos=E9?= <jose@x.com>")).toBe("José <jose@x.com>");
    expect(decodeWords("=?unknown-charset?B?eA==?=")).toBe("=?unknown-charset?B?eA==?=");
  });
});
