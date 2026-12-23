import { HTTPException } from "hono/http-exception";
import { describe, expect, it } from "vitest";
import { IcypeasError, InsufficientCreditsError, NotFoundError } from "@meerko/core";
import { leadSearchFailure } from "./lead-search-events.ts";

describe("leadSearchFailure", () => {
  it("names each way a count or search fails, with the status the API answers", () => {
    expect(leadSearchFailure(new InsufficientCreditsError(0, 1))).toEqual({ reason: "insufficient_credits", status: 402 });
    expect(leadSearchFailure(new NotFoundError("Table not found"))).toEqual({ reason: "table_not_found", status: 404 });
    // A table_id that isn't a uuid fails in Postgres, and the API answers 404.
    expect(leadSearchFailure(Object.assign(new Error("query failed"), { cause: { code: "22P02" } }))).toEqual({ reason: "table_not_found", status: 404 });
    expect(leadSearchFailure(new HTTPException(400, { message: "query: Invalid input" }))).toEqual({ reason: "invalid_query", status: 400 });
    expect(leadSearchFailure(new IcypeasError("unknown field", "bad_request", 400, true))).toEqual({ reason: "invalid_query", status: 400 });
    expect(leadSearchFailure(new HTTPException(503, { message: "No Icypeas key" }))).toEqual({ reason: "no_provider_key", status: 503 });
    expect(leadSearchFailure(new IcypeasError("no funds", "insufficient_funds", 402))).toEqual({ reason: "provider_out_of_credits", status: 402 });
    expect(leadSearchFailure(new IcypeasError("timeout", "timeout"))).toEqual({ reason: "provider_error", status: 502 });
    expect(leadSearchFailure(new Error("boom"))).toEqual({ reason: "internal_error", status: 500 });
  });
});
