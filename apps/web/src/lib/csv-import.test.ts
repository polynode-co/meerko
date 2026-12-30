import { describe, expect, it } from "vitest";
import { decodeCsvBytes, detectCsvDelimiter, parseLeadsCsv } from "./csv-import";

describe("csv-import", () => {
  it("detects semicolon delimiter from European Excel exports and maps localized headers", () => {
    const csv = "Nombre;Correo;Empresa\nAna;ana@example.com;Acme\n";
    const result = parseLeadsCsv(new TextEncoder().encode(csv));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.delimiter).toBe(";");
    expect(result.rows).toEqual([
      { first_name: "Ana", email: "ana@example.com", company: "Acme" },
    ]);
  });

  it("detects tab delimiter and maps common English aliases like E-mail Address and Company Name", () => {
    const tsv = "Name\tE-mail Address\tCompany Name\nAda Lovelace\tada@analytical.org\tAnalytical\n";
    const result = parseLeadsCsv(new TextEncoder().encode(tsv));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.delimiter).toBe("\t");
    expect(result.rows).toEqual([
      { first_name: "Ada Lovelace", email: "ada@analytical.org", company: "Analytical" },
    ]);
  });

  it("maps Name, E-mail Address, Company Name on comma-separated CSV", () => {
    const csv = "Name,E-mail Address,Company Name,Custom Note\nGrace,grace@navy.mil,USN,COBOL\n";
    const result = parseLeadsCsv(new TextEncoder().encode(csv));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.delimiter).toBe(",");
    expect(result.rows).toEqual([
      { first_name: "Grace", email: "grace@navy.mil", company: "USN", "Custom Note": "COBOL" },
    ]);
  });

  it("honors Excel sep=; header directive", () => {
    const csv = "sep=;\nVorname;E-Mail-Adresse;Firma\nMax;max@firma.de;Firma GmbH\n";
    const result = parseLeadsCsv(new TextEncoder().encode(csv));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.delimiter).toBe(";");
    expect(result.rows).toEqual([
      { first_name: "Max", email: "max@firma.de", company: "Firma GmbH" },
    ]);
  });

  it("falls back to windows-1252 so non-UTF-8 Excel CSVs keep accents", () => {
    // "Nombre;Correo;Empresa\nRenée García;renee@ex.es;Müller\n" encoded in Windows-1252
    // é = 0xE9, í = 0xED, ü = 0xFC
    const header = Array.from(new TextEncoder().encode("Nombre;Correo;Empresa\n"));
    const row = [
      ...Array.from(new TextEncoder().encode("Ren")), 0xe9, ...Array.from(new TextEncoder().encode("e Garc")), 0xed,
      ...Array.from(new TextEncoder().encode("a;renee@ex.es;M")), 0xfc, ...Array.from(new TextEncoder().encode("ller\n")),
    ];
    const bytes = new Uint8Array([...header, ...row]);
    expect(decodeCsvBytes(bytes)).toContain("Renée García");
    expect(decodeCsvBytes(bytes)).toContain("Müller");

    const result = parseLeadsCsv(bytes);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.rows).toEqual([
      { first_name: "Renée García", email: "renee@ex.es", company: "Müller" },
    ]);
  });

  it("returns detected columns when no email column is recognised, and accepts an explicit override", () => {
    const csv = "Person;Contact;Org\nSam;sam@org.io;OrgCo\n";
    const bytes = new TextEncoder().encode(csv);

    const first = parseLeadsCsv(bytes);
    expect(first.ok).toBe(false);
    if (first.ok) return;
    expect(first.needsEmailColumn).toBe(true);
    expect(first.headers).toEqual(["Person", "Contact", "Org"]);

    const second = parseLeadsCsv(bytes, "Contact");
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.rows).toEqual([
      { Person: "Sam", email: "sam@org.io", Org: "OrgCo" },
    ]);
  });

  it("does not count delimiters inside quoted header fields", () => {
    expect(detectCsvDelimiter('"a;b;c",d,e\n1,2,3\n')).toBe(",");
  });
});
