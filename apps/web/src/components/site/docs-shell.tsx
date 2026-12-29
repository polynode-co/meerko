import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { DOCS_GROUPS, docBySlug, docHref, docNeighbours, docPages, mcp, searchEntries } from "@/lib/docs";
import { site } from "@/lib/site";
import { ArticleShell, SideMenu } from "./article-shell";
import { DocsSearch } from "./docs-search";
import { PageTop } from "./page-top";
import { cardLink } from "./type";

/** A /docs/* page: the docs menu and search, the article, its tools and the pager. */
export interface DocsShellProps {
  slug: string;
  /** The page's h1, when it differs from its sidebar title. */
  h1?: string;
  lead: React.ReactNode;
  toc: [id: string, label: string][];
  /** MCP tools this page covers, listed under "On this page". */
  tools?: string[];
  children: React.ReactNode;
}

/** Title, description and canonical URL for a docs page, from the registry. */
export function docsMetadata(slug: string, title?: string): Metadata {
  const page = docBySlug(slug);
  return { title: title ?? `${page.title} | Meerko docs`, description: page.description, alternates: { canonical: docHref(slug) } };
}

export function DocsShell({ slug, h1, lead, toc, tools, children }: DocsShellProps) {
  const page = docBySlug(slug);
  const { prev, next } = docNeighbours(slug);
  const title = h1 ?? page.title;
  const article = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: title,
    description: page.description,
    publisher: { "@type": "Organization", name: "Meerko", url: site.url },
  };
  const groups = DOCS_GROUPS.map((group) => ({
    title: group,
    items: docPages
      .filter((p) => p.group === group)
      .map((p) => ({ label: p.slug === "mcp-tools" ? `${p.title} · ${mcp.tools.length}` : p.title, href: docHref(p.slug), current: p.slug === slug })),
  }));
  const pager = `${cardLink} flex min-w-0 flex-1 flex-col gap-1 px-[17px] py-4`;
  return (
    <ArticleShell
      top={<PageTop crumbs={[["Docs", "/docs"], [page.title, docHref(slug)]]} trail={[["Docs", "/docs"], [page.group]]} title={title} lead={lead} />}
      menuLabel="Docs menu"
      search={<DocsSearch entries={searchEntries()} />}
      menu={<SideMenu label="Docs" groups={groups} />}
      toc={toc}
      aside={
        <>
          {tools && tools.length > 0 && (
            <div className="border-t border-(--line) pt-5">
              <p className="text-[13px] leading-5 font-semibold text-(--ink)">MCP tools</p>
              <ul className="pt-1">
                {tools.map((t) => (
                  <li key={t}>
                    <a href={`/docs/mcp-tools#${t}`} className="block py-[3px] font-mono text-[12.5px] leading-5 text-(--text-muted) hover:text-(--ink) hover:underline">
                      {t}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <a href={`${site.githubUrl}/edit/main/apps/web/src/app/docs/${slug}/page.tsx`} className="inline-flex w-fit items-center gap-2 text-[13px] leading-5 text-(--text-muted) hover:text-(--ink) hover:underline">
            <Pencil aria-hidden className="size-3.5" /> Edit this page
          </a>
        </>
      }
    >
      {children}
      <nav aria-label="Previous and next page" className="mt-8 flex flex-col gap-4 sm:flex-row">
        {prev ? (
          <a href={docHref(prev.slug)} className={pager}>
            <span className="text-[13px] leading-5 text-(--text-muted)">← Previous</span>
            <span className="text-[15px] leading-6 font-semibold text-(--ink)">{prev.title}</span>
          </a>
        ) : (
          <span className="hidden flex-1 sm:block" />
        )}
        {next ? (
          <a href={docHref(next.slug)} className={`${pager} items-end text-right`}>
            <span className="text-[13px] leading-5 text-(--text-muted)">Next →</span>
            <span className="text-[15px] leading-6 font-semibold text-(--ink)">{next.title}</span>
          </a>
        ) : (
          <span className="hidden flex-1 sm:block" />
        )}
      </nav>
      <JsonLd data={article} />
    </ArticleShell>
  );
}
