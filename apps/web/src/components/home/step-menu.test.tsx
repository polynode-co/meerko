// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { StepMenu } from "./step-menu";

// Three steps of 400px with 50px between them, 2000px down the page, in a window 800px high.
const items = [
  { id: "step-connect", name: "Connect" },
  { id: "step-ask", name: "Ask" },
  { id: "step-approve", name: "Approve" },
];
const HEIGHT = 400;
const topOf = (i: number) => 2000 + i * (HEIGHT + 50);
const BOTTOM = 8000;

let scrollY: number;
let frames: Map<number, () => void>;
let reads: number;
let box: HTMLElement;
let root: Root;

const nextFrame = () =>
  act(async () => {
    const due = [...frames.values()];
    frames.clear();
    due.forEach((run) => run());
  });
/** The browser moves straight to `y`: one scroll event, however far it is. */
const jump = async (y: number) => {
  scrollY = y;
  window.dispatchEvent(new Event("scroll"));
  await nextFrame();
};
/** The scroll position that puts the middle of the window at `y`. */
const middleAt = (y: number) => y - window.innerHeight / 2;
const centre = (i: number) => middleAt(topOf(i) + HEIGHT / 2);
const marked = () => [...box.querySelectorAll('[aria-current="step"]')].map((a) => a.textContent);

const render = async () => {
  await act(async () => root.render(<StepMenu items={items} />));
  await nextFrame();
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("innerHeight", 800);
  scrollY = 0;
  reads = 0;
  frames = new Map();
  let last = 0;
  vi.stubGlobal("requestAnimationFrame", (run: () => void) => (frames.set(++last, run), last));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  items.forEach(({ id }, i) => {
    const step = document.body.appendChild(document.createElement("div"));
    step.id = id;
    step.getBoundingClientRect = () => {
      reads++;
      return new DOMRect(0, topOf(i) - scrollY, 600, HEIGHT);
    };
  });
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe("The menu beside the steps", () => {
  it("follows a slow scroll down and back up", async () => {
    await render();
    const seen: string[] = [];
    const look = () => {
      const now = marked().join();
      if (seen.at(-1) !== now) seen.push(now);
    };
    for (let y = 0; y <= 4000; y += 20) await jump(y).then(look);
    for (let y = 4000; y >= 0; y -= 20) await jump(y).then(look);
    expect(seen).toEqual(["Connect", "Ask", "Approve", "Ask", "Connect"]);
  });

  it("marks the third step after a fast scroll past the second", async () => {
    await render();
    await jump(centre(1));
    expect(marked()).toEqual(["Ask"]);
    await jump(centre(2));
    expect(marked()).toEqual(["Approve"]);
  });

  it("marks the first step after a jump up from the bottom, even when the middle is above it", async () => {
    await render();
    await jump(BOTTOM);
    expect(marked()).toEqual(["Approve"]);
    await jump(middleAt(topOf(0) - 60));
    expect(marked()).toEqual(["Connect"]);
  });

  it("marks the last step after a jump down that lands past it", async () => {
    await render();
    await jump(middleAt(topOf(2) + HEIGHT + 60));
    expect(marked()).toEqual(["Approve"]);
  });

  it("marks the nearer step when the middle falls between two", async () => {
    await render();
    await jump(middleAt(topOf(1) - 10));
    expect(marked()).toEqual(["Ask"]);
    await jump(middleAt(topOf(1) - 40));
    expect(marked()).toEqual(["Connect"]);
  });

  it("marks the step a link opens the page at, before any scroll", async () => {
    scrollY = topOf(1) - 211;
    await render();
    expect(marked()).toEqual(["Ask"]);
  });

  it("marks the first step at the top of the page", async () => {
    await render();
    expect(marked()).toEqual(["Connect"]);
  });

  it("looks again when the window changes size", async () => {
    await render();
    await jump(middleAt(topOf(1) + 10));
    expect(marked()).toEqual(["Ask"]);
    vi.stubGlobal("innerHeight", 600);
    window.dispatchEvent(new Event("resize"));
    await nextFrame();
    expect(marked()).toEqual(["Connect"]);
  });

  it("measures once a frame, however many scroll events there are, and stops when it goes", async () => {
    await render();
    reads = 0;
    for (let i = 0; i < 20; i++) window.dispatchEvent(new Event("scroll"));
    expect(reads).toBe(0);
    await nextFrame();
    expect(reads).toBe(items.length);
    window.dispatchEvent(new Event("scroll"));
    await act(async () => root.render(null));
    expect(frames.size).toBe(0);
    window.dispatchEvent(new Event("scroll"));
    expect(frames.size).toBe(0);
  });
});
