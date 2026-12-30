import type { Draft, MeerkoClient, RepliesPage } from "@meerko/sdk";

export const views = {
  needs: { label: "Needs you", opts: { needsYou: true } },
  interested: { label: "Interested", opts: { intent: "interested" } },
  all: { label: "All", opts: { unclassified: false } },
  automatic: { label: "Automatic", opts: { automatic: true } },
} as const;
export type View = keyof typeof views;

export const viewOf = (v: string | null | undefined): View => (v && Object.hasOwn(views, v) ? (v as View) : "needs");

/** The newest replies of a view, the drafts waiting, and how many conversations need the person (the same in every view). */
export async function readInbox(c: MeerkoClient, view: View) {
  const [page, drafts, waiting] = await Promise.all([
    c.repliesPage({ ...views[view].opts, limit: 100 }),
    c.listDrafts(),
    view === "needs" ? null : c.repliesPage({ ...views.needs.opts, limit: 1 }),
  ]);
  return { page, drafts, needYou: (waiting ?? page).conversations };
}

/** Changes whenever something the Inbox shows does, so an open page knows when to refresh. */
export function inboxStamp({ page, drafts, needYou }: { page: RepliesPage; drafts: Draft[]; needYou: number }) {
  return JSON.stringify([needYou, page.replies.map((r) => [r.id, r.intent, r.handledAt, r.thread.length]), drafts.map((d) => [d.id, d.updatedAt])]);
}
