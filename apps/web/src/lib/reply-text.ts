/**
 * What a person has in a conversation's reply box. `base` is the agent's draft it started from, null when they wrote
 * it themselves. No text at all is null: the box then shows the agent's draft, if there is one.
 */
export interface ReplyText {
  body: string;
  base: string | null;
}

/**
 * What the box shows. `mine`: the text is the person's own, so a waiting draft is offered next to it instead of being
 * shown as the agent's.
 */
export function shownText(text: ReplyText | null, draft: string | null): ReplyText & { mine: boolean } {
  // Nothing written, or a draft nobody edited: follow the agent's latest draft.
  if (!text || (text.base !== null && text.body === text.base)) return { body: draft ?? "", base: draft, mine: draft === null };
  return { ...text, mine: draft === null || text.base !== draft };
}

/** The text after an edit. An emptied box counts as nothing written, unless a draft is waiting: it isn't refilled mid-edit. */
export function editedText(body: string, shown: ReplyText, draft: string | null): ReplyText | null {
  return body || draft !== null ? { body, base: shown.base } : null;
}

const storageKey = (conversation: string) => `meerko.reply.${conversation}`;

// Kept in this browser only. Storage can be off or full: the box still works, its text just isn't kept.
export function readReplyText(conversation: string): ReplyText | null {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(conversation)) ?? "null") as Partial<ReplyText> | null;
    return typeof saved?.body === "string" && saved.body.trim() ? { body: saved.body, base: typeof saved.base === "string" ? saved.base : null } : null;
  } catch {
    return null;
  }
}

export function keepReplyText(conversation: string, text: ReplyText | null) {
  try {
    if (text?.body.trim() && text.body !== text.base) localStorage.setItem(storageKey(conversation), JSON.stringify(text));
    else localStorage.removeItem(storageKey(conversation));
  } catch {}
}
