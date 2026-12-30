// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MeerkoApiError, type PendingEmail } from "@meerko/sdk";
import { editDraftKey, forgetSequenceDrafts, newDraftKey } from "@/lib/sequence-draft";
import { PendingEmails } from "./pending-emails";
import { SequenceEditor, type SavedSequence } from "./sequence-editor";
import { SequenceForm } from "./sequence-form";

// Editing or refusing one person's email, editing a saved sequence and keeping what isn't saved (#332, #333).
// The real server actions over a fake API. Made-up people.

const api = vi.hoisted(() => ({ client: {} as Record<string, unknown> }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/app", redirect: vi.fn() }));
vi.mock("@/lib/meerko", () => ({ meerko: async () => api.client, load: (fn: (c: unknown) => unknown) => fn(api.client), mcpUrl: () => "https://example.com/mcp", apiUrl: () => "", safeNext: () => null, SESSION_COOKIE: "s" }));

let root: Root;
const show = (ui: ReactNode) => act(async () => root.render(ui));
/** Leaves the page and comes back to it. */
const reopen = async (ui: ReactNode) => {
  await act(async () => root.unmount());
  root = createRoot(document.body.firstElementChild!);
  await show(ui);
};
const text = () => document.body.textContent!;
const button = (name: string, within: ParentNode = document) =>
  [...within.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent) === name)!;
const click = (el: HTMLElement) => act(async () => el.click());
const dialog = () => document.querySelector("dialog")!;
const box = (label: string) =>
  (document.querySelector(`[aria-label="${label}"]`) ?? [...document.querySelectorAll("label")].find((l) => l.textContent!.startsWith(label))!.querySelector("input, textarea") ?? document.getElementById([...document.querySelectorAll("label")].find((l) => l.textContent!.startsWith(label))!.htmlFor)) as HTMLInputElement | HTMLTextAreaElement;
const type = (el: HTMLInputElement | HTMLTextAreaElement, value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  localStorage.clear();
  vi.stubGlobal("scrollTo", vi.fn());
  router.push.mockClear();
  router.refresh.mockClear();
  document.body.innerHTML = "<div></div>";
  root = createRoot(document.body.firstElementChild!);
});
afterEach(() => act(async () => root.unmount()));

const changed = () => new MeerkoApiError(409, "This email changed after you opened it. Reload the page and read it again.");

