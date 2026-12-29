import { DocsShell, docsMetadata } from "@/components/site/docs-shell";
import { AskAgent, C, H2, Tool } from "@/components/site/prose";
import { bullets, card, label } from "@/components/site/type";

export const metadata = docsMetadata("pipeline");

const stages: [stage: string, how: string, auto: boolean][] = [
  ["new", "Every lead starts here.", true],
  ["contacted", "When the first sequence email to them is sent.", true],
  ["replied", "When they reply.", true],
  ["meeting", "You or your agent, when a call is booked.", false],
  ["won", "You or your agent.", false],
  ["lost", "You or your agent.", false],
];

export default function Page() {
  return (
    <DocsShell
      slug="pipeline"
      lead={<p>Every lead has a stage. Meerko moves leads forward as emails go out and replies come in; you mark meetings, wins and losses.</p>}
      toc={[
        ["stages", "Stages"],
        ["rules", "How stages move"],
        ["summary", "Seeing the pipeline"],
      ]}
      tools={["list_tables", "update_rows", "query_rows"]}
    >
      <H2 id="stages">Stages</H2>
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stages.map(([stage, how, auto], i) => (
          <li key={stage} className={`${card} flex flex-col gap-1 px-[15px] py-3.5`}>
            <span className={`${label} text-(--accent-ink)`}>{String(i + 1).padStart(2, "0")}</span>
            <span className="font-mono text-[15px] leading-6 font-medium text-(--ink)">{stage}</span>
            <span className="text-[14px] leading-[21px] text-(--text-muted)">{how}</span>
            <span className={`${label} mt-auto pt-1.5 ${auto ? "text-(--text-muted)" : "text-(--accent-ink)"}`}>{auto ? "Automatic" : "You set it"}</span>
          </li>
        ))}
      </ol>

      <H2 id="rules">How stages move</H2>
      <ul className={bullets}>
        <li>Automatic moves only go forward: a late reply never pulls a won lead back to replied, and a lost lead stays lost.</li>
        <li>
          <Tool name="update_rows" /> with a <C>stage</C> and <C>row_ids</C> sets any stage, for up to 1,000 leads per call. In the dashboard, change it from the leads table; from
          the terminal, <C>pnpm meerko tables stage &lt;tableId&gt; &lt;stage&gt; &lt;rowIds...&gt;</C>.
        </li>
        <li>
          <Tool name="query_rows" /> with a <C>stage</C> lists the leads at that stage.
        </li>
      </ul>

      <H2 id="summary">Seeing the pipeline</H2>
      <p>
        <Tool name="list_tables" /> counts leads per stage, for one table or the whole workspace. The <C>/mcp__meerko__pipeline</C> command
        adds how each sequence is doing and what&apos;s waiting on you.
      </p>
      <AskAgent>/mcp__meerko__pipeline</AskAgent>
    </DocsShell>
  );
}
