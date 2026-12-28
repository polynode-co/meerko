import { describe, expect, it } from "vitest";
// Relative, not @meerko/sdk: core doesn't depend on the SDK, it only checks the copy.
import { PLATFORM_HOSTS as SDK_PLATFORM_HOSTS } from "../../../sdk/src/constants.ts";
import { companyToRow, IcypeasClient, IcypeasError, icypeasProvider, personToRow, PLATFORM_HOSTS, toDomain } from "./icypeas.ts";
import { MissingInputError, type EnrichmentProvider } from "./types.ts";
import { runWaterfall } from "./waterfall.ts";

/** Fake fetch that answers each path from a queue of JSON bodies and records requests. */
function fakeFetch(routes: Record<string, unknown[]>, status = 200) {
  const calls: { path: string; body: any; auth: string | null }[] = [];
  const fn = (async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname.replace(/^\/api/, "");
    calls.push({ path, body: JSON.parse(String(init.body)), auth: new Headers(init.headers).get("authorization") });
    const queue = routes[path];
    if (!queue?.length) throw new Error(`unexpected request to ${path}`);
    const body = queue.length > 1 ? queue.shift() : queue[0];
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  return { fn, calls };
}

const client = (fetch: typeof globalThis.fetch) =>
  new IcypeasClient({ apiKey: "key_123", fetch, sleep: async () => {}, pollIntervalMs: 0 });

const queued = { success: true, item: { _id: "abc", status: "NONE" } };
const readItem = (status: string, emails: unknown[] = []) => ({ success: true, items: [{ status, results: { emails } }] });

describe("IcypeasClient", () => {
  it("polls an email search until it reaches a terminal status", async () => {
    const { fn, calls } = fakeFetch({
      "/email-search": [queued],
      "/bulk-single-searchs/read": [
        readItem("SCHEDULED"),
        readItem("IN_PROGRESS"),
        readItem("DEBITED", [{ email: "pia@slalom.example", certainty: "ultra_sure", mxProvider: "google" }]),
      ],
    });
    const res = await client(fn).emailSearch({ firstname: "Pia", lastname: "Moll", domainOrCompany: "slalom.example" });
    expect(res.emails[0]?.email).toBe("pia@slalom.example");
    expect(calls.map((c) => c.path)).toEqual(["/email-search", ...Array(3).fill("/bulk-single-searchs/read")]);
    expect(calls[0]!.auth).toBe("key_123");
    expect(calls[1]!.body).toEqual({ id: "abc" });
  });

  it("surfaces validation errors returned with HTTP 200", async () => {
    const { fn } = fakeFetch({
      "/email-search": [{ success: false, validationErrors: [{ type: "required", field: "firstname", message: "validation_required" }] }],
    });
    await expect(client(fn).emailSearch({ firstname: "", lastname: "", domainOrCompany: "x.com" })).rejects.toMatchObject({
      code: "required",
      message: "firstname: validation_required",
    });
  });

  it("throws on HTTP errors and on running out of credits", async () => {
    const unauthorized = fakeFetch({ "/email-search": [{ message: "Unauthorized access.", code: "unauthorized_access_error" }] }, 401);
    await expect(client(unauthorized.fn).emailSearch({ firstname: "a", lastname: "b", domainOrCompany: "c.com" })).rejects.toMatchObject({
      code: "unauthorized_access_error",
      status: 401,
    });

    const broke = fakeFetch({ "/email-verification": [queued], "/bulk-single-searchs/read": [readItem("INSUFFICIENT_FUNDS")] });
    await expect(client(broke.fn).verifyEmail("a@b.com")).rejects.toBeInstanceOf(IcypeasError);
  });

  it("reports an empty account on a lead search as out of credits, not as a bad search", async () => {
    // What Icypeas answers on /find-people when the account has no credits left (seen on dev, 2026-11-03).
    const { fn } = fakeFetch({ "/find-people": [{ success: false, validationErrors: [{ field: "user", message: "insufficient_credits" }] }] });
    const err = await client(fn).findPeople({ currentJobTitle: { include: ["CTO"] } }, 3).catch((e) => e);
    expect(err).toBeInstanceOf(IcypeasError);
    expect(err).toMatchObject({ code: "insufficient_funds", validation: false });
  });

  it("times out a search that never finishes", async () => {
    const { fn } = fakeFetch({ "/email-search": [queued], "/bulk-single-searchs/read": [readItem("IN_PROGRESS")] });
    const c = new IcypeasClient({ apiKey: "k", fetch: fn, sleep: async () => {}, pollTimeoutMs: -1 });
    await expect(c.emailSearch({ firstname: "a", lastname: "b", domainOrCompany: "c.com" })).rejects.toMatchObject({ code: "timeout" });
  });

  it("follows pagination tokens and stops at the limit", async () => {
    const lead = (n: number) => ({ name: `Co ${n}` });
    const { fn, calls } = fakeFetch({
      "/find-companies": [
        { success: true, total: 5, leads: [lead(1), lead(2)], pagination: { token: "t1", size: 2 } },
        { success: true, total: 5, leads: [lead(3), lead(4)], pagination: { token: "t2", size: 2 } },
      ],
    });
    const res = await client(fn).findCompanies({ location: { include: ["ES"] } }, 3);
    expect(res.total).toBe(5);
    expect(res.leads.map((l) => l.name)).toEqual(["Co 1", "Co 2", "Co 3"]);
    expect(calls[0]!.body.pagination).toEqual({ size: 3 });
    expect(calls[1]!.body.pagination).toEqual({ token: "t1", size: 2 });
  });
});

describe("icypeasProvider", () => {
  it("finds an email from row fields and charges only on a hit", async () => {
    const hit = fakeFetch({
      "/email-search": [queued],
      "/bulk-single-searchs/read": [readItem("DEBITED", [{ email: "orion@estudio404.example", certainty: "ultra_sure" }])],
    });
    const row = { first_name: "Orión", last_name: "García Vidal", domain: "https://www.estudio404.example/" };
    expect(await icypeasProvider(client(hit.fn)).enrich("email", row)).toMatchObject({
      value: "orion@estudio404.example",
      confidence: "ultra_sure",
      providerCost: 1,
    });
    expect(hit.calls[0]!.body.domainOrCompany).toBe("estudio404.example");

    const miss = fakeFetch({ "/email-search": [queued], "/bulk-single-searchs/read": [readItem("DEBITED_NOT_FOUND")] });
    expect(await icypeasProvider(client(miss.fn)).enrich("email", row)).toMatchObject({ value: null, providerCost: 0 });
  });

  it("skips a lead whose only site is a platform like instagram.com, so no lookup is paid for", async () => {
    const { fn, calls } = fakeFetch({});
    for (const row of [
      { first_name: "Nora", last_name: "Whitlock", domain: "instagram.com", company: "Bright Kitchen with Nora" },
      { first_name: "Nora", last_name: "Whitlock", profile_url: "https://linktr.ee/brightkitchen", company: "Bright Kitchen with Nora" },
    ]) {
      await expect(icypeasProvider(client(fn)).enrich("email", row)).rejects.toBeInstanceOf(MissingInputError);
    }
    expect(calls).toHaveLength(0);
  });

  it("uses the real domain when a row has one besides a platform page", async () => {
    const hit = fakeFetch({ "/email-search": [queued], "/bulk-single-searchs/read": [readItem("DEBITED_NOT_FOUND")] });
    const row = { first_name: "Nora", last_name: "Whitlock", domain: "brightkitchen.example", profile_url: "https://instagram.com/brightkitchen" };
    await icypeasProvider(client(hit.fn)).enrich("email", row);
    expect(hit.calls[0]!.body.domainOrCompany).toBe("brightkitchen.example");
  });

  it("still searches by company name when a row has no site at all", async () => {
    const hit = fakeFetch({ "/email-search": [queued], "/bulk-single-searchs/read": [readItem("DEBITED_NOT_FOUND")] });
    await icypeasProvider(client(hit.fn)).enrich("email", { first_name: "Nora", last_name: "Whitlock", company: "Bright Kitchen" });
    expect(hit.calls[0]!.body.domainOrCompany).toBe("Bright Kitchen");
  });

  it("rejects rows without enough input", async () => {
    const { fn } = fakeFetch({});
    await expect(icypeasProvider(client(fn)).enrich("email", { first_name: "Ana" })).rejects.toBeInstanceOf(MissingInputError);
  });

  it("returns the verification certainty", async () => {
    const { fn } = fakeFetch({
      "/email-verification": [queued],
      "/bulk-single-searchs/read": [readItem("DEBITED", [{ email: "a@b.com", certainty: "probable" }])],
    });
    expect(await icypeasProvider(client(fn)).enrich("email_verification", { email: "a@b.com" })).toMatchObject({
      value: "probable",
      providerCost: 0.1,
    });
  });
});

describe("Icypeas phone search", () => {
  const found = { success: true, status: "FOUND", phones: ["+33600000000", "+33100000000"], searchId: "s1" };
  const notFound = { success: true, status: "NOT_FOUND", phones: [], searchId: "s2" };

  it("answers directly from a LinkedIn profile URL, no polling, and takes the first number", async () => {
    const { fn, calls } = fakeFetch({ "/sync/phone-search": [found] });
    const row = { first_name: "Ana", linkedin_url: "https://www.linkedin.com/in/ana-example", email: "ana@acme.example" };
    expect(await icypeasProvider(client(fn)).enrich("phone", row)).toMatchObject({ value: "+33600000000", providerCost: 20 });
    expect(calls).toEqual([{ path: "/sync/phone-search", body: { profileUrl: "https://www.linkedin.com/in/ana-example" }, auth: "key_123" }]);
  });

  it("falls back to the email when the LinkedIn URL isn't a person's profile, and is free on a miss", async () => {
    const { fn, calls } = fakeFetch({ "/sync/phone-search": [notFound] });
    const row = { linkedin_url: "https://www.linkedin.com/company/acme", email: "ana@acme.example" };
    expect(await icypeasProvider(client(fn)).enrich("phone", row)).toMatchObject({ value: null, providerCost: 0 });
    expect(calls[0]!.body).toEqual({ email: "ana@acme.example" });
  });

  it("skips rows with neither a profile URL nor an email, without a call", async () => {
    const { fn, calls } = fakeFetch({});
    await expect(icypeasProvider(client(fn)).enrich("phone", { first_name: "Ana", last_name: "Ruiz", company: "Acme" })).rejects.toBeInstanceOf(
      MissingInputError,
    );
    expect(calls).toHaveLength(0);
  });

  it("treats a refused target as missing input, and an unavailable service as an error to retry", async () => {
    const refused = fakeFetch({ "/sync/phone-search": [{ message: "The phone finder refused the given data.", code: "phone_finder_validation_error" }] }, 422);
    await expect(icypeasProvider(client(refused.fn)).enrich("phone", { email: "ana@acme.example" })).rejects.toBeInstanceOf(MissingInputError);

    const invalid = fakeFetch({
      "/sync/phone-search": [{ success: false, validationErrors: [{ field: "profileUrl", type: "InvalidPhoneSearchTargetError", message: "invalid_phone_search_target_error" }] }],
    });
    await expect(icypeasProvider(client(invalid.fn)).enrich("phone", { email: "ana@acme.example" })).rejects.toBeInstanceOf(MissingInputError);

    const down = fakeFetch({ "/sync/phone-search": [{ success: false, status: "NOT_FOUND", phones: [], searchId: "s3" }] });
    const err = await icypeasProvider(client(down.fn)).enrich("phone", { email: "ana@acme.example" }).catch((e) => e);
    expect(err).toBeInstanceOf(IcypeasError);
    expect(err).not.toBeInstanceOf(MissingInputError);
    expect(err).toMatchObject({ code: "unavailable", validation: false });

    const broke = fakeFetch({ "/sync/phone-search": [{ success: false, validationErrors: [{ field: "email", type: "InsufficientCredits", message: "insufficient_credits" }] }] });
    await expect(client(broke.fn).phoneSearch({ email: "ana@acme.example" })).rejects.toMatchObject({ code: "insufficient_funds" });
  });

  it("can leave phones out, so the waterfall doesn't ask it", () => {
    const { fn } = fakeFetch({});
    expect(icypeasProvider(client(fn)).supports).toContain("phone");
    expect(icypeasProvider(client(fn), { phone: false }).supports).not.toContain("phone");
  });

  describe("then Generect for the numbers Icypeas missed", () => {
    const row = { first_name: "Ana", last_name: "Ruiz", company: "Acme", linkedin_url: "https://linkedin.com/in/ana-example" };
    const generect = (value: string | null) => {
      const calls: unknown[] = [];
      const provider: EnrichmentProvider = {
        name: "generect",
        supports: ["email", "phone"],
        enrich: async (field, r) => {
          calls.push({ field, r });
          return value ? { value, confidence: "mobile", providerCost: 0.4 } : { value: null, providerCost: 0 };
        },
      };
      return { provider, calls };
    };
    const icypeas = (body: unknown) => icypeasProvider(client(fakeFetch({ "/sync/phone-search": [body] }).fn));

    it("Icypeas hit: Generect isn't asked", async () => {
      const g = generect("+34600111222");
      const res = await runWaterfall([icypeas(found), g.provider], "phone", row);
      expect(res).toMatchObject({ value: "+33600000000", provider: "icypeas", providerCost: 20 });
      expect(g.calls).toHaveLength(0);
    });

    it("Icypeas miss, Generect hit", async () => {
      const g = generect("+34600111222");
      const res = await runWaterfall([icypeas(notFound), g.provider], "phone", row);
      expect(res).toMatchObject({ value: "+34600111222", confidence: "mobile", provider: "generect", providerCost: 0.4 });
      expect(res.attempts.map((a) => [a.provider, a.outcome])).toEqual([["icypeas", "not_found"], ["generect", "found"]]);
    });

    it("both miss: nothing found, nothing paid", async () => {
      const res = await runWaterfall([icypeas(notFound), generect(null).provider], "phone", row);
      expect(res).toMatchObject({ value: null, provider: null, providerCost: 0 });
      expect(res.attempts.map((a) => a.outcome)).toEqual(["not_found", "not_found"]);
    });

    it("no Generect key: Icypeas alone decides", async () => {
      expect(await runWaterfall([icypeas(found)], "phone", row)).toMatchObject({ value: "+33600000000", provider: "icypeas" });
      expect(await runWaterfall([icypeas(notFound)], "phone", row)).toMatchObject({ value: null, provider: null, providerCost: 0 });
    });
  });
});

describe("runWaterfall", () => {
  const provider = (name: string, impl: EnrichmentProvider["enrich"]): EnrichmentProvider => ({
    name,
    supports: ["email"],
    enrich: impl,
  });

  it("stops at the first provider with a value, skipping misses and errors", async () => {
    let thirdCalled = false;
    const res = await runWaterfall(
      [
        provider("down", async () => {
          throw new Error("503");
        }),
        provider("miss", async () => ({ value: null, providerCost: 0 })),
        provider("hit", async () => ({ value: "a@b.com", confidence: "ultra_sure", providerCost: 1 })),
        provider("never", async () => {
          thirdCalled = true;
          return { value: "x@y.com", providerCost: 1 };
        }),
      ],
      "email",
      {},
    );
    expect(res).toMatchObject({ value: "a@b.com", provider: "hit", providerCost: 1 });
    expect(res.attempts.map((a) => a.outcome)).toEqual(["error", "not_found", "found"]);
    expect(thirdCalled).toBe(false);
  });

  it("ignores providers that don't support the field and reports a total miss", async () => {
    const verifier: EnrichmentProvider = { name: "v", supports: ["email_verification"], enrich: async () => ({ value: "x", providerCost: 0 }) };
    const res = await runWaterfall(
      [
        verifier,
        provider("skip", async () => {
          throw new MissingInputError("no name");
        }),
      ],
      "email",
      {},
    );
    expect(res).toMatchObject({ value: null, provider: null, providerCost: 0 });
    expect(res.attempts).toEqual([{ provider: "skip", durationMs: expect.any(Number), outcome: "skipped", providerCost: 0, error: "no name" }]);
  });
});

describe("row mapping", () => {
  it("normalizes domains", () => {
    expect(toDomain("https://www.Tandem.example/business")).toBe("tandem.example");
    expect(toDomain("slalom.example")).toBe("slalom.example");
    expect(toDomain("")).toBeNull();
    expect(toDomain("localhost")).toBeNull();
  });

  it("doesn't treat social, marketplace and link-in-bio hosts as the company's domain", () => {
    for (const site of ["instagram.com", "https://www.etsy.com/shop/example-shop", "linktr.ee", "itunes.apple.com", "shop.myshopify.com", "acme.wixsite.com/home"]) {
      expect(toDomain(site)).toBeNull();
    }
    expect(toDomain("brightkitchen.example")).toBe("brightkitchen.example");
    expect(toDomain("apple.com")).toBe("apple.com");
  });

  it("maps people and companies to flat table rows", () => {
    expect(
      personToRow({ firstname: "Pia", lastname: "Moll", lastJobTitle: "CEO", lastCompanyWebsite: "https://www.slalom.example/" }),
    ).toMatchObject({ first_name: "Pia", title: "CEO", domain: "slalom.example", company_size: null });

    expect(
      companyToRow({
        name: "Trafficker Digital",
        numberOfEmployees: 11,
        headcountRange: { lte: 1 },
        foundedYear: -1,
        urn: "urn:li:fs_salesCompany:37050282",
      }),
    ).toMatchObject({ employees: 11, founded_year: null, company_urn: "37050282" });
  });

  it("keeps a platform 'website' as a profile link and leaves the domain empty", () => {
    expect(companyToRow({ name: "Bright Kitchen", website: "instagram.com/brightkitchen" })).toMatchObject({
      domain: null,
      profile_url: "https://instagram.com/brightkitchen",
    });
    expect(companyToRow({ name: "Acme", website: "https://acme.example" })).not.toHaveProperty("profile_url");
    expect(personToRow({ firstname: "Nora", lastname: "W", lastCompanyWebsite: "https://linktr.ee/bk" })).toMatchObject({
      domain: null,
      company_profile_url: "https://linktr.ee/bk",
    });
  });

  it("keeps the dashboard's copy of the platform hosts equal to core's", () => {
    expect(SDK_PLATFORM_HOSTS).toEqual(PLATFORM_HOSTS);
  });
});
