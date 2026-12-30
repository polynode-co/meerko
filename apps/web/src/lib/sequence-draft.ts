// What someone has written in a sequence and not saved yet, kept in this browser only, per workspace. Storage can be off
// or full: the form still works, its text just isn't kept.

/** One email as the form has it. */
export interface DraftStep {
  subject: string;
  body: string;
  delay_days: number;
}
/** A new sequence. */
export interface NewDraft {
  name: string;
  tableId: string;
  mailboxIds: string[];
  steps: DraftStep[];
  startHour: number;
  endHour: number;
}
/** Changes to a saved one. `version` names the steps they were made on, so a change someone else saved since shows. */
export interface EditDraft {
  steps: DraftStep[];
  version: string;
}

const PREFIX = "meerko.sequence.";
export const newDraftKey = (workspace: string) => `${PREFIX}${workspace}.new`;
export const editDraftKey = (workspace: string, sequence: string) => `${PREFIX}${workspace}.${sequence}`;

const isSteps = (v: unknown): v is DraftStep[] =>
  Array.isArray(v) && v.length > 0 && v.every((s) => typeof s?.subject === "string" && typeof s.body === "string" && typeof s.delay_days === "number");

function read(key: string): Record<string, unknown> | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null") as Record<string, unknown> | null;
    return saved && isSteps(saved.steps) ? saved : null;
  } catch {
    return null;
  }
}

export function readNewDraft(workspace: string): NewDraft | null {
  const d = read(newDraftKey(workspace)) as NewDraft | null;
  const ok = d && typeof d.name === "string" && typeof d.tableId === "string" && Array.isArray(d.mailboxIds) && typeof d.startHour === "number" && typeof d.endHour === "number";
  return ok ? d : null;
}
export function readEditDraft(workspace: string, sequence: string): EditDraft | null {
  const d = read(editDraftKey(workspace, sequence)) as EditDraft | null;
  return d && typeof d.version === "string" ? d : null;
}

/** Null forgets it. */
export function keepDraft(key: string, draft: NewDraft | EditDraft | null) {
  try {
    if (draft) localStorage.setItem(key, JSON.stringify(draft));
    else localStorage.removeItem(key);
  } catch {}
}

/** On signing out: whoever uses this browser next finds nothing of it. */
export function forgetSequenceDrafts() {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
  } catch {}
}
