"use client";

import type * as consent from "@/app/oauth/consent/actions";
import type * as onboarding from "@/app/onboarding/actions";
import type * as app from "@/app/app/actions";
import { perform, type Performed } from "@/app/app/perform";

// Every button and form that calls the server goes through here, so two things are handled once for all of them:
// an action only runs in the workspace its page was drawn for, and a lost connection leaves the page as it is.

/** What an action answers when it didn't run or its answer never came. The notice says the rest (action-notice.tsx). */
export type Stopped = { ok: false; error: string };
export type PageWorkspace = { id: string; name: string };
export type ActionNotice = { kind: "lost"; offline: boolean } | { kind: "moved"; from: PageWorkspace; to: PageWorkspace };

type Called<F> = F extends (...args: infer A) => Promise<infer R> ? (...args: A) => Promise<[R] extends [void] ? void : Stopped extends R ? R : R | Stopped> : never;
type Actions = typeof app & typeof onboarding & typeof consent;

let page: PageWorkspace = { id: "", name: "" };
/** Called by the page as it appears (page-workspace.tsx). */
export const setPageWorkspace = (workspace: PageWorkspace) => void (page = workspace);

export const pageWorkspace = () => page;

let notice: ActionNotice | null = null;
const listeners = new Set<() => void>();
export const noticeStore = {
  get: () => notice,
  set: (next: ActionNotice | null) => {
    notice = next;
    for (const tell of listeners) tell();
  },
  subscribe: (tell: () => void) => {
    listeners.add(tell);
    return () => void listeners.delete(tell);
  },
};

// React empties a `<form action>` once its action has answered. After one that didn't go through, what's typed stays.
let keepForms = false;
if (typeof document !== "undefined") document.addEventListener("reset", (e) => keepForms && e.preventDefault(), true);

/** The request or its answer got lost on the way. Errors thrown by the server, and redirects, come with a `digest`. */
const isLost = (err: unknown) =>
  err instanceof Error && !("digest" in err) && (err.name === "TypeError" || err.message === "An unexpected response was received from the server.");

const LOST: Stopped = { ok: false, error: "The connection was lost. Try again." };

/** Calls the server once. It never repeats a call by itself: the first may have sent or spent something. */
async function once<T>(call: () => Promise<T>): Promise<T | "lost"> {
  keepForms = false;
  try {
    return await call();
  } catch (err) {
    if (!isLost(err)) throw err;
    keepForms = true;
    return "lost";
  }
}

/** For the sign-in pages, which are outside any workspace: a lost connection is the form's error. */
export const orLost =
  <A extends unknown[], R>(action: (...args: A) => Promise<R>) =>
  async (...args: A): Promise<R | Stopped> => {
    const res = await once(() => action(...args));
    return res === "lost" ? LOST : res;
  };

async function send(name: string, args: unknown[]): Promise<unknown> {
  const from = page;
  // A form that was already asking something (its last answer is the first argument) goes on asking it.
  const last = args[0] as { ok?: boolean } | null | undefined;
  const asked = typeof last === "object" && last?.ok === false ? last : {};
  if (notice) noticeStore.set(null);
  const res: Performed | "lost" = await once(() => perform(from.id, name, args));
  if (res !== "lost" && "result" in res) return res.result;
  keepForms = true;
  if (res !== "lost" && res.stopped === "moved") {
    noticeStore.set({ kind: "moved", from, to: res.to });
    return { ...asked, ok: false, error: "Nothing was saved." } satisfies Stopped;
  }
  noticeStore.set({ kind: "lost", offline: !navigator.onLine });
  return { ...asked, ...LOST };
}

/** All the server actions, by name: `const { saveIcp } = actions`. A new one needs nothing here. */
export const actions = new Proxy({} as Record<string, unknown>, {
  get: (made, name) => (typeof name === "string" ? (made[name] ??= (...args: unknown[]) => send(name, args)) : undefined),
}) as unknown as { [K in keyof Actions]: Called<Actions[K]> };
