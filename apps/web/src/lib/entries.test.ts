import { describe, expect, it } from "vitest";
import { countryCode } from "../../../../packages/core/src/countries.ts";
import { countryName } from "./country-name";
import { COMMA_INDUSTRIES, sentEntries, splitEntries, takeEntries } from "./entries";

const NET = "Technology, Information and Internet";
/** What a field makes of `text` typed a letter at a time. */
const typed = (text: string, known?: readonly string[]) => {
  const entries: string[] = [];
  let rest = "";
  for (const letter of text) {
    rest += letter;
    if (!rest.includes(",")) continue;
    const taken = takeEntries(rest, known);
    entries.push(...taken.entries);
    rest = taken.rest;
  }
  return { entries, rest };
};

describe("the entries of a list field", () => {
  it("ends one at each comma, and leaves the rest to type", () => {
    expect(typed("CEO, Head of Tides,Own")).toEqual({ entries: ["CEO", "Head of Tides"], rest: "Own" });
    expect(takeEntries(" , ,")).toEqual({ entries: [], rest: "" });
  });

  it("splits a pasted list at commas and new lines", () => {
    expect(splitEntries("Spain, France\r\nItaly\n\n Portugal ,")).toEqual(["Spain", "France", "Italy", "Portugal"]);
  });

  it.each(COMMA_INDUSTRIES)("keeps %s whole, typed or pasted", (name) => {
    expect(typed(`${name},`, COMMA_INDUSTRIES).entries).toEqual([name]);
    expect(splitEntries(`Retail, ${name.toLowerCase()}, Software Development\n${name}`, COMMA_INDUSTRIES)).toEqual(["Retail", name, "Software Development", name]);
  });

  it("waits while a comma may be part of a known name, and splits once it can't be", () => {
    expect(typed("Technology, Inf", COMMA_INDUSTRIES)).toEqual({ entries: [], rest: "Technology, Inf" });
    expect(typed("Technology, Retail,", COMMA_INDUSTRIES).entries).toEqual(["Technology", "Retail"]);
    expect(takeEntries("Technology, Inf", COMMA_INDUSTRIES, true).entries).toEqual(["Technology", "Inf"]);
  });

  it("reads one form value per entry, commas and all", () => {
    const form = new FormData();
    for (const v of [NET, " Retail ", ""]) form.append("industries", v);
    expect(sentEntries(form, "industries")).toEqual([NET, "Retail"]);
  });
});

it("shows every country by a name the API reads back as the same country", () => {
  const letters = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
  const codes = letters.flatMap((a) => letters.map((b) => a + b)).filter((c) => countryCode(c) === c);
  expect(codes.length).toBeGreaterThan(200);
  expect(codes.filter((c) => countryCode(countryName(c)) !== c)).toEqual([]);
});
