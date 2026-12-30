// How typed or pasted text becomes the entries of a list field (components/ui/tag-field.tsx).

/**
 * LinkedIn's industries with a comma in their name, which stay one entry when typed or pasted. From LinkedIn's
 * reference tables, current and older names: learn.microsoft.com/linkedin/shared/references/reference-tables/industry-codes-v2
 * and …/industry-codes.
 */
export const COMMA_INDUSTRIES = [
  "Bars, Taverns, and Nightclubs",
  "Bed-and-Breakfasts, Hostels, Homestays",
  "Highway, Street, and Bridge Construction",
  "Museums, Historical Sites, and Zoos",
  "Farming, Ranching, Forestry",
  "Claims Adjusting, Actuarial Services",
  "Air, Water, and Waste Program Management",
  "Physical, Occupational and Speech Therapists",
  "Appliances, Electrical, and Electronics Manufacturing",
  "Paint, Coating, and Adhesive Manufacturing",
  "Boilers, Tanks, and Shipping Container Manufacturing",
  "Metal Valve, Ball, and Roller Manufacturing",
  "Glass, Ceramics and Concrete Manufacturing",
  "Agriculture, Construction, Mining Machinery Manufacturing",
  "Oil, Gas, and Mining",
  "Retail Appliances, Electrical, and Electronic Equipment",
  "Technology, Information and Media",
  "Movies, Videos and Sound",
  "Technology, Information and Internet",
  "Transportation, Logistics, Supply Chain and Storage",
  "Electric Power Transmission, Control, and Distribution",
  "Water, Waste, Steam, and Air Conditioning Services",
  "Wholesale Appliances, Electrical, and Electronics",
  "Wholesale Hardware, Plumbing, Heating Equipment",
  "Health, Wellness and Fitness",
  "Leisure, Travel & Tourism",
  "Glass, Ceramics & Concrete",
];

const plain = (s: string) => s.toLowerCase().replace(/,\s*/g, ", ").replace(/\s+/g, " ").trim();

/** How much of `text` is this name, up to the comma or the end that closes it; 0 when it doesn't start with it. */
function lengthOf(name: string, text: string) {
  const words = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/, /g, ",\\s*").replace(/ /g, "\\s+");
  return new RegExp(`^${words}\\s*(?=,|$)`, "i").exec(text)?.[0].length ?? 0;
}

/**
 * The entries that are complete in `text`, and what's left to type. A comma ends an entry, except inside one of the
 * `known` names: "Technology, Inf" waits, because it may become "Technology, Information and Internet". With `all`,
 * nothing waits: the rest is an entry too.
 */
export function takeEntries(text: string, known: readonly string[] = [], all = false): { entries: string[]; rest: string } {
  const entries: string[] = [];
  let rest = text;
  for (;;) {
    rest = rest.replace(/^[\s,]+/, "");
    if (!rest) return { entries, rest };
    const name = known.filter((n) => lengthOf(n, rest)).sort((a, b) => b.length - a.length)[0];
    const length = name ? lengthOf(name, rest) : 0;
    if (name && (all || length < rest.length)) {
      entries.push(name);
      rest = rest.slice(length);
      continue;
    }
    const comma = rest.indexOf(",");
    if (!all && (comma < 0 || known.some((n) => plain(n).startsWith(plain(rest))))) return { entries, rest };
    entries.push((comma < 0 ? rest : rest.slice(0, comma)).trim());
    rest = comma < 0 ? "" : rest.slice(comma);
  }
}

/** Every entry in a pasted list: one per line or comma. */
export const splitEntries = (text: string, known?: readonly string[]) => text.split(/[\r\n]+/).flatMap((line) => takeEntries(line, known, true).entries);

/** The entries a list field sent: one form value each, whatever is in it. */
export const sentEntries = (form: FormData, name: string) =>
  form
    .getAll(name)
    .map((v) => String(v).trim())
    .filter(Boolean);
