import { AsyncLocalStorage } from "node:async_hooks";

/** One server action being run by app/app/perform.ts, and what its API calls met. */
export interface ActionCall {
  /** The workspace the page was drawn for. Empty on a page outside any (none of its actions can write then). */
  workspace: string;
  /** Set when the API refused because the session is now in this other workspace. */
  moved?: { id: string; name: string };
  /** Set when the API couldn't be reached. */
  unreachable?: boolean;
}

export const actionCall = new AsyncLocalStorage<ActionCall>();
