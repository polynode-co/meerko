// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { InboxLive } from "./inbox-live";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./act", () => ({ pageWorkspace: () => ({ id: "w1", name: "North" }) }));

it("refreshes an open Inbox only when something changed, and leaves it alone when the check fails (#313)", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  const answers = [() => Response.json({ stamp: "a" }), () => new Response(null, { status: 503 }), () => { throw new TypeError("offline"); }, () => Response.json({ stamp: "b" })];
  const fetched = vi.fn(async (_url: string) => answers.shift()!());
  vi.stubGlobal("fetch", fetched);
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(<InboxLive view="needs" stamp="a" />));

  for (let i = 0; i < 3; i++) await act(async () => vi.advanceTimersByTimeAsync(15_000));
  expect(fetched).toHaveBeenCalledTimes(3);
  expect(fetched.mock.calls[0]![0]).toBe("/app/inbox/latest?view=needs&workspace=w1");
  expect(router.refresh).not.toHaveBeenCalled();
  await act(async () => vi.advanceTimersByTimeAsync(15_000));
  expect(router.refresh).toHaveBeenCalledTimes(1);

  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
