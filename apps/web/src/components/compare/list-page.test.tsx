import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import LemlistAlternativesPage from "@/app/alternatives/lemlist/page";
import ReplyAlternativesPage from "@/app/alternatives/reply-io/page";
import { tools } from "./tools";

vi.mock("server-only", () => ({}));
// The site's frame isn't what's tested, and its header needs a request.
vi.mock("@/components/site/page", () => ({ SitePage: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));

const pages = { "reply-io": ReplyAlternativesPage, lemlist: LemlistAlternativesPage };
const byId = Object.fromEntries(Object.values(tools).map((t) => [t.id, t]));
/** The price the page orders by: the first one in the "from" cell. */
const price = (id: string) => Number(byId[id]!.from.match(/\$(\d+)/)![1]);

describe.each(Object.entries(pages))("/alternatives/%s", (slug, Page) => {
  const html = renderToStaticMarkup(<Page />);
  const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]!));
  const list = jsonLd.find((d) => d["@type"] === "ItemList");
  const ids: string[] = list.itemListElement.map((i: { url: string }) => i.url.split("#")[1]);

  it("lists eight tools, Meerko once and never the tool the reader is leaving", () => {
    expect(ids).toHaveLength(8);
    expect(new Set(ids).size).toBe(8);
    expect(ids).toContain("meerko");
    expect(ids).not.toContain(slug);
    for (const id of ids) expect(html).toContain(`<li id="${id}"`);
  });

  it("orders each group by price, as it says", () => {
    const groups = [...html.matchAll(/<ol start="\d+".*?<\/ol>/gs)].map((m) => [...m[0].matchAll(/<li id="([^"]+)"/g)].map((x) => price(x[1]!)));
    expect(groups).toHaveLength(3);
    for (const prices of groups) expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it("says who makes Meerko before the table, and has questions with markup", () => {
    expect(html.indexOf("We make Meerko")).toBeGreaterThan(-1);
    expect(html.indexOf("We make Meerko")).toBeLessThan(html.indexOf("<table"));
    expect(jsonLd.some((d) => d["@type"] === "FAQPage")).toBe(true);
    expect(html).not.toContain("—");
  });
});
