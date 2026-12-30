import { expect, it, vi } from "vitest";
import { MeerkoApiError } from "@meerko/sdk";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "ms_x" }) }) }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect ${to}`); }, notFound: () => { throw new Error("not-found page"); } }));

it("sends a deleted table or sequence to its own page, and any other error on", async () => {
  const { loadOrGone } = await import("./meerko");
  const fail = (status: number) => loadOrGone(async () => { throw new MeerkoApiError(status, "x"); });
  await expect(fail(404)).rejects.toThrow("not-found page");
  await expect(fail(401)).rejects.toThrow("redirect /login?expired=1");
  await expect(fail(500)).rejects.toThrow("x");
});
