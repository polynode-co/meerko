import { ArrowDownWideNarrow } from "lucide-react";
import Link from "next/link";
import { STAGES, type Stage } from "@meerko/sdk";
import { drawnFor } from "@/components/app/drawn-for";
import { LeadsSearch } from "@/components/app/leads-search";
import { LeadsTable, type LeadColumn } from "@/components/app/leads-table";
import { StageTabs } from "@/components/app/stage-tabs";
import { TableHeader } from "@/components/app/table-header";
import { Page } from "@/components/app/ui";
import { ButtonLink, focusRing, linkClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AgentHint, Notice } from "@/components/ui/notice";
import { Pagination } from "@/components/ui/table";
import { loadOrGone } from "@/lib/meerko";

const PAGE = 50;
// Shown inside the Name/Company/Email/Phone cells instead of as their own columns.
const MERGED = new Set(["first_name", "last_name", "title", "company", "domain", "email", "email_certainty", "email_verification", "phone_type", "phone_verification"]);
// Internal identifiers (a LinkedIn "Company URN") mean nothing to a person: left out of the table, shown in the lead panel.
const INTERNAL = /(^|_)(urn|uuid)$/;

const counted = (n: number, thing: string) => `${n.toLocaleString("en")} ${thing}${n === 1 ? "" : "s"}`;

/** In place of the rows, when the search finds nobody. */
function NoneFound({ search, stage, clear, everywhere }: { search: string; stage?: Stage; clear: string; everywhere?: { href: string; n: number } }) {
  return (
    <span className="flex flex-col items-center gap-3">
      <span className="max-w-full break-words">
        No lead{stage ? ` at the ${stage} stage` : ""} matches “{search}”.
      </span>
      <span className="flex flex-wrap items-center justify-center gap-2">
        {everywhere && (
          <ButtonLink href={everywhere.href} size="sm">
            See {everywhere.n.toLocaleString("en")} at other stages
          </ButtonLink>
        )}
        <ButtonLink href={clear} size="sm">
          Clear search
        </ButtonLink>
      </span>
    </span>
  );
}

