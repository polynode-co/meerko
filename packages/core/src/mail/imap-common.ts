// What the Gmail and generic IMAP/SMTP clients share: connections, error mapping and turning a raw message
// into the Gmail API's message shape, which parse.ts and the reply tick read.
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import nodemailer from "nodemailer";
import { GmailError, type GmailMessage } from "./gmail.ts";

export type ImapSession = Pick<
  ImapFlow,
  "connect" | "logout" | "close" | "list" | "mailboxOpen" | "noop" | "search" | "fetch" | "fetchOne" | "append" | "capabilities" | "on" | "usable"
>;

export interface SmtpTransport {
  sendMail(mail: { envelope: { from: string; to: string[] }; raw: string }): Promise<unknown>;
  verify(): Promise<unknown>;
  close(): void;
}

/** A mail server. `address` is the IP it resolved to, connected to directly so DNS can't change under a check. */
export interface MailServer {
  host: string;
  port: number;
  address?: string;
}

type Auth = { user: string; pass: string };

/** Opens the IMAP and SMTP connections. Tests pass fakes. */
export interface ImapConnectors {
  imap(auth: Auth, server: MailServer): ImapSession;
  smtp(auth: Auth, server: MailServer): SmtpTransport;
  /** Waits between lookups of a just-sent message. */
  sleep?(ms: number): Promise<void>;
  /** DNS lookup for user-given servers (tests). */
  resolve?(host: string): Promise<string[]>;
}

/**
 * IMAP timeouts, shorter than ImapFlow's defaults (90s to connect, 5 minutes of silence), which let one mail server
 * that stops answering hold a tick past its deadline. The reply scan's own limit per mailbox is shorter still.
 */
const IMAP_TIMEOUTS = { connectionTimeout: 30_000, greetingTimeout: 16_000, socketTimeout: 60_000 };

// TLS always: implicit on 993 and 465, STARTTLS (required) on 587. The certificate is checked against the host name.
export const defaultConnectors: ImapConnectors = {
  imap: (auth, server) =>
    new ImapFlow({
      host: server.address ?? server.host,
      servername: server.host,
      port: server.port,
      secure: true,
      auth,
      logger: false,
      // ImapFlow 2.13+ tells the mail server which operating system and release this runs on; nobody needs to know.
      clientInfo: { os: false },
      ...IMAP_TIMEOUTS,
    }),
  smtp: (auth, server) =>
    nodemailer.createTransport({
      host: server.address ?? server.host,
      port: server.port,
      secure: server.port === 465,
      requireTLS: true,
      tls: { servername: server.host },
      auth,
    }),
};

/** How long a session nobody takes stays signed in. The reply scan runs every minute. */
const POOLED_IDLE_MS = 10 * 60_000;
/** A kept session must answer a NOOP this fast to be used again; otherwise a new one is opened. */
const POOLED_CHECK_MS = 5_000;

type Pooled = { session: ImapSession; expiry: ReturnType<typeof setTimeout> };

/**
 * Signed-in IMAP sessions that finished clients left open, for the next client on the same account to use, so a mail
 * server that is slow to sign in costs that once instead of on every scan. A session is lent to one client at a time.
 * Kept per set of connectors, so tests with their own fake servers never share one.
 */
export class ImapSessionPool {
  private readonly idle = new WeakMap<ImapConnectors, Map<string, Pooled>>();

  private of(connectors: ImapConnectors) {
    let byKey = this.idle.get(connectors);
    if (!byKey) this.idle.set(connectors, (byKey = new Map()));
    return byKey;
  }

  /** A kept session for `key` that still answers, now lent to the caller, or undefined. */
  async take(connectors: ImapConnectors, key: string): Promise<ImapSession | undefined> {
    const byKey = this.of(connectors);
    const kept = byKey.get(key);
    if (!kept) return undefined;
    byKey.delete(key);
    clearTimeout(kept.expiry);
    if (kept.session.usable && (await answers(kept.session))) return kept.session;
    drop(kept.session);
    return undefined;
  }

