import { ShieldCheck } from "lucide-react";
import { DocsShell, docsMetadata } from "@/components/site/docs-shell";
import { OpenOnHash } from "@/components/site/open-on-hash";
import { C, Callout, H2, L } from "@/components/site/prose";
import { Count, Entry, EntryList, JumpLinks, Params, Tag } from "@/components/site/reference";
import { card } from "@/components/site/type";
import { type McpTool, cantUndo, docHref, mcp, needsApproval, toolByName, toolGroups, toolParams } from "@/lib/docs";

export const metadata = docsMetadata("mcp-tools", "Meerko MCP tools reference | Meerko docs");

// Ids are explained by where they come from; everything else is described in the server's own schema.
const idSource: Record<string, string> = {
  table_id: "A table's id, from list_tables.",
  sequence_id: "From list_sequences.",
  mailbox_id: "From list_mailboxes.",
  reply_id: "From list_replies.",
  draft_id: "From list_replies (view drafts).",
  row_id: "A row's id, from query_rows.",
  row_ids: "Row ids, from query_rows.",
};

function ToolEntry({ tool }: { tool: McpTool }) {
  const [first, ...rest] = tool.description.split("\n");
  const { params, nested } = toolParams(tool);
  return (
    <Entry
      id={tool.name}
      summary={
        <>
          <span className="font-mono text-[13px] leading-6 text-(--accent-ink)">{tool.name}</span>
          {/* Its own line, under the name and the tags. */}
          <span className="order-last basis-full text-[15px] leading-6">{first}</span>
          {needsApproval(tool) && (
            <Tag strong>
              <ShieldCheck aria-hidden className="size-3" /> can send email · needs your OK
            </Tag>
          )}
          {cantUndo(tool) && <Tag>can&apos;t undo</Tag>}
          {tool.annotations.readOnlyHint && <Tag>read-only</Tag>}
        </>
      }
    >
      {rest.length > 0 && <p className="whitespace-pre-line">{rest.join("\n")}</p>}
      {[{ of: "", params }, ...nested].map(({ of, params: ps }) => (
        <Params key={of} title={of ? `Each item in ${of}` : "Parameters"} items={ps.map((p) => ({ ...p, description: p.description || idSource[p.name] }))} />
      ))}
    </Entry>
  );
}

export default function Page() {
  return (
    <DocsShell
      slug="mcp-tools"
      lead={
        <p>
          Everything your agent can call once the Meerko MCP server is connected: {mcp.tools.length} tools and {mcp.prompts.length}{" "}
          commands. This page is generated from the server&apos;s own definitions, so it matches what your agent sees.
        </p>
      }
      toc={[...toolGroups.map((g) => [g.id, g.label] as [string, string]), ["commands", "Commands"]]}
    >
      <OpenOnHash />
      <Callout>
        <p>
          {mcp.tools.filter(needsApproval).map((t, i, all) => (
            <span key={t.name}>
              <C>{t.name}</C>
              {i < all.length - 2 ? ", " : i === all.length - 2 ? " and " : ""}
            </span>
          ))}{" "}
          send real email, or can lead to one: a reply draft goes out at once in a workspace set to send automatically, and leads
          enrolled in a running sequence get its emails. The ones that always send tell your agent to call them only after you&apos;ve
          seen the preview or the draft and said yes.
        </p>
        <p>
          Every tool also carries a title and the standard MCP hints: read-only, destructive (it sends, deletes, overwrites or, for{" "}
          <C>enrich_rows</C>, spends credits), and open-world (it reaches outside your account: the lead database, DNS, someone&apos;s inbox,
          your CRM or a webhook you connected). Claude, ChatGPT and other clients use them to ask you before running a destructive tool.
        </p>
      </Callout>

      <JumpLinks
        label="Tool groups"
        items={[...toolGroups.map((g) => ({ id: g.id, label: g.label, count: g.tools.length })), { id: "commands", label: "Commands", count: mcp.prompts.length }]}
      />

      {toolGroups.map((g) => (
        <section key={g.id} className="flex flex-col gap-3">
          <H2 id={g.id}>
            {g.label} <Count n={g.tools.length} />
          </H2>
          <p className="text-[15px]">
            How it works: <L href={docHref(g.page)}>{g.label}</L>.
          </p>
          <EntryList>
            {g.tools.map((name) => (
              <ToolEntry key={name} tool={toolByName(name)} />
            ))}
          </EntryList>
        </section>
      ))}

      <H2 id="commands">Commands</H2>
      <p>
        Ready-made prompts that chain the tools. In Claude Code they show up as slash commands; other clients list them as prompts.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {mcp.prompts.map((p) => (
          <div key={p.name} className={`${card} flex min-w-0 flex-col gap-1.5 px-[17px] py-4`}>
            <p className="font-mono text-[13px] leading-5 break-words text-(--accent-ink)">/mcp__meerko__{p.name}</p>
            <p className="text-[15px] leading-6 font-semibold text-(--ink)">{p.title}</p>
            <p className="text-[15px] leading-6 text-(--text-muted)">{p.description}</p>
            {p.arguments.length > 0 && (
              <p className="mt-auto pt-1 font-mono text-[12px] leading-5 text-(--text-muted)">
                {p.arguments.map((a) => `${a.name}${a.required ? "" : "?"}`).join(" · ")}
              </p>
            )}
          </div>
        ))}
      </div>
    </DocsShell>
  );
}
