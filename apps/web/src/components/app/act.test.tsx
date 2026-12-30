// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Two tabs in two workspaces (#304) and a lost connection (#308), through the real actions with a fake API behind them.

const api = vi.hoisted(() => ({ session: { id: "north", name: "North" }, down: false, calls: [] as string[], refuse: 0 }));
const NAMES: Record<string, string> = { north: "North", harbor: "Harbor" };
const offline = vi.hoisted(() => ({ on: false }));
const release = vi.hoisted(() => ({
  since: false,
  check() {
    if (this.since) throw Object.assign(new Error('Server Action "abc" was not found on the server.'), { name: "UnrecognizedActionError" });
  },
}));
const router = vi.hoisted(() => ({ refresh: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "ms_test" }), set() {}, delete() {} }) }));
vi.mock("next/navigation", () => ({
  unstable_isUnrecognizedActionError: (err: unknown) => err instanceof Error && err.name === "UnrecognizedActionError",
  useRouter: () => router,
  usePathname: () => "/app",
  redirect: (to: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { digest: `NEXT_REDIRECT;replace;${to};307;` });
  },
}));
// The browser's request to the web server, which is what fails without a connection.
vi.mock("@/app/app/perform", async (original) => {
  const { perform } = await original<typeof import("@/app/app/perform")>();
  return {
    perform: async (...args: Parameters<typeof perform>) => {
      if (offline.on) throw new TypeError("Failed to fetch");
      release.check();
      return perform(...args);
    },
  };
});
vi.mock("@/app/login/actions", () => ({ requestEmailLink: async () => release.check(), redeemEmailLink: async () => release.check() }));

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const fakeApi: typeof fetch = async (input, init) => {
  const path = new URL(String(input)).pathname.replace("/v1", "");
  if (api.down) throw new TypeError("fetch failed");
  const page = new Headers(init?.headers).get("x-meerko-workspace");
  if (page !== null && page !== api.session.id) return json({ error: "moved", code: "workspace_changed", workspace: api.session }, 409);
  if (path === "/me") return json({ user: null, workspace: api.session });
  if (path === "/workspaces/switch") {
    if (api.refuse) return json({ error: "Workspace not found, or you aren't a member of it." }, api.refuse);
    const { workspace_id } = JSON.parse(String(init!.body));
    api.session = { id: workspace_id, name: NAMES[workspace_id]! };
    return json({ workspace: api.session });
  }
  api.calls.push(`${init?.method} ${path} in ${api.session.id}`);
  return json(path === "/icp" ? { icp: {} } : { table: { id: "t1" }, id: "t1", url: "https://checkout.example/pay" });
};

let root: Root;
const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const text = () => document.body.textContent;
const button = (label: string) => [...document.querySelectorAll("button")].find((b) => b.textContent === label)!;
const click = (el: HTMLElement) => act(async () => el.click());
/** As the browser types it: React only hears of a value set from outside through the input event. */
const type = (selector: string, value: string) =>
  act(async () => {
    const field = $<HTMLInputElement>(selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });

/** A page as the server draws it now, inside a sidebar drawn for `around`. */
async function show(ui: ReactNode, around = api.session.id) {
  const { drawnFor } = await import("./drawn-for");
  const { AroundWorkspace } = await import("./page-workspace");
  const { ActionNotice } = await import("./action-notice");
  const page = await drawnFor(async () => ui)();
  await act(async () =>
    root.render(
      <>
        <AroundWorkspace id={around}>{page}</AroundWorkspace>
        <ActionNotice />
      </>,
    ),
  );
}
const icpCard = async () => {
  const { IcpCard } = await import("./icp-card");
  return <IcpCard icp={null} countries={[]} />;
};
const otherTabMovesTo = (id: string) => void (api.session = { id, name: NAMES[id]! });

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", fakeApi);
  vi.spyOn(console, "error").mockImplementation(() => {});
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  Object.assign(api, { session: { id: "north", name: "North" }, down: false, calls: [], refuse: 0 });
  offline.on = release.since = false;
  document.body.innerHTML = "<div id=root></div>";
  root = createRoot($("#root"));
  (await import("./act")).noticeStore.set(null);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  router.refresh.mockClear();
});

