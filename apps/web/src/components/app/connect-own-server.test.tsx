// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Onboarding } from "@meerko/sdk";
import type { Snapshot } from "@/app/onboarding/actions";
import { LISTED_MCP_URL, OFFICIAL_LISTINGS, OWN_SERVER_STEPS } from "@/lib/official-listings";

// Meerko's listings in Claude, ChatGPT and Perplexity connect Meerko Cloud and nothing else. Every place that offers
// them has to give any other install its own address and steps instead (#292), and leave Meerko Cloud's as they are.

const posthog = vi.hoisted(() => ({ __loaded: true, capture: vi.fn() }));
vi.mock("posthog-js", () => ({ default: posthog }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "ms_test" }) }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {}, replace() {}, refresh() {} }), usePathname: () => "/", redirect: vi.fn() }));
vi.mock("@/app/app/actions", () => ({}));
vi.mock("@/app/onboarding/actions", () => ({ snapshot: vi.fn(), saveAnswers: vi.fn(), saveSellsTo: vi.fn(), approveAndStart: vi.fn(), connectGmailHere: vi.fn(), connectOutlookHere: vi.fn() }));
// Reads the signed-in workspace from the API.
vi.mock("@/components/app/drawn-for", () => ({ drawnFor: <T,>(page: T) => page }));
// Async, which a client render can't do. Its one listing link is ListingLink, like the rest.
vi.mock("@/components/site/header", () => ({ SiteHeader: () => null }));

const OWN_MCP_URL = "https://meerko.north.example/mcp";

const onboarding = {
  steps: (["connect_ai", "find_leads", "find_emails", "connect_mailbox", "start_sequence"] as const).map((id) => ({ id, done: false })),
  next_step: "connect_ai",
  done_count: 0,
  milestones: { icp_set: true, ai_client_connected: false, leads_found: false, mailbox_connected: false, sequence_started: false },
} as unknown as Onboarding;
const snap: Snapshot = { onboarding, app: null, leads: null, sequence: null, started: false, mailbox: null };

let root: Root;
const hrefs = () => [...document.querySelectorAll("a")].map((a) => a.getAttribute("href")!);
const link = (text: string) => [...document.querySelectorAll("a")].find((a) => a.textContent?.includes(text))!;
const click = (el: HTMLElement) => act(async () => el.click());
const show = (ui: ReactNode) => act(async () => root.render(ui));
const listingClicks = () => posthog.capture.mock.calls.filter(([event]) => event === "official_listing_clicked").map(([, props]) => props);

/** The first-run page, on "Connect your AI". */
async function onboardingPage(agent: "claude" | "chatgpt", mcp: string) {
  localStorage.setItem("meerko.onboarding.u1", JSON.stringify({ step: "connect_ai", agents: [agent] }));
  const { OnboardingFlow } = await import("@/app/onboarding/flow");
  return (
    <OnboardingFlow key={agent} userKey="u1" initial={snap} initialStep="connect_ai" next="/app" mailboxError={null} mailboxConnected={null} connect={{ oauth: false, outlook: false }} urls={{ mcp }} />
  );
}

/** The three places that offer Claude and ChatGPT together. */
const places: Record<string, (mcp: string) => Promise<ReactNode>> = {
  getting_started: async (mcp) => {
    const { GettingStarted } = await import("./getting-started");
    return <GettingStarted onboarding={onboarding} mcpUrl={mcp} />;
  },
  welcome: async () => {
    const { default: WelcomePage } = await import("@/app/app/welcome/page");
    return WelcomePage({ searchParams: Promise.resolve({}) });
  },
  settings: async (mcp) => {
    const { ConnectedAppsCard } = await import("./connected-apps-card");
    const { connectCtas } = await import("@/lib/assistant-pages");
    return <ConnectedAppsCard apps={[]} canManage mcpUrl={mcp} connect={connectCtas} />;
  },
};

