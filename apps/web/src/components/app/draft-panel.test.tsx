// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DraftPanel } from "./draft-panel";

const actions = vi.hoisted(() => ({
  approveDraft: vi.fn(async (_id: string, _body: string) => ({ ok: true }) as { ok: boolean; error?: string }),
  classifyReply: vi.fn(async () => ({ ok: true })),
  discardDraft: vi.fn(async () => ({ ok: true })),
  sendReply: vi.fn(async (_id: string, _body: string) => ({ ok: true }) as { ok: boolean; error?: string }),
}));
vi.mock("./act", () => ({ actions }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
const show = (conversation: string, draft: string | null = null, o: { replyId?: string; answered?: boolean; waiting?: boolean } = {}) =>
  act(async () =>
    root.render(
      <DraftPanel key={conversation} conversation={conversation} replyId={o.replyId ?? `${conversation}-1`} intent={null} draft={draft === null ? null : { id: "d1", body: draft }} answered={o.answered ?? false} waiting={o.waiting ?? true} />,
    ),
  );
const box = () => document.querySelector("textarea")!;
const type = (value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(box(), value);
    box().dispatchEvent(new Event("input", { bubbles: true }));
  });
const button = (text: string) => [...document.querySelectorAll("button")].find((b) => b.textContent === text);
const click = (text: string) => act(async () => button(text)!.click());
const page = () => document.body.textContent!;

describe("DraftPanel", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    root = createRoot(document.body.appendChild(document.createElement("div")));
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    document.body.innerHTML = "";
  });

  it("shows a draft that arrives while the page is open (#309)", async () => {
    await show("ana");
    await show("ana", "Hi Ana, Tuesday?");
    expect(page()).toContain("Draft by your agent");
    expect(box().value).toBe("Hi Ana, Tuesday?");
    await show("ana", "Hi Ana, Wednesday?");
    expect(box().value).toBe("Hi Ana, Wednesday?");
  });

  it("keeps the person's own text when a draft arrives, and offers the draft next to it (#309)", async () => {
    await show("ana");
    await type("My own words");
    await show("ana", "Hi Ana, Tuesday?");
    expect(box().value).toBe("My own words");
    expect(page()).not.toContain("Draft by your agent");
    expect(button("Approve & send")).toBeUndefined();
    expect(page()).toContain("Your agent drafted an answer");
    expect(page()).toContain("Hi Ana, Tuesday?");

    await click("Send reply");
    // In the draft's place, so it doesn't stay behind.
    expect(actions.approveDraft).toHaveBeenCalledWith("d1", "My own words");
    expect(actions.sendReply).not.toHaveBeenCalled();
  });

  it("switches to the agent's draft when asked", async () => {
    await show("ana");
    await type("My own words");
    await show("ana", "Hi Ana, Tuesday?");
    await click("Use this draft instead");
    expect(page()).toContain("Draft by your agent");
    expect(box().value).toBe("Hi Ana, Tuesday?");
  });

  it("keeps edits to a draft the agent then rewrites, as the person's own", async () => {
    await show("ana", "Hi Ana, Tuesday?");
    await type("Hi Ana, Tuesday at 10?");
    expect(page()).toContain("Draft by your agent");
    await show("ana", "Hi Ana, Friday?");
    expect(box().value).toBe("Hi Ana, Tuesday at 10?");
    expect(page()).not.toContain("Draft by your agent");
  });

  it("keeps a half-written answer per conversation until it's sent (#310)", async () => {
    await show("ana");
    await type("Half an ans");
    await show("ben");
    expect(box().value).toBe("");
    await show("ana");
    expect(box().value).toBe("Half an ans");
    // A newer reply in the same conversation doesn't take it away either.
    await show("ana", null, { replyId: "ana-2" });
    expect(box().value).toBe("Half an ans");

    actions.sendReply.mockResolvedValueOnce({ ok: false, error: "The mailbox lost access" });
    await click("Send reply");
    expect(box().value).toBe("Half an ans");
    await click("Send reply");
    expect(actions.sendReply).toHaveBeenLastCalledWith("ana-2", "Half an ans");
    await show("ben");
    await show("ana");
    expect(box().value).toBe("");
  });

  it("forgets a cleared answer (#310)", async () => {
    await show("ana");
    await type("Half an ans");
    await type("");
    expect(localStorage.length).toBe(0);
  });

  it("marks a reply that needs no answer as done (#305)", async () => {
    await show("ana");
    await click("Mark as done");
    expect(actions.classifyReply).toHaveBeenCalledWith("ana-1", "other", true);
    await show("ben", null, { waiting: false });
    expect(button("Mark as done")).toBeUndefined();
  });
});
