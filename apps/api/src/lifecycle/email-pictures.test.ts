import { describe, expect, it } from "vitest";
import { applyLifecycleEmails, emailPictures, PICTURES_WAIT_MS } from "./email-pictures.ts";
import { LIFECYCLE_EMAILS, renderArtifact, syncEmails, type ArtifactEmail } from "./index.ts";
import type { PostHogApi, SyncEmail } from "./posthog-sync.ts";
import { heroUrl } from "./shell.ts";

const BANNER = heroUrl("welcome");
const MARK = "https://meerko.ai/email/meerko-mark.png";
const email: SyncEmail = {
  key: "k",
  target: { workflowId: "wf", actionId: "email_1" },
  subject: "New",
  preheader: "P",
  html: `<img src="${MARK}" alt=""><img alt="A" src="${BANNER}"><img src="https://antwork.io/iker-avatar.png">`,
  text: "new",
  fromName: "Meerko",
  replyTo: null,
  category: "marketing",
};

/** A PostHog that holds an older copy, a meerko.ai that answers per call, and a clock that only `sleep` moves. */
function world(answer: (url: string, round: number) => Response | Error) {
  const events: string[] = [];
  const lines: string[] = [];
  const rounds = new Map<string, number>();
  let time = 0;
  const flow = { updated_at: "t0", draft: null, actions: [{ id: "email_1", type: "function_email", config: { inputs: { email: { value: { subject: "Old", from: { name: "Meerko" } } } } } }] };
  const api: PostHogApi = {
    get: async () => (events.push("read"), flow),
    patch: async () => (events.push("write"), {}),
    post: async () => (events.push("write"), {}),
  };
  const deps = {
    fetch: (async (input: string | URL | Request) => {
      const url = String(input);
      const round = (rounds.get(url) ?? 0) + 1;
      rounds.set(url, round);
      events.push(`load ${url}`);
      const res = answer(url, round);
      if (res instanceof Error) throw res;
      return res;
    }) as typeof fetch,
    sleep: async (ms: number) => void (time += ms),
    now: () => time,
    log: (line: string) => void lines.push(line),
  };
  return { api, deps, events, lines, waited: () => time };
}
const image = () => new Response("x", { status: 200, headers: { "content-type": "image/jpeg" } });
const notFound = () => new Response("no", { status: 404, headers: { "content-type": "text/html" } });

describe("applyLifecycleEmails to prd", () => {
  it("writes right away when every picture loads, and only after looking", async () => {
    const w = world(image);
    const { results, missing } = await applyLifecycleEmails([email], w.api, "prd", w.deps);
    expect(results).toMatchObject([{ key: "k", status: "updated" }]);
    expect(missing).toEqual([]);
    expect(w.waited()).toBe(0);
    expect(w.events.slice(0, 3)).toEqual([`load ${MARK}`, `load ${BANNER}`, "read"]);
  });

  it("waits for the web app, then writes", async () => {
    const w = world((url, round) => (url === BANNER && round < 4 ? notFound() : image()));
    const { results } = await applyLifecycleEmails([email], w.api, "prd", w.deps);
    expect(results).toMatchObject([{ status: "updated" }]);
    expect(w.waited()).toBe(30_000);
    expect(w.lines).toHaveLength(3);
    expect(w.lines[0]).toContain(`1 of 2 email pictures don't load yet (${BANNER}: 404)`);
    expect(w.events.indexOf("write")).toBeGreaterThan(w.events.lastIndexOf(`load ${BANNER}`));
  });

  it.each([
    ["a 404", notFound, "404"],
    ["a page instead of a picture", () => new Response("<html>", { status: 200, headers: { "content-type": "text/html" } }), "200 but text/html"],
    ["no answer", () => new Error("timed out"), "timed out"],
  ])("gives up after the wait with %s, names the picture and never touches PostHog", async (_case, answer, why) => {
    const w = world((url) => (url === BANNER ? answer() : image()));
    const { results, missing } = await applyLifecycleEmails([email], w.api, "prd", w.deps);
    expect(results).toBeNull();
    expect(missing).toEqual([{ url: BANNER, why }]);
    expect(w.waited()).toBe(PICTURES_WAIT_MS);
    expect(w.events.filter((e) => !e.startsWith("load"))).toEqual([]);
  });
});

it("in dev looks once, says what is missing and writes anyway", async () => {
  const w = world((url) => (url === BANNER ? notFound() : image()));
  const { results, missing } = await applyLifecycleEmails([email], w.api, "dev", w.deps);
  expect(results).toMatchObject([{ status: "updated" }]);
  expect(missing).toEqual([{ url: BANNER, why: "404" }]);
  expect(w.waited()).toBe(0);
});

describe("emailPictures", () => {
  it("skips emails not wired in the env, and pictures other sites serve", () => {
    expect(emailPictures([email, { ...email, target: null, html: `<img src="${heroUrl("other")}">` }])).toEqual([MARK, BANNER]);
  });

  it("finds the logo and every banner of the real emails", () => {
    const { templates } = JSON.parse(renderArtifact()) as { templates: ArtifactEmail[] };
    const banners = new Set(LIFECYCLE_EMAILS.flatMap((e) => e.html.match(/https:\/\/meerko\.ai\/email\/heroes\/[^"]+/g) ?? []));
    expect(banners.size).toBe(11);
    expect(new Set(emailPictures(syncEmails(templates, "dev")))).toEqual(new Set([MARK, ...banners]));
  });
});