describe("one waiting email", () => {
  const email = (over: Partial<PendingEmail> = {}): PendingEmail => ({ enrollment_id: "e1", sequence_id: "s1", sequence_name: "S", to: "ana@example.com", step: 1, subject: "Hi Ana", body: "Hello", send_at: null, text_version: "v1.a", ...over });
  const list = (emails: PendingEmail[]) => <PendingEmails sequenceId="s1" emails={emails} total={emails.length} asOf={null} names={{ e1: "Ana Ruiz" }} />;
  const editEmail = vi.fn();
  const approveEmails = vi.fn();
  const refuseEmail = vi.fn();
  const restoreEmail = vi.fn();
  beforeEach(() => {
    for (const f of [editEmail, approveEmails, refuseEmail, restoreEmail]) f.mockReset();
    editEmail.mockResolvedValue(email({ subject: "Hey Ana", text_version: "v1.b" }));
    approveEmails.mockResolvedValue({ approved: 1 });
    api.client = { editEmail, approveEmails, refuseEmail, restoreEmail };
  });

  it("Save changes it for that person and approves nothing", async () => {
    await show(list([email()]));
    await click(button("Edit the email to Ana Ruiz"));
    await type(box("Subject"), "Hey Ana");
    await type(box("Text"), "New words");
    await click(button("Save"));
    expect(editEmail).toHaveBeenCalledExactlyOnceWith("e1", { step: 1, text_version: "v1.a", subject: "Hey Ana", body: "New words" });
    expect(approveEmails).not.toHaveBeenCalled();
    expect(text()).toContain("Saved. It waits for your approval.");
  });

  it("Save and approve approves the text just saved, not the one the page had", async () => {
    await show(list([email()]));
    await click(button("Edit the email to Ana Ruiz"));
    await click(button("Save and approve"));
    expect(approveEmails).toHaveBeenCalledExactlyOnceWith({ emails: [{ enrollment_id: "e1", step: 1, text_version: "v1.b" }] });
    expect(text()).toContain("Saved and approved");
  });

  it("keeps what was typed when the email changed meanwhile, and approves nothing", async () => {
    editEmail.mockRejectedValue(changed());
    await show(list([email()]));
    await click(button("Edit the email to Ana Ruiz"));
    await type(box("Text"), "My words");
    await click(button("Save and approve"));
    expect(text()).toContain("This email changed after you opened it.");
    expect(box("Text").value).toBe("My words");
    expect(approveEmails).not.toHaveBeenCalled();
  });

  it("saves against the version that was opened, even when the page brings a newer one", async () => {
    await show(list([email()]));
    await click(button("Edit the email to Ana Ruiz"));
    await show(list([email({ body: "Someone else's", text_version: "v1.z" })]));
    await click(button("Save"));
    expect(editEmail.mock.calls[0]![1]).toMatchObject({ text_version: "v1.a", body: "Hello" });
  });

  it("can't approve all while one is being edited", async () => {
    await show(list([email(), email({ enrollment_id: "e2", to: "bo@example.com" })]));
    await click(button("Edit the email to Ana Ruiz"));
    expect(button("Approve all 2").disabled).toBe(true);
    await click(button("Cancel"));
    expect(button("Approve all 2").disabled).toBe(false);
  });

  it("a follow-up has no subject to edit", async () => {
    await show(list([email({ step: 2, subject: "Re: Hi Ana" })]));
    await click(button("Edit the email to Ana Ruiz"));
    expect(document.querySelectorAll("input")).toHaveLength(0);
    await click(button("Save"));
    expect(editEmail.mock.calls[0]![1]).not.toHaveProperty("subject");
  });

  it("says what happened where that person was in the list, not at its far top", async () => {
    refuseEmail.mockResolvedValue({ enrollment_id: "e2", to: "bo@example.com" });
    const [ana, cy] = [email(), email({ enrollment_id: "e3", to: "cy@example.com" })];
    await show(list([ana, email({ enrollment_id: "e2", to: "bo@example.com" }), cy]));
    await click(button("Don’t send the email to bo@example.com"));
    await show(list([ana, cy]));
    const said = text().indexOf("Not sending to bo@example.com");
    expect(said).toBeGreaterThan(text().indexOf("ana@example.com"));
    expect(said).toBeLessThan(text().lastIndexOf("cy@example.com"));
  });

  it("Don't send says so, and can be undone after the list is empty", async () => {
    refuseEmail.mockResolvedValue({ enrollment_id: "e1", to: "ana@example.com" });
    restoreEmail.mockResolvedValue(email());
    await show(list([email()]));
    await click(button("Don’t send the email to Ana Ruiz"));
    expect(refuseEmail).toHaveBeenCalledWith("e1", 1);
    await show(list([]));
    expect(text()).toContain("Not sending to Ana Ruiz. They get no more emails from this sequence.");
    await click(button("Undo"));
    expect(restoreEmail).toHaveBeenCalledWith("e1");
    expect(approveEmails).not.toHaveBeenCalled();
    expect(text()).toContain("Their email waits for your approval.");
  });
});

const table = { id: "t1", name: "Leads", rowCount: 3, columns: [{ key: "email", name: "Email" }, { key: "first_name", name: "First name" }] };

