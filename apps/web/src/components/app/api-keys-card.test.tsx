// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const KEY = "mk_test_123";
vi.mock("@/components/app/act", () => ({ actions: { createApiKey: async () => ({ ok: true, key: KEY }), revokeApiKey: vi.fn() } }));

let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  document.body.innerHTML = "<div id=root></div>";
  root = createRoot(document.querySelector("#root")!);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

async function created(cloud: boolean) {
  const { ApiKeysCard } = await import("./api-keys-card");
  await act(async () => root.render(<ApiKeysCard keys={[]} apiUrl="https://api.example" canManage cloud={cloud} />));
  await act(async () => [...document.querySelectorAll("button")].find((b) => b.textContent!.includes("Create key"))!.click());
  document.querySelector<HTMLInputElement>("dialog input[name=name]")!.value = "script";
  await act(async () => document.querySelector<HTMLFormElement>("dialog form")!.requestSubmit());
  return document.querySelector("dialog")!.textContent!;
}

it("gives a self-hosted install the command to run in its copy of the code", async () => {
  expect(await created(false)).toContain(`pnpm meerko login --key ${KEY} --url https://api.example`);
});

it("gives Meerko Cloud customers a call that works from anywhere, and no repo command", async () => {
  const said = await created(true);
  expect(said).toContain(KEY);
  expect(said).not.toContain("pnpm");
  expect(said).toContain(`curl https://api.example/v1/me -H "Authorization: Bearer ${KEY}"`);
});
