// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const posthog = vi.hoisted(() => ({ __loaded: true, capture: vi.fn() }));
vi.mock("posthog-js", () => ({ default: posthog }));

import { Asks } from "./asks";

const writeText = vi.fn<(text: string) => Promise<void>>();
let box: HTMLElement;
let root: Root;

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
  await act(async () => root.render(<Asks />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  box.remove();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const copy = (i: number) => act(async () => box.querySelectorAll("button")[i]!.click());
const status = (i: number) => box.querySelectorAll('[role="status"]')[i]!.textContent;

describe("What you can ask it", () => {
  it("copies the plain prompt, says so and tells PostHog", async () => {
    writeText.mockResolvedValue();
    await copy(1);
    expect(writeText).toHaveBeenCalledWith("Find 30 heads of sales at B2B SaaS companies in Germany with 50 to 200 employees, and verify their work emails.");
    expect(box.querySelectorAll("button")[1]!.textContent).toBe("Copied: Find the leads");
    expect(status(1)).toBe("Copied. Now paste it into Claude or ChatGPT");
    expect(status(0)).toBe("");
    expect(posthog.capture).toHaveBeenCalledExactlyOnceWith("first_prompt_copied", { client: "chatgpt", prompt: 2, location: "home" });
  });

  it("says when copying fails and leaves the prompt selected", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    await copy(0);
    expect(status(0)).toContain("It didn't copy");
    expect(getSelection()!.toString()).toBe("Read our website and set our ideal customer profile from it.");
    expect(posthog.capture).not.toHaveBeenCalled();
  });
});
