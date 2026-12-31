import { Plug } from "lucide-react";
import Link from "next/link";
import { drawnFor } from "@/components/app/drawn-for";
import { AddLead } from "@/components/app/add-lead";
import { ImportCsv } from "@/components/app/import-csv";
import { SequenceForm } from "@/components/app/sequence-form";
import { Page } from "@/components/app/ui";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeading } from "@/components/ui/heading";
import { load } from "@/lib/meerko";

// The form renders its own header, since its save button sits there.

export default drawnFor(async function NewSequencePage({ searchParams }: { searchParams: Promise<{ table?: string }> }) {
  const { table } = await searchParams;
  const [tables, mailboxes, me] = await load((c) => Promise.all([c.listTables(), c.listMailboxes(), c.me()]));
  return (
    <Page>
      {(mailboxes.length === 0 || tables.length === 0) && (
        <PageHeading
          eyebrow={
            <>
              <Link href="/app/sequences">Sequences</Link> /
            </>
          }
          title="New sequence"
          meta="Saved as a draft · nothing sends until you start it"
        />
      )}
      {mailboxes.length === 0 ? (
        <Card className="grid grid-cols-[minmax(0,1fr)] place-items-center *:max-w-full sm:min-h-[600px]">
          <EmptyState
            title="Connect a mailbox first"
            actions={
              <ButtonLink data-asks-mailbox href="/app/settings#mailboxes" variant="primary" icon={<Plug aria-hidden />} marked>
                Go to Settings
              </ButtonLink>
            }
          >
            Sequences send from your own inbox: Gmail, Outlook or any other mailbox.
          </EmptyState>
        </Card>
      ) : tables.length === 0 ? (
        <Card className="grid grid-cols-[minmax(0,1fr)] place-items-center *:max-w-full sm:min-h-[600px]">
          <EmptyState
            figure="/kit/layers.webp"
            title="Add the people to email first"
            actions={
              <>
                <ImportCsv variant="primary" />
                <AddLead />
              </>
            }
          >
            Import a CSV, add someone by hand (yourself, for a test), or ask your AI to find some.
          </EmptyState>
        </Card>
      ) : (
        <SequenceForm
          workspaceId={me.workspace.id}
          tables={tables.map((t) => ({ id: t.id, name: t.name, rowCount: t.rowCount, columns: t.columns.map((c) => ({ key: c.key, name: c.name })) }))}
          mailboxes={mailboxes.map((m) => ({ id: m.id, email: m.email, status: m.status }))}
          defaultTableId={tables.some((t) => t.id === table) ? table : undefined}
        />
      )}
    </Page>
  );
});
