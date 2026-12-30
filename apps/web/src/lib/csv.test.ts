import { describe, expect, it } from "vitest";
import { decodeText, detectDelimiter, mapColumns, splitNames } from "@meerko/sdk/csv";

const bytes = (...parts: (string | number[])[]) => new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...new TextEncoder().encode(p)] : p)));

describe("CSV files as people have them (#306)", () => {
  it("reads UTF-8, UTF-16 and what Excel saves on Windows", () => {
    expect(decodeText(bytes("José €"))).toBe("José €");
    expect(decodeText(bytes([0xef, 0xbb, 0xbf], "José"))).toBe("José");
    expect(decodeText(bytes("Jos", [0xe9], ";", [0x80], ";Pe", [0xf1], "a"))).toBe("José;€;Peña");
    expect(decodeText(new Uint8Array([0xff, 0xfe, ...Buffer.from("José\tPeña", "utf16le")]))).toBe("José\tPeña");
  });

  it("finds the separator, whatever is inside quotes", () => {
    expect(detectDelimiter("Nombre;Correo;Empresa\na;b;c")).toBe(";");
    expect(detectDelimiter("First Name\tEmail\nAda\tada@x.example")).toBe("\t");
    expect(detectDelimiter('email,"notes; more; and; more"\n')).toBe(",");
    expect(detectDelimiter("\n\nemail;name")).toBe(";");
    expect(detectDelimiter("email\nada@x.example")).toBe(",");
  });

  it.each([
    ["English", ["Name", "E-mail Address", "Company Name"], ["first_name", "email", "company"]],
    ["English with both names", ["First Name", "Surname", "Work Email", "Job Title"], ["first_name", "last_name", "email", "title"]],
    ["Spanish", ["Nombre", "Apellidos", "Correo electrónico", "Compañía", "Cargo"], ["first_name", "last_name", "email", "company", "title"]],
    ["French", ["Prénom", "Nom", "Adresse e-mail", "Société", "Poste"], ["first_name", "last_name", "email", "company", "title"]],
    ["French, name first", ["Nom", "Prénom", "Courriel", "Entreprise"], ["last_name", "first_name", "email", "company"]],
    ["German", ["Vorname", "Nachname", "E-Mail-Adresse", "Firma", "Position"], ["first_name", "last_name", "email", "company", "title"]],
    ["German, name last", ["Name", "Vorname", "E-Mail", "Unternehmen"], ["last_name", "first_name", "email", "company"]],
  ])("knows the usual %s columns", (_, headers, expected) => {
    expect(mapColumns(headers).columns).toEqual(expected);
  });

  it("leaves other columns alone, and never uses one name twice", () => {
    expect(mapColumns(["Email status", "Notas", "Work email", "email"]).columns).toEqual(["Email status", "Notas", "Work email", "email"]);
    // An existing table that already has its own column by that name keeps getting it.
    expect(mapColumns(["Empresa", "Correo"], ["empresa"]).columns).toEqual(["Empresa", "email"]);
  });

  it("splits a full name into first and last", () => {
    const { columns, fullName } = mapColumns(["Name", "Email"]);
    expect(columns).toEqual(["first_name", "email"]);
    expect(splitNames([{ first_name: "Ada King Lovelace" }, { first_name: "Peña, José" }, { first_name: "Zoë" }], fullName)).toEqual([
      { first_name: "Ada", last_name: "King Lovelace" },
      { first_name: "José", last_name: "Peña" },
      { first_name: "Zoë", last_name: "" },
    ]);
    expect(mapColumns(["First name", "Email"]).fullName).toBe(false);
  });
});
