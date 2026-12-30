// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PendingEmail } from "@meerko/sdk";

// What the dashboard says about emails that wait (#298, #302, #303, #312). Made-up people, no API.

const api = vi.hoisted(() => ({ client: {} as Record<string, unknown> }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {}, refresh() {} }), usePathname: () => "/app", redirect: vi.fn() }));
vi.mock("@/lib/meerko", () => ({ meerko: async () => api.client, load: (fn: (c: unknown) => unknown) => fn(api.client), mcpUrl: () => "https://example.com/mcp", apiUrl: () => "", safeNext: () => null, SESSION_COOKIE: "s" }));
vi.mock("@/components/app/getting-started", () => ({ GettingStarted: () => null }));
vi.mock("@/components/app/drawn-for", () => ({ drawnFor: <T,>(page: T) => page }));

const AS_OF = "2026-10-05T08:30:00.123456+00:00";
const email = (i: number): PendingEmail => ({ enrollment_id: `e${i}`, sequence_id: "s1", sequence_name: "S", to: `p${i}@example.com`, step: 1, subject: "Hi", body: "Hello", send_at: null, text_version: "v1" });

describe("Approve all", () => {
  let root: Root;
  const approve = vi.fn(async (_: unknown): Promise<{ approved: number; text_changed?: true }> => ({ approved: 1 }));
  const button = (text: string, within: ParentNode = document) => [...within.querySelectorAll("button")].find((b) => b.textContent === text)!;
  const click = (el: HTMLElement) => act(async () => el.click());
  const show = async (n: number, total: number, asOf: string | null = AS_OF) => {
    const { PendingEmails } = await import("./pending-emails");
    const ui: ReactNode = <PendingEmails sequenceId="s1" emails={Array.from({ length: n }, (_, i) => email(i))} total={total} asOf={asOf} />;
    await act(async () => root.render(ui));
  };

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
    approve.mockClear();
    api.client = { approveEmails: approve };
    document.body.innerHTML = "<div></div>";
    root = createRoot(document.body.firstElementChild!);
  });
  afterEach(() => act(async () => root.unmount()));

  it("approves exactly the emails on the screen when it shows them all", async () => {
    await show(2, 2);
    await click(button("Approve all 2"));
    expect(approve).toHaveBeenCalledExactlyOnceWith({ emails: [{ enrollment_id: "e0", step: 1, text_version: "v1" }, { enrollment_id: "e1", step: 1, text_version: "v1" }] });
  });

  it("asks first when there are more, with the real number, and approves those as the page was drawn", async () => {
    await show(20, 5000);
    await click(button("Approve all 5,000"));
    expect(approve).not.toHaveBeenCalled();
    const dialog = document.querySelector("dialog")!;
    expect(dialog.textContent).toContain("Approve all 5,000?");
    expect(dialog.textContent).toContain("You have seen 20 of them.");
    await click(button("Approve all 5,000", dialog));
    expect(approve).toHaveBeenCalledExactlyOnceWith({ sequenceId: "s1", asOf: AS_OF, total: 5000, textVersion: "v1" });
  });

  it("says that the text changed when the page is older than it, and stays to say it (#324)", async () => {
    const { revalidatePath } = await import("next/cache");
    vi.mocked(revalidatePath).mockClear();
    approve.mockResolvedValueOnce({ approved: 0, text_changed: true });
    await show(2, 2);
    await click(button("Approve all 2"));
    expect(document.body.textContent).toContain("The text of these emails changed after you opened this page, so they were not approved. Reload the page and read them again.");
    expect(document.body.textContent).not.toContain("Approved 0");
    expect(revalidatePath).not.toHaveBeenCalled();
    await click(button("Approve all 2"));
    expect(document.body.textContent).toContain("Approved 1 email");
    expect(revalidatePath).toHaveBeenCalledWith("/app", "layout");
  });

  it("approves nothing when the person says no", async () => {
    await show(20, 5000);
    await click(button("Approve all 5,000"));
    await click(button("Cancel"));
    expect(approve).not.toHaveBeenCalled();
  });
});

describe("Add everyone", () => {
  const result = (enrolled: number, left: number, already: number) => ({ enrolled, left, skipped: { already_enrolled: already, duplicate: 2, no_email: 0 }, notices: { in_other_sequence: 1, answered_before: 0 }, byMailbox: {} });

  it("goes on until the table is done, and says what it skipped", async () => {
    const enrollRows = vi.fn().mockResolvedValueOnce(result(5000, 4000, 0)).mockResolvedValueOnce(result(4000, 0, 5000));
    api.client = { enrollRows };
    const { enrollTable } = await import("@/app/app/actions");
    expect(await enrollTable("s1")).toEqual({ ok: true, message: "Added 9,000 people · skipped 2 with an address already in it. 2 of them are still in another sequence." });
  });

  it("says how many are left out when it stops before the end", async () => {
    api.client = { enrollRows: vi.fn(async () => result(5000, 700, 0)) };
    const { enrollTable } = await import("@/app/app/actions");
    expect(await enrollTable("s1")).toMatchObject({ message: expect.stringContaining("Added 50,000 people") });
    expect(await enrollTable("s1")).toMatchObject({ message: expect.stringContaining("700 people left out: press again to add them.") });
  });
});

describe("Overview", () => {
  const overview = async (activity: string, waitingApproval: number, mailbox: object = {}) => {
    const stages = { new: 0, contacted: 0, replied: 0, meeting: 0, won: 0, lost: 0 };
    api.client = {
      pipeline: async () => ({ total: 0, replied: 0, stages }),
      listSequences: async () => [{ id: "s1", status: "active" }],
      repliesPage: async () => ({ replies: [], conversations: 0 }),
      listDrafts: async () => [],
      listMailboxes: async () => [{ email: "me@example.com", status: "active", heldAt: null, ...mailbox }],
      getOnboarding: async () => ({}),
      sequenceStats: async () => ({ id: "s1", name: "Founders", status: "active", activity, waitingApproval, enrolled: 9, emailsSent: 0, replyRate: 0, states: {}, steps: [] }),
    };
    const { default: Page } = await import("@/app/app/page");
    const el = document.createElement("div");
    el.innerHTML = renderToStaticMarkup(await Page());
    return el;
  };
  const link = (el: Element, text: string) => [...el.querySelectorAll("a")].find((a) => a.textContent === text)?.getAttribute("href");

  it("lists emails waiting for approval, and doesn't call the sequence sending", async () => {
    const el = await overview("waiting_approval", 1234);
    expect(el.textContent).not.toContain("Nothing waiting");
    expect(el.textContent).toContain("1,234 emails waiting");
    expect(link(el, "Approve")).toBe("/app/sequences/s1#approval");
    expect(el.textContent).toContain("needs approval");
    expect(el.textContent).toContain("0 sequences sending");
  });

  it("lists a mailbox Meerko paused, with the way to resume it", async () => {
    const el = await overview("mailbox_paused", 0, { heldAt: "2026-10-05T08:30:00Z", holdDetail: "6 hard bounces" });
    expect(el.textContent).toContain("6 hard bounces");
    expect(link(el, "Resume")).toBe("/app/settings#mailboxes");
    expect(el.textContent).toContain("stopped");
    expect(el.textContent).toContain("0 sequences sending");
  });
});