describe("a page whose workspace isn't the session's any more", () => {
  it("saves nothing, says so, and saves in the right one after going back", async () => {
    await show(await icpCard());
    await type("[name=titles]", "Head of Tides");
    otherTabMovesTo("harbor");
    await click($("form button[type=submit]"));
    expect(api.calls).toEqual([]);
    expect(text()).toContain("Nothing was saved. This page is from North, but you moved to Harbor in another tab.");

    await click(button("Go back to North"));
    expect(text()).toContain("You're back in North. You can save now.");
    expect(api.calls).toEqual([]);
    expect($<HTMLInputElement>("[name=titles]").value).toBe("Head of Tides");
    await click($("form button[type=submit]"));
    expect(api.calls).toEqual(["PUT /icp in north"]);
  });

  it("puts the notice inside an open dialog, where it can be reached", async () => {
    const { NewTable } = await import("./table-actions");
    await show(<NewTable />);
    await click(button("New table"));
    await type("dialog [name=name]", "Tide tables");
    otherTabMovesTo("harbor");
    await click($("dialog button[type=submit]"));
    expect(api.calls).toEqual([]);
    expect($("dialog").textContent).toContain("Go back to North");
    expect($<HTMLInputElement>("dialog [name=name]").value).toBe("Tide tables");
  });

  it("buys nothing either, though that action answers with a redirect", async () => {
    const { actions } = await import("./act");
    await show(null);
    otherTabMovesTo("harbor");
    await act(async () => void (await actions.buyCredits(new FormData())));
    expect(api.calls).toEqual([]);
    expect(text()).toContain("Nothing was saved.");
  });

  it("offers the other workspace when the person can't go back", async () => {
    await show(await icpCard());
    otherTabMovesTo("harbor");
    await click($("form button[type=submit]"));
    api.refuse = 404;
    await click(button("Go back to North"));
    expect(text()).toContain("Couldn't go back to North");
    expect(button("Open Harbor")).toBeTruthy();
  });

  it("draws the sidebar again when a page opens in another workspace than the sidebar's", async () => {
    otherTabMovesTo("harbor");
    await show(null, "north");
    expect(router.refresh).toHaveBeenCalledOnce();
    await show(null, "harbor");
    expect(router.refresh).toHaveBeenCalledOnce();
  });
});

describe("a lost connection", () => {
  it.each(["the browser is offline", "the API is down"])("keeps the page and what's typed, and tries only once: %s", async (why) => {
    const { SlackCard } = await import("./slack-card");
    await show(<SlackCard connection={null} appAvailable={false} canManage />);
    await type("[name=url]", "https://hooks.slack.example/T1");
    offline.on = why.includes("offline");
    api.down = !offline.on;
    await click($("form button[type=submit]"));
    expect(text()).toContain("The connection was lost. What you wrote is still here.");
    // React empties this form after its action answers.
    expect($<HTMLInputElement>("[name=url]").value).toBe("https://hooks.slack.example/T1");

    offline.on = api.down = false;
    await act(async () => new Promise((r) => setTimeout(r, 50)));
    expect(api.calls).toEqual([]);
    await click($("form button[type=submit]"));
    expect(api.calls).toHaveLength(1);
    expect(text()).not.toContain("The connection was lost");
    expect($<HTMLInputElement>("[name=url]").value).toBe("");
  });

  it("keeps what a form was already asking", async () => {
    const { actions } = await import("./act");
    await show(null);
    offline.on = true;
    const asked = { ok: false as const, error: "Which column has the emails?", columns: ["Mail", "Name"], guess: 0 };
    await act(async () => expect(await actions.importCsv(asked, new FormData())).toEqual({ ...asked, error: "The connection was lost. Try again." }));
  });

  it("still lets redirects and the server's own errors through", async () => {
    const { actions } = await import("./act");
    await show(null);
    await expect(actions.createTable(null, new Map([["name", "x"]]) as unknown as FormData)).rejects.toMatchObject({ digest: expect.stringContaining("/app/leads/t1") });
    await expect((actions as unknown as Record<string, () => Promise<void>>).noSuchAction!()).rejects.toThrow("Unknown action");
  });
});

