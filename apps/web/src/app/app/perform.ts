"use server";

import * as onboarding from "@/app/onboarding/actions";
import * as consent from "@/app/oauth/consent/actions";
import { actionCall, type ActionCall } from "@/lib/action-call";
import * as app from "./actions";

const ACTIONS: Record<string, unknown> = { ...app, ...onboarding, ...consent };

export type Performed = { result: unknown } | { stopped: "lost" } | { stopped: "moved"; to: { id: string; name: string } };

/**
 * Runs one of the server actions for the workspace its page was drawn for. The browser calls every action through here
 * (components/app/act.ts), so the workspace check and a lost connection are handled once.
 */
export async function perform(workspace: string, name: string, args: unknown[]): Promise<Performed> {
  const action = Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : undefined;
  if (typeof action !== "function" || typeof workspace !== "string" || !Array.isArray(args)) throw new Error("Unknown action");
  const call: ActionCall = { workspace };
  let result: unknown;
  try {
    result = await actionCall.run(call, () => action(...args));
  } catch (err) {
    // A redirect also arrives here, e.g. back to Settings with the API's refusal in the address.
    if (!call.moved && !call.unreachable) throw err;
    if (call.unreachable) console.error(`Action ${name} couldn't reach the API:`, err);
  }
  if (call.moved) return { stopped: "moved", to: call.moved };
  if (call.unreachable) return { stopped: "lost" };
  return { result };
}
