// Reading a CSV the way people have them: any of the usual separators, encodings and column names. The dashboard and
// the CLI import through this, so the same file gives the same table in both. No Node imports, so it's browser-safe.

/** The file's text. UTF-8 or UTF-16 when it says so or reads as it; otherwise what Excel saves on Windows. */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

const DELIMITERS = [",", ";", "\t"] as const;

/** The separator the header row uses most, outside quotes. A comma when there is none (a single column). */
export function detectDelimiter(text: string): (typeof DELIMITERS)[number] {
  const seen = { ",": 0, ";": 0, "\t": 0 };
  let quoted = false;
  let started = false;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === "\n" || ch === "\r")) {
      if (started) break;
      continue;
    } else if (!quoted && ch in seen) seen[ch as keyof typeof seen]++;
    started = true;
  }
  return DELIMITERS.reduce((best, d) => (seen[d] > seen[best] ? d : best));
}

/** "Correo electrónico" and "E-Mail-Adresse" → "correo electronico", "e mail adresse". */
const plain = (header: string) =>
  header
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Common header names in English, Spanish, French and German, written as `plain` leaves them. */
const NAMES = {
  email: [
    "email", "e mail", "mail", "email address", "e mail address", "mail address", "work email", "business email", "professional email", "company email", "primary email", "contact email", "email 1", "e mail 1 value",
    "correo", "correo electronico", "direccion de correo", "direccion de correo electronico", "direccion de email", "email de trabajo", "correo de trabajo",
    "courriel", "adresse mail", "adresse email", "adresse e mail", "adresse courriel", "adresse electronique", "mail professionnel", "email professionnel", "e mail professionnel",
    "e mail adresse", "email adresse", "mailadresse", "emailadresse", "geschaftliche e mail",
  ],
  first_name: ["first name", "firstname", "given name", "forename", "nombre de pila", "primer nombre", "prenom", "vorname"],
  last_name: ["last name", "lastname", "surname", "family name", "apellido", "apellidos", "primer apellido", "nom de famille", "nachname", "familienname"],
  company: [
    "company", "company name", "organization", "organisation", "organization name", "account name", "current company",
    "empresa", "nombre de la empresa", "nombre de empresa", "compania", "organizacion",
    "entreprise", "nom de l entreprise", "societe", "nom de la societe",
    "firma", "firmenname", "unternehmen", "unternehmensname",
  ],
  title: ["title", "job title", "position", "job position", "role", "cargo", "puesto", "puesto de trabajo", "poste", "fonction", "intitule du poste", "jobtitel", "berufsbezeichnung", "funktion"],
  phone: ["phone", "phone number", "telephone", "mobile", "mobile phone", "telefono", "movil", "numero de telefono", "numero de telephone", "portable", "telefon", "telefonnummer", "mobiltelefon", "handy"],
} satisfies Record<string, string[]>;
/** A whole name, or the last name when the first has a column of its own ("Nom" beside "Prénom"). */
const WHOLE_NAMES = ["name", "full name", "fullname", "contact name", "nombre", "nombre completo", "nombre y apellidos", "nom", "nom complet", "vollstandiger name"];

export interface ColumnMapping {
  /** The name each column is saved under, in file order: a known one, or the file's own header. */
  columns: string[];
  /** Whether `first_name` holds whole names, for `splitNames`. */
  fullName: boolean;
}

/**
 * Names a file's columns the way Meerko knows them. `existing` are the column keys of the table it goes into: a header
 * that already is one of them stays. `email` is the header the person picked as the email.
 */
export function mapColumns(headers: string[], existing: string[] = [], email?: string): ColumnMapping {
  const key = (h: string) => plain(h).replaceAll(" ", "_");
  // The same key core's toColumnKey gives, accents and all, to find a header among the table's columns.
  const stored = (h: string) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const columns = [...headers];
  const taken = new Set<string>();
  const free = (i: number) => columns[i] === headers[i] && !taken.has(stored(headers[i]!));
  const claim = (field: string, i: number) => {
    if (i < 0) return;
    columns[i] = field;
    taken.add(field);
  };
  if (email !== undefined) claim("email", headers.indexOf(email));
  // A header that is the field's own name wins over one that only means the same.
  for (const field of Object.keys(NAMES)) if (!taken.has(field)) claim(field, headers.findIndex((h) => key(h) === field));
  const kept = new Set(existing);
  for (const [field, names] of Object.entries(NAMES)) {
    if (!taken.has(field)) claim(field, headers.findIndex((h, i) => free(i) && !kept.has(stored(h)) && names.includes(plain(h))));
  }

  const whole = headers.findIndex((h, i) => free(i) && !kept.has(stored(h)) && WHOLE_NAMES.includes(plain(h)));
  if (whole < 0) return { columns, fullName: false };
  if (taken.has("first_name")) {
    if (!taken.has("last_name")) claim("last_name", whole);
    return { columns, fullName: false };
  }
  // A "Name" with nothing about a person beside it is more likely a list of companies.
  if (!["last_name", "email", "company", "title"].some((f) => taken.has(f))) return { columns, fullName: false };
  const fullName = !taken.has("last_name");
  claim("first_name", whole);
  return { columns, fullName };
}

/** Splits whole names into first and last: "Ada Lovelace", or "Lovelace, Ada". */
export function splitNames<T extends Record<string, unknown>>(rows: T[], fullName: boolean): T[] {
  if (!fullName) return rows;
  return rows.map((row) => {
    const name = String(row.first_name ?? "").trim();
    const comma = name.match(/^([^,]+),\s*(.+)$/);
    const [first, last] = comma ? [comma[2]!, comma[1]!.trim()] : [name.split(/\s+/)[0]!, name.split(/\s+/).slice(1).join(" ")];
    return { ...row, first_name: first, last_name: last };
  });
}
