import { FileText, KeyRound, Mail } from "lucide-react";
import type { Metadata } from "next";
import { DocsSearch } from "@/components/site/docs-search";
import { Card, CardGrid, NumberTile, Section, SectionHead } from "@/components/site/marketing";
import { SitePage } from "@/components/site/page";
import { MarketingTop } from "@/components/site/page-top";
import { cardLink, display, h3, label } from "@/components/site/type";
import { apiOperations } from "@/lib/api-reference";
import { cli, docBySlug, mcp, searchEntries, toolGroups } from "@/lib/docs";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Meerko docs: MCP server, CLI and self-hosting",
  description: "Set up the Meerko MCP server in Claude Code, Codex or Cursor, self-host Meerko, and look up every MCP tool and CLI command.",
  alternates: { canonical: "/docs" },
};

const paths = [
  { title: "Meerko Cloud", body: "Sign in, connect your mailbox and add Meerko to your agent with one command. New workspaces start with 200 free credits.", cta: "Quick start", href: "/docs/quick-start", main: true },
  { title: "Self-host", body: "Run the API, the worker, the web app and Postgres yourself, with your own provider keys. AGPL-3.0.", cta: "Self-hosting guide", href: "/docs/self-hosting" },
  { title: "Connect your agent", body: "Add the hosted MCP server to Claude Code, Codex, Cursor or any MCP client, and sign in with your browser.", cta: "Connect Claude Code", href: "/docs/claude-code" },
];

const concepts = [
  { title: "Tables", body: "Leads live in rows. AI columns are answered by your agent, row by row.", href: "/docs/tables" },
  { title: "Find leads", body: "Search people and companies straight into a table.", href: "/docs/finding-leads" },
  { title: "Emails", body: "Find work emails and verify them before you send.", href: "/docs/emails" },
  { title: "Sequences", body: "Send from your own Gmail or Outlook, in the same thread, inside a send window.", href: "/docs/sequences" },
  { title: "Replies", body: "Sort replies by intent and approve the answers your agent drafts.", href: "/docs/replies" },
  { title: "Pipeline", body: "Leads move to contacted and replied on their own; you mark meetings and wins.", href: "/docs/pipeline" },
];

const terminal = [`pnpm meerko tables create "Fintech CTOs Spain"`, "pnpm meerko tables import <tableId> leads.csv", "pnpm meerko sequences preview <sequenceId>", "pnpm meerko replies ls", "pnpm meerko --json credits"];

const more = [
  { icon: KeyRound, title: "API keys", body: "For scripts and self-hosted servers without Google or email sign-in. Agents sign in with the browser.", href: "/docs/api-keys" },
  { icon: FileText, title: "Edit these docs", body: "Every page is in the repo. Spot something wrong? Open a pull request.", href: `${site.githubUrl}/tree/main/apps/web/src/app/docs` },
  { icon: Mail, title: "Ask on GitHub", body: "Questions and bugs go to GitHub issues, where the answers stay findable.", href: `${site.githubUrl}/issues` },
];

/** A reference card: the whole card links to that reference. */
function Reference({ href, title, count, body, children }: { href: string; title: string; count: string; body: string; children: React.ReactNode }) {
  return (
    <li className="min-w-0">
      <a href={href} className={`${cardLink} flex h-full flex-col p-[23px]`}>
        <h3 className={h3}>{title}</h3>
        <span className={`${label} text-(--accent-ink)`}>{count}</span>
        <span className="pt-3.5 pb-3.5 text-[15px] leading-6 text-(--text-muted)">{body}</span>
        {children}
      </a>
    </li>
  );
}

function Lines({ lines }: { lines: string[] }) {
  return (
    <span className="flex flex-col gap-1.5 rounded-[10px] border border-(--line) bg-(--surface) p-[13px] font-mono text-[13px] leading-5 [overflow-wrap:anywhere] text-(--ink)">
      {lines.map((l) => (
        <span key={l}>{l}</span>
      ))}
    </span>
  );
}

export default function DocsHub() {
  const api = docBySlug("api");
  return (
    <SitePage>
      <MarketingTop
        crumbs={[["Home", "/"], ["Docs", "/docs"]]}
        label="Docs"
        title="Run Meerko from your agent"
        lead="Set it up, learn how tables, sequences and replies fit together, and look up every MCP tool and CLI command."
      >
        <div className="max-w-[720px]">
          <DocsSearch entries={searchEntries()} size="lg" />
        </div>
      </MarketingTop>

      <Section rule={false} className="gap-4">
        <h2 className={`${display} text-[26px] leading-8 tracking-[-1px] text-(--ink)`}>Start here</h2>
        <CardGrid>
          {paths.map(({ title, body, cta, href, main }) => (
            <Card key={title} title={title} href={href} cta={cta} strong={main}>
              {body}
            </Card>
          ))}
        </CardGrid>
      </Section>

      <Section>
        <SectionHead label="Concepts" title="How Meerko works">
          One loop, from an empty table to a booked meeting. Each step has its own page.
        </SectionHead>
        <CardGrid>
          {concepts.map(({ title, body, href }, i) => (
            <Card key={title} lead={<NumberTile n={i + 1} />} title={title} href={href} cta="Read">
              {body}
            </Card>
          ))}
        </CardGrid>
      </Section>

      <Section>
        <SectionHead label="Reference" title="Every tool and command">
          Generated from the code, so it matches what Meerko actually does.
        </SectionHead>
        <CardGrid>
          <Reference
            href="/docs/mcp-tools"
            title="MCP tools"
            count={`${mcp.tools.length} tools · ${mcp.prompts.length} commands`}
            body="What your agent can call: tables and rows, lead search and enrichment, mailboxes, sequences, replies and drafts, pipeline and credits."
          >
            {toolGroups.slice(0, 5).map((g) => (
              <span key={g.id} className="flex flex-col border-t border-(--line) py-2.5">
                <span className="text-[14px] leading-5 font-semibold text-(--ink)">{g.label}</span>
                <span className="font-mono text-[12px] leading-[19px] break-words text-(--text-muted)">{g.tools.slice(0, 4).join(" · ")}</span>
              </span>
            ))}
          </Reference>
          <Reference href="/docs/cli" title="CLI" count={`${cli.commands.length} commands · --json`} body="The same features from your terminal or scripts. Add --json to any command for machine-readable output.">
            <Lines lines={terminal.map((l) => `$ ${l}`)} />
          </Reference>
          <Reference href="/docs/api" title={api.title} count={`${apiOperations.length} endpoints`} body={api.description}>
            <Lines lines={apiOperations.slice(0, 5).map((o) => `${o.method} ${o.path}`)} />
          </Reference>
        </CardGrid>
        <ul className="grid gap-x-5 pt-6 md:grid-cols-3 lg:pt-14">
          {more.map(({ icon: Icon, title, body, href }) => (
            <li key={title} className="border-t border-(--line)">
              <a href={href} className="group flex gap-3.5 py-[18px]">
                <Icon aria-hidden className="mt-[3px] size-[18px] shrink-0 text-(--accent-ink)" strokeWidth={1.75} />
                <span className="flex flex-col gap-0.5">
                  <span className="text-[15px] leading-6 font-semibold text-(--ink) underline-offset-4 group-hover:underline">{title}</span>
                  <span className="text-[15px] leading-6 text-(--text-muted)">{body}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </Section>
    </SitePage>
  );
}
