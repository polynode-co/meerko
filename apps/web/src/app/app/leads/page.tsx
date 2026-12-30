import { Search, Table2 } from "lucide-react";
import Link from "next/link";
import { drawnFor } from "@/components/app/drawn-for";
import { AddLead } from "@/components/app/add-lead";
import { ImportCsv } from "@/components/app/import-csv";
import { NewTable, TableRowActions } from "@/components/app/table-actions";
import { formatWhen, Page } from "@/components/app/ui";
import { ButtonLink } from "@/components/ui/button";
import { Card, IconTile } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeading } from "@/components/ui/heading";
import { rowClass, thText } from "@/components/ui/table";
import { load } from "@/lib/meerko";

// On a phone only the name, the lead count and the actions fit; Columns and Created join from `md`.
const cols =
  "grid items-center gap-x-3 px-4 grid-cols-[minmax(0,1fr)_auto_auto] md:grid-cols-[minmax(0,1fr)_80px_80px_96px_96px] xl:grid-cols-[minmax(0,1fr)_110px_110px_110px_240px]";
const wide = "hidden md:block";
/** Fills a phone's width; side by side from `sm`. */
const grow = "max-sm:grow";

export default drawnFor(async function LeadsPage() {
  const [tables, sequences] = await load((c) => Promise.all([c.listTables(), c.listSequences()]));
  const leads = tables.reduce((n, t) => n + t.rowCount, 0);
  return (
    <Page>
      <PageHeading
        title="Leads"
        meta={`${tables.length} ${tables.length === 1 ? "table" : "tables"} · ${leads.toLocaleString("en")} ${leads === 1 ? "lead" : "leads"}`}
        actions={
          tables.length > 0 && (
            <div className="flex max-w-full gap-2 max-sm:w-[40rem]">
              <NewTable className={grow} />
              <ImportCsv className={grow} />
            </div>
          )
        }
      />
      {tables.length === 0 ? (
        <Card>
          <EmptyState
            title="No tables yet"
            actions={
              <div className="flex max-w-full items-center gap-2 max-sm:w-[40rem] max-sm:flex-col max-sm:items-stretch sm:flex-wrap sm:justify-center">
                <ButtonLink href="/app/leads/find" variant="primary" marked icon={<Search aria-hidden />} className={grow}>
                  Find leads
                </ButtonLink>
                <ImportCsv />
                <AddLead />
                <NewTable />
              </div>
            }
          >
            Find leads, import a CSV, add them one by one, or ask your agent (“find 50 fintech CTOs in Spain”).
          </EmptyState>
        </Card>
      ) : (
        // On a phone the list runs edge to edge.
        <Card className="max-md:-mx-4 max-md:rounded-none max-md:border-x-0">
          <div className={`${cols} hidden h-10 border-b border-kit-line bg-kit-head md:grid`}>
            <span className={thText}>Table</span>
            <span className={thText}>Columns</span>
            <span className={thText}>Leads</span>
            <span className={thText}>Created</span>
            <span className="sr-only">Actions</span>
          </div>
          {tables.map((t) => (
            // The name's link covers the whole row (its ::after), and the actions sit above it.
            <div key={t.id} className={`group/row ${cols} relative min-h-16 py-2 md:min-h-14 md:py-1.5 ${rowClass({ clickable: true })}`}>
              <span className="flex min-w-0 items-center gap-3">
                <IconTile icon={Table2} size={32} />
                <Link
                  href={`/app/leads/${t.id}`}
                  className="min-w-0 text-[15px] leading-[1.4] font-medium break-words text-kit-text after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-kit-ink"
                >
                  {t.name}
                </Link>
              </span>
              <span className={`font-label text-[13px] text-kit-muted ${wide}`}>{t.columns.length}</span>
              <span className="font-label text-[13px] font-medium text-kit-text">
                {t.rowCount.toLocaleString("en")}
                <span className="sr-only md:hidden"> leads</span>
              </span>
              <span className={`font-label text-[13px] text-kit-muted xl:group-has-[[data-editing]]/row:hidden ${wide}`}>{formatWhen(t.createdAt)}</span>
              {/* Renaming or confirming a delete takes Created's place, or a line of its own where that's too narrow. */}
              <span className="relative z-10 max-xl:has-[[data-editing]]:col-span-full max-xl:has-[[data-editing]]:pt-2 xl:has-[[data-editing]]:col-span-2">
                <TableRowActions tableId={t.id} name={t.name} rowCount={t.rowCount} sequences={sequences.filter((s) => s.tableId === t.id).map((s) => s.name)} />
              </span>
            </div>
          ))}
        </Card>
      )}
    </Page>
  );
});
