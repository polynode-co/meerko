/** What goes with a table when it's deleted, as the question to ask first: its leads, and its sequences by name. */
export function deleteQuestion(what: string, rowCount: number, sequences: string[]) {
  const leads = `its ${rowCount.toLocaleString("en")} ${rowCount === 1 ? "lead" : "leads"}`;
  if (!sequences.length) return `Delete ${what} and ${leads}?`;
  const names = new Intl.ListFormat("en-GB").format(sequences.map((s) => `“${s}”`));
  return `Delete ${what}, ${leads} and its ${sequences.length === 1 ? `sequence ${names}` : `${sequences.length} sequences (${names})`}?`;
}
