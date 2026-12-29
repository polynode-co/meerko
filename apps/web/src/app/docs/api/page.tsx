import { CodeBlock } from "@/components/site/code-block";
import { DocsShell, docsMetadata } from "@/components/site/docs-shell";
import { OpenOnHash } from "@/components/site/open-on-hash";
import { C, Callout, H2, L } from "@/components/site/prose";
import { Count, Entry, EntryList, JumpLinks, Params } from "@/components/site/reference";
import { label } from "@/components/site/type";
import { type ApiOperation, apiGroups, apiObjects, apiOperations } from "@/lib/api-reference";
import { publicApiUrl } from "@/lib/meerko";

export const metadata = docsMetadata("api", "Meerko REST API reference | Meerko docs");

const METHOD_COLOR: Record<string, string> = {
  GET: "text-(--accent-ink)",
  DELETE: "text-kit-danger",
};

function OperationEntry({ op }: { op: ApiOperation }) {
  return (
    <Entry
      id={op.id}
      summary={
        <>
          <span className={`w-14 shrink-0 self-start font-mono text-[12px] leading-6 font-medium ${METHOD_COLOR[op.method] ?? "text-(--ink)"}`}>{op.method}</span>
          <span className="min-w-0 flex-1">
            <span className="block font-mono text-[13px] leading-6 break-words text-(--ink)">{op.path}</span>
            <span className="block text-[15px] leading-6 text-(--text-muted)">{op.summary}</span>
          </span>
        </>
      }
    >
      {op.description && <p>{op.description}</p>}
      {op.repliesScope && (
        <p>
          Also callable with a <C>replies</C> key, the kind an agent woken by an <L href="/docs/wake-your-agent">Autopilot</L> replies routine gets.
        </p>
      )}
      {op.params.length > 0 && <Params title="Parameters" items={op.params} />}
      {op.body.length > 0 && <Params title="Body (JSON)" items={op.body} />}
      <div className="flex flex-col gap-1">
        <p className={`${label} text-(--text-muted)`}>Returns {op.status}</p>
        <p className="font-mono text-[13px] leading-5 break-words text-(--ink)">{op.returns}</p>
      </div>
    </Entry>
  );
}

export default function Page() {
  const base = publicApiUrl();
  return (
    <DocsShell
      slug="api"
      lead={
        <p>
          Everything the dashboard, the CLI and the MCP server do, over HTTP: {apiOperations.length} endpoints. They are all clients of this
          same API, so anything your agent can do, a script can too. This page is generated from the API&apos;s own route definitions.
        </p>
      }
      toc={[["auth", "Authentication"], ...apiGroups.map((g) => [g.id, g.label] as [string, string]), ["objects", "Objects"]]}
    >
      <OpenOnHash />
      <H2 id="auth">Authentication</H2>
      <p>
        Send an <L href="/docs/api-keys">API key</L> as a bearer token. Every request acts on the key&apos;s workspace. Bodies and
        responses are JSON; errors come back as <C>{"{ error: string }"}</C> with a 4xx or 5xx status.
      </p>
      <CodeBlock
        title="bash"
        code={`curl -H "Authorization: Bearer mk_…" ${base}/v1/tables`}
        lines={[{ text: `$ curl -H "Authorization: Bearer mk_…" ${base}/v1/tables` }]}
      />
      <Callout>
        <p>
          The OpenAPI 3.1 document is at <L href="/openapi.json">/openapi.json</L>, for generating a client or importing into Postman.
          Managing API keys, apps, Slack, what starts a routine, and billing needs you signed in to the dashboard, so those endpoints aren&apos;t
          listed here.
        </p>
      </Callout>

      <JumpLinks label="Endpoint groups" items={apiGroups.map((g) => ({ id: g.id, label: g.label, count: g.ops.length }))} />

      {apiGroups.map((g) => (
        <section key={g.id} className="flex flex-col gap-3">
          <H2 id={g.id}>
            {g.label} <Count n={g.ops.length} />
          </H2>
          <p className="text-[15px]">{g.description}.</p>
          <EntryList>
            {g.ops.map((op) => (
              <OperationEntry key={op.id} op={op} />
            ))}
          </EntryList>
        </section>
      ))}

      <H2 id="objects">Objects</H2>
      <p>The shapes the endpoints return. Fields may be added; clients should ignore ones they don&apos;t know.</p>
      <EntryList>
        {apiObjects.map((o) => (
          <Entry key={o.name} id={`object-${o.name}`} summary={<span className="font-mono text-[13px] leading-6 text-(--accent-ink)">{o.name}</span>}>
            {o.fields.length > 0 && <Params title="Fields" items={o.fields} />}
          </Entry>
        ))}
      </EntryList>
    </DocsShell>
  );
}
