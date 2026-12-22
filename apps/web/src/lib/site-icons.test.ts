import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SITE_ICONS } from "./site-icons";

// Next serves public/ as it is, so a file there is a 200 at that path with the type of its extension.
const pub = (url: string) => readFileSync(join(__dirname, "../../public", url));
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const pngSize = (file: Buffer) => `${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`;

describe("the site's icons", () => {
  it("serves /favicon.ico as an .ico with 16, 32 and 48 px", () => {
    const ico = pub("/favicon.ico");
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2)]).toEqual([0, 1]);
    const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + i * 16]);
    expect(sizes).toEqual([16, 32, 48]);
  });

  it("links the SVG, /favicon.ico, a PNG and an apple-touch-icon", () => {
    expect(SITE_ICONS.icon.map((i) => i.url)).toEqual(["/meerko-icon.svg", "/favicon.ico", "/icon.png"]);
    expect(SITE_ICONS.apple.map((i) => i.url)).toEqual(["/apple-touch-icon.png"]);
  });

  it("links only files that are in public/, at the size it says", () => {
    for (const icon of [...SITE_ICONS.icon, ...SITE_ICONS.apple]) {
      const file = pub(icon.url);
      expect(file.length, icon.url).toBeGreaterThan(0);
      if (!icon.url.endsWith(".png")) continue;
      expect([...file.subarray(0, 8)], icon.url).toEqual(PNG);
      expect(pngSize(file), icon.url).toBe(icon.sizes);
    }
  });
});
