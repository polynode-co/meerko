/** One headless Chrome for the email preview's screenshots, driven over its DevTools socket: a tab per picture. */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

export interface Browser {
  /** Opens `url` in a viewport `width` wide, saves the whole page as a PNG, and returns the page's height. */
  shoot(url: string, width: number, png: (height: number) => { file: string; scale: number }): Promise<number>;
  close(): Promise<void>;
}

export async function openChrome(save: (file: string, data: Buffer) => void): Promise<Browser> {
  const profile = mkdtempSync(join(tmpdir(), "meerko-chrome-"));
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profile}`], {
    stdio: ["ignore", "ignore", "pipe"],
  });
  const address = await new Promise<string>((ok, fail) => {
    let log = "";
    chrome.stderr.on("data", (chunk) => {
      log += chunk;
      const found = log.match(/ws:\/\/\S+/)?.[0];
      if (found) ok(found);
    });
    chrome.once("error", fail);
    chrome.once("exit", () => fail(new Error(`Chrome didn't start: ${log}`)));
  });

  const socket = new WebSocket(address);
  await new Promise((ok, fail) => {
    socket.onopen = ok;
    socket.onerror = () => fail(new Error("couldn't reach Chrome"));
  });
  let id = 0;
  const waiting = new Map<number, { ok: (r: any) => void; fail: (e: Error) => void }>();
  const loaded = new Map<string, () => void>();
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(String(data));
    if (m.method === "Page.loadEventFired") loaded.get(m.sessionId)?.();
    const call = waiting.get(m.id);
    if (!call) return;
    waiting.delete(m.id);
    if (m.error) call.fail(new Error(m.error.message));
    else call.ok(m.result);
  };
  const send = (method: string, params: object = {}, sessionId?: string) =>
    new Promise<any>((ok, fail) => {
      waiting.set(++id, { ok, fail });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });

  let photo: Promise<unknown> = Promise.resolve();
  return {
    async shoot(url, width, png) {
      const { targetId } = await send("Target.createTarget", { url: "about:blank" });
      const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
      const size = (height: number, deviceScaleFactor = 1) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor, mobile: false }, sessionId);
      await send("Page.enable", {}, sessionId);
      await size(600);
      const load = new Promise<void>((ok) => loaded.set(sessionId, ok));
      await send("Page.navigate", { url }, sessionId);
      await load;
      loaded.delete(sessionId);
      const { result } = await send("Runtime.evaluate", { expression: "Math.ceil(document.documentElement.getBoundingClientRect().height)" }, sessionId);
      const height = Number(result.value);
      const { file, scale } = png(height);
      // Pages load side by side but are photographed one at a time, in front and after a painted frame: tabs captured
      // together come out tiled now and then.
      const turn = photo.then(async () => {
        await send("Target.activateTarget", { targetId });
        await size(height, scale);
        await send("Runtime.evaluate", { expression: "new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))", awaitPromise: true }, sessionId);
        const { data } = await send("Page.captureScreenshot", { format: "png" }, sessionId);
        save(file, Buffer.from(data, "base64"));
        await send("Target.closeTarget", { targetId });
      });
      photo = turn.catch(() => {});
      await turn;
      return height;
    },
    async close() {
      const gone = new Promise((ok) => chrome.once("exit", ok));
      await send("Browser.close").catch(() => {});
      await gone;
      rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}