const pages = {
  claude: () => import("@/app/docs/claude/page"),
  chatgpt: () => import("@/app/docs/chatgpt/page"),
  perplexity: () => import("@/app/docs/mcp-clients/page"),
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("scrollTo", () => {});
  document.body.innerHTML = "<div id=root></div>";
  root = createRoot(document.querySelector("#root")!);
});
afterEach(async () => {
  await act(async () => root.unmount());
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** lib/meerko.ts mcpUrl reads the address from here. */
const serve = (mcp: string) => vi.stubEnv("MEERKO_PUBLIC_URL", new URL(mcp).origin);

describe("on Meerko Cloud", () => {
  beforeEach(() => serve(LISTED_MCP_URL));

  it.each(Object.entries(places))("%s links the listings and counts the clicks", async (location, place) => {
    await show(await place(LISTED_MCP_URL));
    expect(link("Connect Claude to Meerko").getAttribute("href")).toBe(OFFICIAL_LISTINGS.claude);
    expect(link("Connect ChatGPT to Meerko").getAttribute("href")).toBe(OFFICIAL_LISTINGS.chatgpt);
    await click(link("Connect Claude to Meerko"));
    await click(link("Connect ChatGPT to Meerko"));
    expect(listingClicks()).toEqual([{ client: "claude", location }, { client: "chatgpt", location }]);
  });

  it.each(["claude", "chatgpt"] as const)("the first-run page links %s's listing and counts the click", async (agent) => {
    await show(await onboardingPage(agent, LISTED_MCP_URL));
    expect(hrefs()).toContain(OFFICIAL_LISTINGS[agent]);
    await click(document.querySelector<HTMLElement>(`a[href="${OFFICIAL_LISTINGS[agent]}"]`)!);
    expect(listingClicks()).toEqual([{ client: agent, location: "onboarding" }]);
  });

  it.each(["claude", "chatgpt", "perplexity"] as const)("the docs for %s link the listing, with no custom connector steps", async (client) => {
    const { default: Page } = await pages[client]();
    await show(<Page />);
    expect(hrefs()).toContain(OFFICIAL_LISTINGS[client]);
    expect(document.body.textContent).not.toContain("isn't Meerko Cloud");
  });

  it("tells people to press Add on Claude's plugin page, in the first-run page, the checklist and the docs", async () => {
    const { default: ClaudeDocs } = await pages.claude();
    for (const ui of [await onboardingPage("claude", LISTED_MCP_URL), await places.getting_started(LISTED_MCP_URL), <ClaudeDocs key="docs" />]) {
      await show(ui);
      expect(document.body.textContent).toMatch(/plugin page.* press Add/i);
    }
  });
});

describe("on an install with its own address", () => {
  beforeEach(() => serve(OWN_MCP_URL));
  afterEach(() => {
    const listings: string[] = Object.values(OFFICIAL_LISTINGS);
    expect(hrefs().filter((h) => listings.includes(h))).toEqual([]);
    expect(listingClicks()).toEqual([]);
  });

  it.each(Object.entries(places))("%s shows the address and links its steps", async (_, place) => {
    await show(await place(OWN_MCP_URL));
    expect(document.body.textContent).toContain(OWN_MCP_URL);
    expect(link("Connect Claude to Meerko").getAttribute("href")).toBe(OWN_SERVER_STEPS.claude);
    expect(link("Connect ChatGPT to Meerko").getAttribute("href")).toBe(OWN_SERVER_STEPS.chatgpt);
    await click(link("Connect Claude to Meerko"));
    await click(link("Connect ChatGPT to Meerko"));
  });

  it.each(["claude", "chatgpt"] as const)("the first-run page shows the address and links the steps for %s", async (agent) => {
    await show(await onboardingPage(agent, OWN_MCP_URL));
    expect(document.body.textContent).toContain(OWN_MCP_URL);
    await click(document.querySelector<HTMLElement>(`a[href="${OWN_SERVER_STEPS[agent]}"]`)!);
    expect(posthog.capture).toHaveBeenCalledWith("onboarding_install_clicked", { agent });
  });

  it.each(["claude", "chatgpt", "perplexity"] as const)("the steps for %s are where the links go, with the address", async (client) => {
    const { default: Page } = await pages[client]();
    await show(<Page />);
    expect(document.getElementById(OWN_SERVER_STEPS[client].split("#")[1])).toBeTruthy();
    expect(document.body.textContent).toContain("isn't Meerko Cloud");
    expect(document.body.textContent).toContain(OWN_MCP_URL);
  });

  it.each(["claude", "chatgpt", "perplexity"] as const)("/%s sets up this server's address", async (slug) => {
    const { AssistantLanding } = await import("@/components/assistant/assistant-landing");
    await show(<AssistantLanding slug={slug} />);
    expect(document.querySelector("#setup")!.closest("section")!.textContent).toContain(OWN_MCP_URL);
    expect(hrefs()).toContain(OWN_SERVER_STEPS[slug]);
  });
});