describe("a saved sequence", () => {
  const seq = (over: Partial<SavedSequence> = {}): SavedSequence => ({ id: "s1", name: "Founders", status: "paused", steps: [{ subject: "Hi", body: "Old", delay_days: 0 }], version: "1", ...over });
  const editor = (over: Partial<SavedSequence> = {}) => <SequenceEditor workspaceId="w1" sequence={seq(over)} table={table} />;
  const checkSequenceUpdate = vi.fn();
  const updateSequence = vi.fn();
  const pauseSequence = vi.fn();
  const kept = () => localStorage.getItem(editDraftKey("w1", "s1"));
  const TEXT = "Text of email 1";
  beforeEach(() => {
    for (const f of [checkSequenceUpdate, updateSequence, pauseSequence]) f.mockReset();
    checkSequenceUpdate.mockResolvedValue({ waitingAgain: 0 });
    updateSequence.mockResolvedValue({ waitingAgain: 0 });
    api.client = { checkSequenceUpdate, updateSequence, pauseSequence };
  });

  it("says how many approved emails will wait again, and saves only after a yes", async () => {
    checkSequenceUpdate.mockResolvedValue({ waitingAgain: 1200 });
    updateSequence.mockResolvedValue({ waitingAgain: 1200 });
    await show(editor());
    await type(box(TEXT), "New");
    await click(button("Save emails"));
    expect(dialog().textContent).toContain("1,200 emails you approved get another text, so they wait for your approval again.");
    expect(updateSequence).not.toHaveBeenCalled();
    await click(button("Save emails", dialog()));
    expect(updateSequence).toHaveBeenCalledExactlyOnceWith("s1", expect.objectContaining({ steps_version: "1" }));
    expect(router.push).toHaveBeenCalledWith("/app/sequences/s1?saved=1200");
    expect(kept()).toBeNull();
  });

  it("doesn't ask when no approval is lost, and stays forgotten when its own save comes back", async () => {
    await show(editor());
    await type(box(TEXT), "New ");
    await click(button("Save emails"));
    expect(updateSequence).toHaveBeenCalledOnce();
    // The server trimmed the text and gave it another version before the page changed.
    await show(editor({ version: "2", steps: [{ subject: "Hi", body: "New", delay_days: 0 }] }));
    expect(text()).not.toContain("This sequence changed");
    expect(kept()).toBeNull();
  });

  it("keeps unsaved changes for the next visit, with a way to start over", async () => {
    await show(editor());
    expect(kept()).toBeNull();
    await type(box(TEXT), "Half written");
    await reopen(editor());
    expect(text()).toContain("Your unsaved changes are back.");
    expect(box(TEXT).value).toBe("Half written");
    await click(button("Start over"));
    await click(button("Start over", dialog()));
    expect(box(TEXT).value).toBe("Old");
    expect(kept()).toBeNull();
  });

  it("asks which to keep when the sequence changed meanwhile", async () => {
    await show(editor());
    await type(box(TEXT), "Mine");
    const theirs = { version: "2", steps: [{ subject: "Hi", body: "Theirs", delay_days: 0 }] };
    await reopen(editor(theirs));
    expect(text()).toContain("This sequence changed after you started editing.");
    expect(button("Save emails").disabled).toBe(true);
    expect([...document.querySelectorAll("textarea")].map((t) => t.value)).toEqual(["Mine", "Theirs"]);

    await click(button("Keep my changes"));
    await click(button("Save emails"));
    expect(updateSequence).toHaveBeenCalledWith("s1", expect.objectContaining({ steps_version: "2", steps: [expect.objectContaining({ body: "Mine" })] }));
  });

  it("can go on with the saved emails instead", async () => {
    await show(editor());
    await type(box(TEXT), "Mine");
    await reopen(editor({ version: "2", steps: [{ subject: "Hi", body: "Theirs", delay_days: 0 }] }));
    await click(button("Use the saved emails"));
    expect(box(TEXT).value).toBe("Theirs");
    expect(kept()).toBeNull();
  });

  it("fetches the sequence again when someone saved it a moment before, and keeps the text", async () => {
    checkSequenceUpdate.mockRejectedValue(changed());
    await show(editor());
    await type(box(TEXT), "Mine");
    await click(button("Save emails"));
    expect(router.refresh).toHaveBeenCalled();
    expect(updateSequence).not.toHaveBeenCalled();
    expect(box(TEXT).value).toBe("Mine");
  });

  it("offers to pause one that is sending, and saves nothing until then", async () => {
    pauseSequence.mockResolvedValue({ name: "Founders" });
    await show(editor({ status: "active" }));
    expect(text()).toContain("This sequence is sending.");
    expect(box(TEXT).closest("fieldset")!.disabled).toBe(true);
    expect(button("Save emails").disabled).toBe(true);
    await click(button("Pause sending"));
    expect(pauseSequence).toHaveBeenCalledWith("s1");
  });
});

describe("a new sequence", () => {
  const form = (workspaceId = "w1") => <SequenceForm workspaceId={workspaceId} tables={[table]} mailboxes={[{ id: "m1", email: "me@example.com", status: "active" }]} />;
  const kept = (ws = "w1") => localStorage.getItem(newDraftKey(ws));

  it("is there on return, in its own workspace only, until someone starts over", async () => {
    await show(form());
    expect(kept()).toBeNull();
    await type(box("Name"), "Q4 founders");
    await reopen(form("w2"));
    expect(box("Name").value).toBe("");
    await reopen(form());
    expect(text()).toContain("Your unsaved sequence is back.");
    expect(box("Name").value).toBe("Q4 founders");
    await click(button("Start over"));
    await click(button("Start over", dialog()));
    expect(box("Name").value).toBe("");
    expect(kept()).toBeNull();
  });

  it("is forgotten once saved, and kept when saving fails", async () => {
    const createSequence = vi.fn().mockRejectedValueOnce(new MeerkoApiError(400, "Write a subject")).mockResolvedValueOnce({ id: "s9" });
    api.client = { createSequence };
    await show(form());
    await type(box("Name"), "Q4 founders");
    await type(box("Subject"), "Hello");
    await click(button("Save as draft"));
    expect(kept()).toContain("Q4 founders");
    await click(button("Save as draft"));
    expect(router.push).toHaveBeenCalledWith("/app/sequences/s9");
    expect(kept()).toBeNull();
  });

  it("is forgotten on signing out, with every other unsaved sequence and nothing else", () => {
    localStorage.setItem(newDraftKey("w1"), "{}");
    localStorage.setItem(editDraftKey("w2", "s1"), "{}");
    localStorage.setItem("theme", "x");
    forgetSequenceDrafts();
    expect(Object.keys(localStorage)).toEqual(["theme"]);
  });

  it("ignores a kept copy it can't read", async () => {
    localStorage.setItem(newDraftKey("w1"), '{"name":5,"steps":"x"}');
    await show(form());
    expect(text()).not.toContain("Your unsaved sequence is back.");
  });
});