describe("a page opened before a release (#341)", () => {
  const UPDATED = "Meerko was updated since you opened this page.";

  it("offers a reload, keeps what's typed and sends nothing", async () => {
    const { SlackCard } = await import("./slack-card");
    await show(<SlackCard connection={null} appAvailable={false} canManage />);
    await type("[name=url]", "https://hooks.slack.example/T1");
    release.since = true;
    await click($("form button[type=submit]"));
    expect(text()).toContain(UPDATED);
    expect(button("Reload")).toBeTruthy();
    expect($<HTMLInputElement>("[name=url]").value).toBe("https://hooks.slack.example/T1");
    expect(api.calls).toEqual([]);
  });

  it("offers it on the sign-in pages too, which bring their own notice", async () => {
    const { LoginForm } = await import("./login-form");
    const { EmailLinkConfirm } = await import("./email-link-confirm");
    release.since = true;
    await act(async () => root.render(<LoginForm googleUrl={null} emailLinks inviteOnly={false} />));
    await type("[name=email]", "ada@example.com");
    await act(async () => $<HTMLFormElement>("form").requestSubmit());
    expect(text()).toContain(UPDATED);
    expect(button("Reload")).toBeTruthy();
    expect($<HTMLInputElement>("[name=email]").value).toBe("ada@example.com");

    await act(async () => root.render(<EmailLinkConfirm token="t" />));
    expect(text()).not.toContain(UPDATED);
    await click($("form button[type=submit]"));
    expect(text()).toContain(UPDATED);
    expect(button("Reload")).toBeTruthy();
  });
});

// What makes the checks above hold for actions and pages written later.
describe("nothing goes around the shared door", () => {
  const src = join(import.meta.dirname, "../..");
  const files = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f))
    .map((f) => [f, readFileSync(join(src, f), "utf8")] as const);

  it("components call server actions through act.ts, never by importing them", () => {
    // Signing in happens outside any workspace; the onboarding's `snapshot` only reads.
    const allowed = ["app/app/perform.ts", "components/app/login-form.tsx", "components/app/email-link-confirm.tsx", "app/onboarding/page.tsx", "app/onboarding/flow.tsx"];
    const direct = files.filter(([, code]) => /^import (?!type\b)[^;]*?from "[^"]*\/actions";/m.test(code)).map(([f]) => f);
    expect(direct.filter((f) => !allowed.includes(f)), 'use `const { … } = actions` from "@/components/app/act"').toEqual([]);
    expect(files.find(([f]) => f === "app/onboarding/flow.tsx")![1]).toContain('import { snapshot, type Snapshot } from "./actions";');
  });

  it("only the actions that change workspace, and reading the onboarding, use a client that isn't tied to the page's", () => {
    const uses = files
      .filter(([, code]) => /^\s*["']use server["']/.test(code))
      .flatMap(([, code]) => code.replace(/\/\*[^]*?\*\/|^\s*\/\/.*$/gm, "").split(/^export /m).filter((part) => /\bsession\b(?=\(\)|\);)/.test(part)).map((part) => part.match(/function (\w+)/)?.[1]));
    expect(uses.sort()).toEqual(["createWorkspace", "returnToWorkspace", "snapshot", "switchWorkspace"]);
  });

  it("every page of the app remembers the workspace it was drawn for", () => {
    const bare = files.filter(([f, code]) => /^app\/app\/(.*\/)?page\.tsx$/.test(f) && !code.includes("export default drawnFor(")).map(([f]) => f);
    // Only a redirect.
    expect(bare).toEqual(["app/app/about-you/page.tsx"]);
  });
});
