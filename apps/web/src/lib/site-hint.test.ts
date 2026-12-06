import { describe, expect, it } from "vitest";
import { checkSite, SITE_PATTERN } from "./site-hint";

// How a browser applies an input's `pattern`: the whole value, with the `v` flag.
const pattern = new RegExp(`^(?:${SITE_PATTERN})$`, "v");

describe("checkSite", () => {
  it("accepts anything with a hostname, URLs included", () => {
    expect(checkSite("acme.com")).toEqual({ host: "acme.com" });
    expect(checkSite(" https://www.Acme.com/about ")).toEqual({ host: "acme.com" });
    expect(checkSite("my-shop.co.uk")).toEqual({ host: "my-shop.co.uk" });
  });

  it("refuses an email address, offering its domain only when it isn't a free mail provider's", () => {
    expect(checkSite("name@gmail.com")).toEqual({ host: null, suggest: null });
    expect(checkSite("Name@Outlook.com")).toEqual({ host: null, suggest: null });
    expect(checkSite("jane@acme.com")).toEqual({ host: null, suggest: "acme.com" });
    expect(checkSite("jane@")).toEqual({ host: null, suggest: null });
  });

  it("refuses text that isn't a website", () => {
    expect(checkSite("")).toEqual({ host: null, suggest: null });
    expect(checkSite("my company")).toEqual({ host: null, suggest: null });
    expect(checkSite("acme")).toEqual({ host: null, suggest: null });
  });
});

describe("SITE_PATTERN (the field's check without JS)", () => {
  it("lets websites through", () => {
    for (const v of ["acme.com", "https://www.acme.com/about", "www.acme.co.uk"]) expect(pattern.test(v)).toBe(true);
  });

  it("stops email addresses and words", () => {
    for (const v of ["name@gmail.com", "jane@acme.com", "acme", "my company"]) expect(pattern.test(v)).toBe(false);
  });
});