export default drawnFor(async function TablePage({
  params,
  searchParams,
}: {
  params: Promise<{ tableId: string }>;
  searchParams: Promise<{ q?: string; stage?: string; page?: string; sort?: string; asked?: string; added?: string; short?: string }>;
}) {
  const { tableId } = await params;
  const sp = await searchParams;
  const stage = STAGES.includes(sp.stage as Stage) ? (sp.stage as Stage) : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const search = typeof sp.q === "string" ? sp.q.trim().slice(0, 200) : "";

  const [table, rows, pipeline, crm, sequences, icp] = await loadOrGone((c) =>
    Promise.all([
      c.getTable(tableId),
      c.queryRows(tableId, { stage, search: search || undefined, limit: PAGE, offset: (page - 1) * PAGE }),
      c.pipeline(tableId, { search }),
      c.getCrm(),
      c.listSequences(),
      c.getIcp(),
    ]),
  );

  // "Best fit first" sorts this page by ICP score (scores are computed per page, from the workspace ICP).
  const byFit = sp.sort === "fit";
  if (byFit) rows.sort((a, b) => (b.icp?.score ?? -1) - (a.icp?.score ?? -1));
  const scored = rows.some((r) => r.icp?.score !== null && r.icp?.score !== undefined);
  const keys = new Set(table.columns.map((c) => c.key));
  const own: LeadColumn[] = table.columns
    .filter((c) => !MERGED.has(c.key) && !INTERNAL.test(c.key))
    .map((c) => ({ key: c.key, name: c.name, kind: c.prompt ? "ai" : c.key === "phone" ? "phone" : "plain", prompt: c.prompt }));
  const hasPerson = keys.has("first_name") || keys.has("last_name");
  // A table with no columns of its own has room for the job title in one; otherwise it goes under the name.
  const roomForTitle = hasPerson && keys.has("title") && own.length === 0;
  const columns: LeadColumn[] = [
    ...(hasPerson ? [{ key: "name", name: "Name", kind: "person" as const }] : []),
    ...(roomForTitle ? [{ key: "title", name: "Title", kind: "title" as const }] : []),
    // What was found out about the person sits next to them; plain columns go last.
    ...own.filter((c) => c.kind !== "plain"),
    ...(keys.has("company") ? [{ key: "company", name: "Company", kind: "company" as const }] : []),
    ...(keys.has("email") || keys.has("email_certainty") ? [{ key: "email", name: "Email", kind: "email" as const }] : []),
    ...own.filter((c) => c.kind === "plain"),
  ];
  const aiPending = columns
    .filter((c) => c.kind === "ai")
    .map((c) => ({ name: c.name, n: rows.filter((r) => r.data[c.key] === null || r.data[c.key] === undefined || r.data[c.key] === "").length }))
    .filter((c) => c.n > 0);
  const total = stage ? pipeline.stages[stage] : pipeline.total;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  // Every link on the page keeps the rest of the address: the search, the stage and the sorting.
  const href = (change: { q?: string; stage?: string; sort?: string; page?: string }) => {
    const to = { q: search, stage, sort: byFit ? "fit" : undefined, ...change };
    return `?${new URLSearchParams(Object.entries(to).filter((e): e is [string, string] => !!e[1]))}`;
  };
  const pageHref = (n: number) => href({ page: String(n) });
  const sortHref = href({ sort: byFit ? undefined : "fit", page: String(page) });
  const range = total ? `${(page - 1) * PAGE + 1}–${Math.min(page * PAGE, total)} of ${total.toLocaleString("en")}` : "No rows";
  // A search that added fewer leads than asked for (`findLeads`) says so here, until the person moves on.
  const [asked, added] = [Number(sp.asked), Number(sp.added)];
  const fewer = added > 0 && added < asked;
  const outOfCredits = sp.short === "credits";
  // Beside the tabs, or under the list on a phone.
  const summary = (className: string) => (
    <div className={`items-center gap-4 ${className}`}>
      {scored && (
        <Link
          href={sortHref}
          className={`inline-flex items-center gap-1.5 rounded-sm text-[14px] transition-colors hover:text-kit-text ${byFit ? "font-semibold text-kit-text" : "text-kit-muted"} ${focusRing}`}
        >
          <ArrowDownWideNarrow aria-hidden className="size-3.5" />
          {byFit ? "Best fit first" : "Sort by fit"}
        </Link>
      )}
      <span className="font-label text-[12px] text-kit-muted max-md:order-first">{range}</span>
    </div>
  );

  return (
    <Page>
      <TableHeader
        tableId={tableId}
        name={table.name}
        meta={`${counted(table.rowCount, "row")} · ${counted(table.columns.length, "column")}`}
        rowCount={table.rowCount}
        sequences={sequences.filter((s) => s.tableId === tableId).map((s) => s.name)}
        // A search that finds nobody has no scores to go by.
        scored={rows.length ? scored : !!icp}
        canFindEmails={keys.has("first_name") || keys.has("email")}
        canFindPhones={keys.has("linkedin_url") || keys.has("email")}
        crm={crm && keys.has("email") ? crm.provider : undefined}
        extraColumns={table.columns.filter((c) => !MERGED.has(c.key) && !c.prompt).map((c) => ({ key: c.key, name: c.name }))}
      />
      {fewer && (
        <Notice
          action={
            outOfCredits && (
              <Link href="/app/workspace#billing" className={linkClass}>
                Buy more credits
              </Link>
            )
          }
        >
          {`Added ${added.toLocaleString("en")} of the ${asked.toLocaleString("en")} leads you asked for${outOfCredits ? ", because your credits ran out." : ". The search found no more."}`}
        </Notice>
      )}
      <div className="flex min-w-0 flex-col md:gap-4">
        {table.rowCount > 0 && <LeadsSearch search={search} found={total} stage={stage} keep={{ stage, sort: byFit ? "fit" : undefined }} />}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 max-md:block">
          <StageTabs
            value={stage ?? "all"}
            items={[
              { value: "all", label: "All", count: pipeline.total, href: href({ stage: undefined }) },
              ...STAGES.map((s) => ({ value: s, label: s, count: pipeline.stages[s], href: href({ stage: s }) })),
            ]}
          />
          {summary("hidden md:flex")}
        </div>
        <Card className="max-md:-mx-4 max-md:rounded-none max-md:border-x-0 max-md:border-t-0">
          {/* A new list starts with nothing selected, so nothing out of sight can be deleted. */}
          <LeadsTable key={`${stage}/${page}/${byFit}/${search}`} tableId={tableId} columns={columns} rows={rows} fields={table.columns.map((c) => ({ key: c.key, name: c.name }))} empty={search ? <NoneFound search={search} stage={stage} clear={href({ q: undefined })} everywhere={stage && pipeline.total ? { href: href({ stage: undefined }), n: pipeline.total } : undefined} /> : undefined} />
        </Card>
        {summary("flex justify-between pt-3 md:hidden")}
      </div>

      {aiPending.length > 0 && (
        <AgentHint command={`fill the ${aiPending[0]!.name} column`}>
          {aiPending.map((c) => `${c.n} ${c.name}`).join(", ")} {aiPending.length === 1 && aiPending[0]!.n === 1 ? "cell is" : "cells are"} waiting for your agent on this page.
        </AgentHint>
      )}
      {pages > 1 && <Pagination page={page} pages={pages} prev={page > 1 ? pageHref(page - 1) : undefined} next={page * PAGE < total ? pageHref(page + 1) : undefined} />}
    </Page>
  );
});
