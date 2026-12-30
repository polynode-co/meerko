// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ requestEmailLink: vi.fn(async (): Promise<{ error: string } | { sent: string }> => ({ error: "Enter a full email address, like name@company.com." })), redeemEmailLink: vi.fn(), login: vi.fn(async () => ({ ok: false, error: "That key isn't valid" })) }));
const api = vi.hoisted(() => ({ client: {} as Record<string, unknown> }));
vi.mock("@/app/login/actions", () => actions);
vi.mock("@/app/app/actions", () => new Proxy({ ...actions } as Record<string, unknown>, { has: () => true, get: (t, k) => t[k as string] ?? (k === "then" ? undefined : vi.fn()) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), useRouter: () => ({ refresh() {} }), usePathname: () => "/", notFound: () => { throw new Error("NOT_FOUND"); } }));
vi.mock("server-only", () => ({}));

let root: Root;
const render = (ui: React.ReactNode) => act(async () => root.render(ui));
const field = (selector: string) => document.querySelector<HTMLInputElement>(selector)!;
const type = (el: HTMLInputElement, value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  document.body.innerHTML = "<div id=root></div>";
  root = createRoot(document.querySelector("#root")!);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

describe("the sign-in page", () => {
  it("keeps the address that was typed when it's refused", async () => {
    const { LoginForm } = await import("./login-form");
    await render(<LoginForm googleUrl={null} emailLinks inviteOnly={false} />);
    await type(field("input[name=email]"), "name@example");
    await act(async () => document.querySelector("form")!.requestSubmit());
    expect(document.body.textContent).toContain("Enter a full email address");
    expect(field("input[name=email]").value).toBe("name@example");
  });

  it("can send the link again after a wait, and go back to correct the address", async () => {
    const { LoginForm } = await import("./login-form");
    const text = () => document.body.textContent!;
    const button = (name: string) => [...document.querySelectorAll("button")].find((b) => b.textContent!.startsWith(name));
    actions.requestEmailLink.mockClear();
    actions.requestEmailLink.mockResolvedValue({ sent: "ana@acme.exmaple" });
    await render(<LoginForm googleUrl={null} emailLinks inviteOnly={false} next="/app/inbox" attribution={{ utm_source: "x" }} />);
    await type(field("input[name=email]"), "ana@acme.exmaple");
    vi.useFakeTimers();
    await act(async () => document.querySelector("form")!.requestSubmit());
    expect(text()).toContain("We sent a sign-in link to ana@acme.exmaple");
    expect(text()).toContain("expires in 15 minutes");
    expect(text()).toContain("spam folder");
    expect(button("Send it again in 30 s")!.disabled).toBe(true);
    for (let i = 0; i < 30; i++) await act(async () => vi.advanceTimersByTime(1000));
    await act(async () => button("Send it again")!.click());
    expect(text()).toContain("Sent again.");
    expect(button("Send it again in 30 s")!.disabled).toBe(true);
    const [, form] = actions.requestEmailLink.mock.calls.at(-1) as unknown as [null, FormData];
    expect(Object.fromEntries(form)).toEqual({ email: "ana@acme.exmaple", next: "/app/inbox", utm_source: "x" });

    // The API's own limit is said, and the page stays.
    for (let i = 0; i < 30; i++) await act(async () => vi.advanceTimersByTime(1000));
    actions.requestEmailLink.mockResolvedValue({ error: "We've sent a few links to that address already." });
    await act(async () => button("Send it again")!.click());
    vi.useRealTimers();
    expect(text()).toContain("We've sent a few links");
    expect(text()).toContain("Check your inbox");

    await act(async () => button("Wrong address?")!.click());
    expect(field("input[name=email]").value).toBe("ana@acme.exmaple");
    expect(actions.requestEmailLink).toHaveBeenCalledTimes(3);
  });

  it("shows only messages it knows", async () => {
    const { default: LoginPage } = await import("@/app/login/page");
    const html = async (q: Record<string, string>) => renderToStaticMarkup(await LoginPage({ searchParams: Promise.resolve(q) }));
    expect(await html({ error: "cancelled" })).toContain("Sign-in was cancelled.");
    const other = await html({ error: "Something somebody wrote" });
    expect(other).not.toContain("Something somebody wrote");
    expect(other).toContain("Sign-in didn&#x27;t work. Try again.");
    expect(await html({ error: "constructor" })).toContain("Sign-in didn&#x27;t work. Try again.");
    expect(await html({ expired: "1" })).toContain("Your session expired. Sign in again.");
  });
});

it("lets the days between emails be cleared and typed again", async () => {
  const { SequenceForm } = await import("./sequence-form");
  await render(<SequenceForm workspaceId="w1" tables={[{ id: "t", name: "Leads", rowCount: 1, columns: [{ key: "email", name: "Email" }] }]} mailboxes={[{ id: "m", email: "me@north.example", status: "active" }]} />);
  await act(async () => [...document.querySelectorAll("button")].find((b) => b.textContent!.includes("Add a follow-up"))!.click());
  const days = field("input[type=number]");
  expect(days.value).toBe("3");
  await type(days, "");
  expect(days.value).toBe("");
  await type(days, "5");
  expect(days.value).toBe("5");
  await type(days, "");
  await act(async () => days.dispatchEvent(new FocusEvent("focusout", { bubbles: true })));
  expect(days.value).toBe("5");
});

it("doesn't say 'not found' beside an address that is there", async () => {
  const { LeadsTable } = await import("./leads-table");
  const row = (data: Record<string, unknown>) => ({ id: "r", data, stage: "new", icp: null }) as never;
  const table = (data: Record<string, unknown>) => <LeadsTable tableId="t" columns={[{ key: "email", name: "Email", kind: "email" }]} rows={[row(data)]} fields={[]} />;
  await render(table({ email: "ana@acme.example", email_verification: "not_found" }));
  expect(document.body.textContent).toContain("unverified");
  expect(document.body.textContent).not.toContain("not found");
  await render(table({ email_certainty: "not_found" }));
  expect(document.body.textContent).toContain("not found");
});
