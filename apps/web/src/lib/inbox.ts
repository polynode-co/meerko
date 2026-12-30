import type { Draft, Reply } from "@meerko/sdk";

/** One lead's conversation: every reply in the same email thread, newest last. */
export interface Conversation {
  key: string;
  /** The newest reply: what the list shows, and what an answer goes to. */
  latest: Reply;
  replies: Reply[];
  /** A pending draft answering any reply in the conversation (the newest one wins). */
  draft?: Draft;
  /** Replies waiting on the person: no answer yet, or a draft to approve. */
  open: number;
}

/** Not marked as done, and no answer written since. A sequence email that crossed with the reply isn't an answer. */
export const needsAnswer = (r: Reply) => !r.handledAt && !r.thread.some((m) => m.direction === "out" && m.step === null && m.sentAt > r.receivedAt);

/**
 * Groups replies into conversations. Every reply carries its whole thread, so the thread's first message
 * identifies the conversation; a reply with no thread is its own.
 */
export function conversations(replies: Reply[], drafts: Draft[]): Conversation[] {
  const byKey = new Map<string, Reply[]>();
  for (const r of replies) {
    const key = r.thread[0]?.id ?? r.id;
    byKey.set(key, [...(byKey.get(key) ?? []), r]);
  }
  return [...byKey.entries()]
    .map(([key, rs]) => {
      const sorted = [...rs].sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
      const ids = new Set(sorted.map((r) => r.id));
      const draft = drafts.filter((d) => ids.has(d.replyId)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
      return { key, latest: sorted.at(-1)!, replies: sorted, draft, open: sorted.filter((r) => needsAnswer(r) || (!r.handledAt && drafts.some((d) => d.replyId === r.id))).length };
    })
    .sort((a, b) => b.latest.receivedAt.localeCompare(a.latest.receivedAt));
}

/** The conversation a reply belongs to, also when the list has only newer replies of it. */
export const conversationOf = (convs: Conversation[], replyId: string | undefined) =>
  replyId ? convs.find((c) => c.replies.some((r) => r.id === replyId) || c.latest.thread.some((m) => m.id === replyId)) : undefined;

// Where an email client starts quoting the previous message, in the languages Meerko's users write in.
const QUOTE_HEADERS = [
  /^On .+wrote:\s*$/i,
  /^El .+escribió:\s*$/i,
  /^Le .+a écrit\s*:\s*$/i,
  /^Am .+schrieb.*:\s*$/i,
  /^Il .+ha scritto:\s*$/i,
  /^Em .+escreveu:\s*$/i,
  /^Op .+schreef.*:\s*$/i,
  /^-{2,}\s*(Original Message|Mensaje original|Message d'origine|Ursprüngliche Nachricht)\s*-{2,}\s*$/i,
  /^_{5,}\s*$/,
  /^(From|De|Von):\s.+$/i,
];

// Where a signature starts: the "-- " delimiter (alone, or with the name on the same line) and mobile footers.
const SIGNATURES = [/^--(\s|$)/, /^(Sent from my|Enviado desde mi|Envoyé de mon|Von meinem|Inviato da)\b/i];

const isQuoteLine = (lines: string[], i: number) => {
  const line = lines[i].trim();
  const joined = `${line} ${lines[i + 1]?.trim() ?? ""}`.trim();
  return line.startsWith(">") || QUOTE_HEADERS.some((re) => re.test(line) || re.test(joined));
};
const isSignatureLine = (line: string) => SIGNATURES.some((re) => re.test(line.trim()));

/** Where what the person wrote ends: the first quote header, quoted line or signature. */
function writtenEnd(lines: string[]) {
  const cut = lines.findIndex((l, i) => isSignatureLine(l) || isQuoteLine(lines, i));
  return cut === -1 ? lines.length : cut;
}

/**
 * Splits an email body into what the person wrote and what follows: the quoted earlier message and the
 * signature ("-- " delimiter). Quote headers often wrap over two lines, so a header is matched on the
 * line joined with the next one too.
 */
export function splitQuoted(body: string): { text: string; quoted: string } {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const cut = writtenEnd(lines);
  const text = lines.slice(0, cut).join("\n").trim();
  if (!text) {
    // A signature always ends the message: a body that is only a signature has no text of its own.
    const sig = lines.findIndex((l) => l.trim());
    if (sig !== -1 && isSignatureLine(lines[sig])) return { text: "", quoted: body.trim() };
    // Otherwise never hide everything: if the cut leaves nothing, show the whole body.
    return { text: body.trim(), quoted: "" };
  }
  return { text, quoted: lines.slice(cut).join("\n").trim() };
}

/**
 * The line a conversation list shows for a reply: what the person wrote, without quoted history or signature.
 * When they wrote nothing above those, text written under ">"-quoted lines; a signature ("-- " on its own line,
 * or with the name on it) and a quote header always end the message, so neither is ever shown. Failing that, the
 * subject of a fresh email (not a "Re:" of ours), since it's their words. Null when there's nothing to show, so
 * the list never shows an empty quote or a signature.
 */
export function preview(body: string, subject?: string | null): string | null {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const written = lines.slice(0, writtenEnd(lines)).join("\n").trim();
  if (written) return written;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim().startsWith(">")) continue;
    // Under a quote header everything is the earlier message, quoted or not (HTML mail drops the ">").
    if (isSignatureLine(lines[i]) || isQuoteLine(lines, i)) break;
    const line = lines[i].trim();
    if (line) return line;
  }
  const own = subject?.trim();
  return own && !/^(re|aw|sv|antw|r)\s*:/i.test(own) ? own : null;
}
