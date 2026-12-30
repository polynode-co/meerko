import { parse as parseCsv } from "csv-parse/sync";

export type CsvDelimiter = "," | ";" | "\t";

export type ParsedLeadsCsv =
  | {
      ok: true;
      rows: Record<string, string>[];
      headers: string[];
      delimiter: CsvDelimiter;
    }
  | {
      ok: false;
      needsEmailColumn: true;
      headers: string[];
      delimiter: CsvDelimiter;
    };

/**
 * Decodes raw CSV bytes as UTF-8 (respecting UTF-8 / UTF-16 BOMs), falling back
 * to Windows-1252 when strict UTF-8 decoding fails so accented characters from
 * Excel exports survive intact.
 */
export function decodeCsvBytes(bytes: Uint8Array): string {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder("utf-8").decode(bytes.subarray(3));
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

function stripSepDirective(text: string): { text: string; forced?: CsvDelimiter } {
  const m = text.match(/^sep=([,;\t])\r?\n/i);
  if (!m) return { text };
  return { text: text.slice(m[0].length), forced: m[1] as CsvDelimiter };
}

function countUnquoted(line: string, ch: string): number {
  let inQuotes = false;
  let count = 0;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQuotes && line[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && c === ch) {
      count++;
    }
  }
  return count;
}

/** Detects whether a CSV uses comma, semicolon, or tab separators from its header line. */
export function detectCsvDelimiter(rawText: string): CsvDelimiter {
  const { text, forced } = stripSepDirective(rawText);
  if (forced) return forced;
  const firstLine = text.split(/\r?\n/).find((l) => l.trim().length > 0) ?? "";
  const candidates: CsvDelimiter[] = [",", ";", "\t"];
  let best: CsvDelimiter = ",";
  let bestCount = countUnquoted(firstLine, ",");
  for (const delim of candidates.slice(1)) {
    const n = countUnquoted(firstLine, delim);
    if (n > bestCount) {
      best = delim;
      bestCount = n;
    }
  }
  return best;
}

function normalizeHeaderKey(header: string): string {
  return header
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const HEADER_ALIASES: Record<string, string> = {
  email: "email",
  "e mail": "email",
  "e mail address": "email",
  "email address": "email",
  "work email": "email",
  "work e mail": "email",
  "business email": "email",
  mail: "email",
  correo: "email",
  "correo electronico": "email",
  "direccion de correo": "email",
  "e mail adresse": "email",
  emailadresse: "email",
  "adresse email": "email",
  "adresse e mail": "email",
  "adresse mail": "email",
  courriel: "email",

  "first name": "first_name",
  firstname: "first_name",
  "given name": "first_name",
  nombre: "first_name",
  vorname: "first_name",
  prenom: "first_name",

  "last name": "last_name",
  lastname: "last_name",
  surname: "last_name",
  "family name": "last_name",
  apellido: "last_name",
  apellidos: "last_name",
  nachname: "last_name",
  "nom de famille": "last_name",

  company: "company",
  "company name": "company",
  organization: "company",
  organisation: "company",
  empresa: "company",
  firma: "company",
  unternehmen: "company",
  societe: "company",
  entreprise: "company",

  title: "title",
  "job title": "title",
  role: "title",
  cargo: "title",
  puesto: "title",
  position: "title",
  poste: "title",
};

const NAME_FALLBACK_ALIASES = new Set(["name", "full name", "contact name", "nom"]);

function buildHeaderMap(headers: string[], emailColumnOverride?: string): string[] {
  const used = new Set<string>();
  const override = emailColumnOverride?.trim();
  const mapped = headers.map((raw) => {
    const trimmed = raw.trim();
    if (override && trimmed === override) {
      used.add("email");
      return "email";
    }
    const norm = normalizeHeaderKey(trimmed);
    const alias = HEADER_ALIASES[norm];
    if (alias && !used.has(alias)) {
      used.add(alias);
      return alias;
    }
    return trimmed;
  });

  // Map generic "Name" / "Full Name" to first_name only when no first_name column exists.
  if (!used.has("first_name")) {
    for (let i = 0; i < mapped.length; i++) {
      const trimmed = headers[i]!.trim();
      if (mapped[i] === trimmed && NAME_FALLBACK_ALIASES.has(normalizeHeaderKey(trimmed))) {
        mapped[i] = "first_name";
        used.add("first_name");
        break;
      }
    }
  }
  return mapped;
}

/**
 * Parses raw CSV bytes into lead row objects with automatic encoding fallback,
 * delimiter detection (comma, semicolon, tab, Excel sep= directive), and
 * recognition of common localized column names.
 */
export function parseLeadsCsv(bytes: Uint8Array, emailColumnOverride?: string): ParsedLeadsCsv {
  const decoded = decodeCsvBytes(bytes);
  const { text, forced } = stripSepDirective(decoded);
  const delimiter = forced ?? detectCsvDelimiter(text);

  let rawHeaders: string[] = [];
  const rows = parseCsv(text, {
    delimiter,
    columns: (headerRow: string[]) => {
      rawHeaders = headerRow.map((h) => h.trim());
      return buildHeaderMap(rawHeaders, emailColumnOverride);
    },
    skip_empty_lines: true,
    trim: true,
    bom: true,
    relax_column_count: true,
  }) as Record<string, string>[];

  const mappedHeaders = buildHeaderMap(rawHeaders, emailColumnOverride);
  if (rawHeaders.length > 0 && !mappedHeaders.includes("email")) {
    return { ok: false, needsEmailColumn: true, headers: rawHeaders, delimiter };
  }
  return { ok: true, rows, headers: rawHeaders, delimiter };
}