  /** Keeps a session the caller is done with. One per key: a second is signed out. */
  give(connectors: ImapConnectors, key: string, session: ImapSession) {
    const byKey = this.of(connectors);
    if (!session.usable) return drop(session);
    if (byKey.has(key)) return void session.logout().catch(() => {});
    const expiry = setTimeout(() => {
      if (byKey.get(key)?.session !== session) return;
      byKey.delete(key);
      void session.logout().catch(() => {});
    }, POOLED_IDLE_MS);
    // A kept session never keeps the process alive.
    expiry.unref?.();
    byKey.set(key, { session, expiry });
  }
}

/**
 * Whether a kept session answers a NOOP in time. The server may have closed it while it sat unused. ImapFlow's noop()
 * doesn't reject when the connection closes under it, it only leaves the session unusable, so that's checked after.
 */
async function answers(session: ImapSession) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), POOLED_CHECK_MS);
  });
  try {
    return await Promise.race([session.noop().then(() => session.usable, () => false), late]);
  } finally {
    clearTimeout(timer);
  }
}

function drop(session: ImapSession) {
  try {
    session.close();
  } catch {
    // Already closed.
  }
}

/** Maps IMAP and SMTP failures to GmailError; a rejected password means the user must reconnect. */
export async function guardMail<T>(fn: () => Promise<T>, messages: { auth: string; other: string }): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof GmailError) throw err;
    const e = err as { authenticationFailed?: boolean; code?: string; responseCode?: number; message?: string };
    if (e.authenticationFailed || e.code === "EAUTH") throw new GmailError(messages.auth, e.responseCode, true);
    throw new GmailError(`${messages.other}: ${e.message ?? String(err)}`, e.responseCode, false, LOST_CONNECTION.has(e.code ?? ""));
  }
}

/** Codes of a connection that closed: ImapFlow's own (the last of them for a close during sign-in), and the socket's. */
const LOST_CONNECTION = new Set(["NoConnection", "EConnectionClosed", "ClosedAfterConnectTLS", "ECONNRESET", "EPIPE"]);

/** The error ImapFlow gives a command on a closed connection, for the calls that return nothing instead. */
export const noConnection = () => Object.assign(new Error("Connection not available"), { code: "NoConnection" });

/** Header lines, unfolded, with RFC 2047 encoded words decoded (the API returns them decoded too). */
export function parseHeaders(block: string): { name: string; value: string }[] {
  return block
    .replace(/\r?\n[ \t]+/g, " ")
    .split(/\r?\n/)
    .map((line) => {
      const i = line.indexOf(":");
      return i > 0 ? { name: line.slice(0, i).trim(), value: decodeWords(line.slice(i + 1).trim()) } : null;
    })
    .filter((h): h is { name: string; value: string } => h !== null);
}

/** "=?UTF-8?B?w4lsw6g=?=" -> "Élè". */
export function decodeWords(value: string): string {
  return value.replace(/(\?=)\s+(?==\?)/g, "$1").replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (word, charset: string, enc: string, text: string) => {
    const bytes =
      enc.toUpperCase() === "B"
        ? Buffer.from(text, "base64")
        : Buffer.from(text.replace(/_/g, " ").replace(/=([0-9A-Fa-f]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))), "latin1");
    try {
      return new TextDecoder(charset.split("*")[0]).decode(bytes);
    } catch {
      return word;
    }
  });
}

/** The parts of a message that parse.ts reads: headers, and the text and HTML bodies (decoded by mailparser). */
export async function toPayload(source: Buffer): Promise<Pick<GmailMessage, "payload" | "snippet">> {
  const raw = source.toString("utf8");
  const end = raw.search(/\r?\n\r?\n/);
  const headers = parseHeaders(end < 0 ? raw : raw.slice(0, end));
  const parsed = await simpleParser(source);
  const encode = (s: string) => ({ data: Buffer.from(s).toString("base64url") });
  const parts = [
    ...(parsed.text ? [{ mimeType: "text/plain", body: encode(parsed.text) }] : []),
    ...(typeof parsed.html === "string" ? [{ mimeType: "text/html", body: encode(parsed.html) }] : []),
  ];
  return { snippet: (parsed.text ?? "").replace(/\s+/g, " ").trim().slice(0, 200), payload: { mimeType: "multipart/alternative", headers, parts } };
}
