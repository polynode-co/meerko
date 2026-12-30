import { drawnFor } from "@/components/app/drawn-for";
import { SequenceEditor } from "@/components/app/sequence-editor";
import { Page } from "@/components/app/ui";
import { load, loadOrGone } from "@/lib/meerko";

// The form renders its own header, since its save button sits there.

export default drawnFor(async function EditSequencePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [seq, me] = await loadOrGone((c) => Promise.all([c.getSequence(id), c.me()]));
  const table = await load((c) => c.getTable(seq.tableId));
  return (
    <Page>
      <SequenceEditor
        workspaceId={me.workspace.id}
        sequence={{
          id,
          name: seq.name,
          status: seq.status,
          steps: seq.steps.map((s) => ({ subject: s.subject ?? "", body: s.body, delay_days: s.delayDays })),
          version: seq.stepsVersion ?? "",
        }}
        table={{ id: table.id, name: table.name, rowCount: table.rowCount, columns: table.columns.map((c) => ({ key: c.key, name: c.name })) }}
      />
    </Page>
  );
});
