import { ArrowRight, ArrowUpRight, Scale, type LucideIcon } from "lucide-react";
import Image from "next/image";
import { Children, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { JsonLd, faqJsonLd } from "@/components/json-ld";
import { assistantPages } from "@/lib/assistant-pages";
import { mcpUrl } from "@/lib/meerko";
import { isListedServer } from "@/lib/official-listings";
import { guideBySlug, guides, relatedGuides, TOPICS } from "@/lib/content";
import { site } from "@/lib/site";
import { CHECKED_ON } from "@/lib/sources";
import { LogoMark } from "../ui/brand";
import { ButtonLink } from "../ui/button";
import { ArticleShell, SideMenu } from "./article-shell";
import { ListingButton } from "./button";
import { ClosingPanel, SourceList, type Source } from "./marketing";
import { PageTop } from "./page-top";
import { Callout as Note, H2, L, ListingL } from "./prose";
import { card, cardLink, display, h3, label } from "./type";

// What the guide articles are written with: their shell and the pieces only they use, plus the shared ones.

export { Sample } from "./code-block";
export { citer, type Source } from "./marketing";
export { H2, H3, Timeline } from "./prose";
export { DataTable } from "./table";
export { bullets, card, code, link, numbers, strong } from "./type";

/** A note for rules and legal requirements. */
export function Callout({ icon = Scale, children }: { icon?: LucideIcon; children: ReactNode }) {
  return <Note icon={icon}>{children}</Note>;
}

/** A link to Meerko's listing in an AI client's directory, counted as a click from a guide. */
export function ListingA(props: Omit<ComponentProps<typeof ListingL>, "location">) {
  return <ListingL {...props} location="guide" />;
}

/**
 * The "add Meerko to your assistant" step the guides share: Claude, ChatGPT and Perplexity list Meerko, so they get
 * the listing; any other assistant takes the server URL the guide shows under the step.
 */
export function AddMeerko() {
  return (
    <>
      Add Meerko to your assistant {isListedServer(mcpUrl()) ? "from its official listing" : "as a custom connector"}: <ListingA client="claude">Claude</ListingA>,{" "}
      <ListingA client="chatgpt">ChatGPT</ListingA> or <ListingA client="perplexity">Perplexity</ListingA>. Any other assistant takes the
      URL below: <L href="/docs/claude-code">Claude Code</L> or <L href="/docs/mcp-clients">other clients</L>.
    </>
  );
}

const tryIt = {
  title: "Try it in Claude or ChatGPT",
  body: "Add the Meerko MCP server and ask for a lead list, a sequence or a reply triage in plain language.",
};

const ctas = {
  start: {
    title: "Run this from your AI assistant",
    body: "Meerko finds the leads, sends the sequence from your own Gmail or Outlook and stops it when someone replies. Self-host it for free or start on Meerko Cloud with 200 free credits.",
    primary: ["Get started free", site.pricingUrl],
    secondary: ["Connect it to Claude", "/docs/claude"],
  },
  docs: {
    ...tryIt,
    primary: ["Connect your assistant", "/docs/quick-start"],
    secondary: ["See pricing", site.pricingUrl],
  },
} as const;

/** The box after a guide's first section: the two listings to add Meerko from. */
function TryIt() {
  return (
    <div className={`${card} flex flex-col gap-3.5 border-(--accent-line)! p-5 sm:p-6`}>
      <p className={`${h3} flex items-center gap-3`}>
        <LogoMark size={32} />
        {tryIt.title}
      </p>
      <p className="text-[15px] leading-6">{tryIt.body}</p>
      <div className="flex flex-wrap gap-2.5">
        <ListingButton client="claude" location="guide" icon={<ArrowUpRight aria-hidden />}>
          Connect Claude to Meerko
        </ListingButton>
        <ListingButton client="chatgpt" location="guide" variant="outline" icon={<Image src="/logos/agents/openai.svg" alt="" width={16} height={16} />}>
          Connect ChatGPT to Meerko
        </ListingButton>
      </div>
    </div>
  );
}

/** A chat with Meerko in it, before a guide's last section. An illustration, so screen readers skip it, as on /claude. */
function Demo() {
  const { prompt, tools, reply } = assistantPages.claude.chat;
  const pill = "rounded-[8px] border border-(--line) px-2.5 py-1.5 text-[13px] leading-5 font-medium text-(--ink)";
  return (
    <div aria-hidden className={`${card} rounded-[16px]! shadow-[0_12px_40px_#0a0a0a0f]`}>
      <div className="flex items-center gap-2.5 border-b border-(--line) px-[17px] py-3 text-[13px] leading-6">
        <Image src="/logos/agents/claude.svg" alt="" width={18} height={18} />
        <span className="font-medium text-(--ink)">Claude — new chat</span>
        <span className="ml-auto text-(--text-muted)">Example data</span>
      </div>
      <div className="flex flex-col gap-4 p-[19px] text-[15px] leading-6 text-(--ink)">
        <p className="ml-9 self-end rounded-[14px] rounded-br-[2px] bg-(--surface-2) px-4 py-[11px]">{prompt}</p>
        <div className="flex flex-col items-start gap-2">
          {tools.map((t) => (
            <span key={t} className={`${label} flex items-center gap-2 rounded-[6px] border border-(--line) px-2.5 py-1 text-(--accent-ink)`}>
              <LogoMark size={16} /> Meerko · {t}
            </span>
          ))}
        </div>
        <p>{reply}</p>
        <div className="flex flex-wrap gap-2">
          <span className={pill}>Write the sequence</span>
          <span className={pill}>Show the table</span>
        </div>
      </div>
    </div>
  );
}

/** The article with the "Try it" box after its first section and the demo before its last one. `tryBox={false}` leaves the box out. */
function withBoxes(children: ReactNode, tryBox: boolean): ReactNode[] {
  const parts = Children.toArray(children);
  const heads = parts.flatMap((p, i) => (isValidElement(p) && (p as ReactElement).type === H2 ? [i] : []));
  const [second, last] = [heads[1] ?? parts.length, heads.length > 2 ? heads[heads.length - 1] : parts.length];
  return [...parts.slice(0, second), tryBox && <TryIt key="try-it" />, ...parts.slice(second, last), <Demo key="demo" />, ...parts.slice(last)];
}

export interface GuideShellProps {
  slug: string;
  eyebrow: string;
  h1: string;
  /** The short answer at the top, written to be quotable. */
  lead: ReactNode;
  toc: [id: string, label: string][];
  sources: Source[];
  faq?: [string, string][];
  cta?: keyof typeof ctas;
  children: ReactNode;
  description: string;
  /** When this guide was last revised, if later than the shared CHECKED_ON date: shown as written, and as `iso` in the Article's dateModified. */
  updated?: { label: string; iso: string };
}

/** A /guides/* article: the guides menu, the short answer, the article, a closing panel, the FAQ, related guides and sources. */
export function GuideShell({ slug, eyebrow, h1, lead, toc, sources, faq, cta = "start", children, description, updated }: GuideShellProps) {
  const guide = guideBySlug(slug);
  const c = ctas[cta];
  const article = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: h1,
    description,
    dateModified: updated?.iso ?? "2026-10-06",
    publisher: { "@type": "Organization", name: "Meerko", url: site.url },
  };
  const groups = TOPICS.map((topic) => ({
    title: topic,
    items: guides.filter((g) => g.topic === topic).map((g) => ({ label: g.title, href: `/guides/${g.slug}`, current: g.slug === slug })),
  }));
  const arrow = <ArrowRight aria-hidden />;
  return (
    <ArticleShell
      top={
        <>
          <PageTop
            crumbs={[["Home", "/"], ["Guides", "/guides"], [guide.title, `/guides/${slug}`]]}
            trail={[["Home", "/"], ["Guides", "/guides"], [guide.topic]]}
            label={eyebrow}
            title={h1}
          />
          <div className="flex flex-col gap-1.5 border-l-[3px] border-(--accent) pl-[18px]">
            <p className="text-[13px] leading-6 font-semibold text-(--accent-ink)">The short answer</p>
            <div className="text-[18px] leading-[29px] text-(--ink)">{lead}</div>
          </div>
          <p className="flex flex-wrap gap-x-5 text-[13px] leading-[22px] text-(--text-muted)">
            <span>Updated {updated?.label ?? CHECKED_ON}</span>
            <span>Facts link to their sources</span>
          </p>
        </>
      }
      menu={<SideMenu label="Guides" groups={groups} />}
      toc={faq ? [...toc, ["faq", "FAQ"]] : toc}
      aside={
        <div className={`${card} flex flex-col gap-2.5 p-[17px]`}>
          <p className={`${display} flex items-center gap-2.5 text-[17px] leading-6 text-(--ink)`}>
            <LogoMark size={26} /> Meerko
          </p>
          <p className="text-[14px] leading-[22px] text-(--text-muted)">
            The open-source AI sales agent for Claude, ChatGPT and your coding agent. Sends from your own Gmail or Outlook.
          </p>
          <ButtonLink href={site.pricingUrl} full trailing={arrow}>
            Get started free
          </ButtonLink>
        </div>
      }
    >
      {/* The "docs" closing panel says the same as the box. */}
      {withBoxes(children, cta !== "docs")}

      <div className="mt-6">
        <ClosingPanel stacked mark titleAs="p" title={c.title} body={c.body}>
          <ButtonLink href={c.primary[1]} variant="primary" trailing={arrow}>
            {c.primary[0]}
          </ButtonLink>
          <ButtonLink href={c.secondary[1]} trailing={arrow}>
            {c.secondary[0]}
          </ButtonLink>
        </ClosingPanel>
      </div>

      {faq && (
        <>
          <H2 id="faq">FAQ</H2>
          {faq.map(([q, a]) => (
            <div key={q} className="flex flex-col gap-2 border-t-2 border-(--line) pt-5 pb-1">
              <h3 className="text-[17px] leading-6 font-semibold text-(--ink)">{q}</h3>
              <p className="text-[15px] leading-6 text-(--text-muted)">{a}</p>
            </div>
          ))}
        </>
      )}

      <section className="flex flex-col gap-4 pt-6">
        <h2 className={h3}>Related guides</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {relatedGuides(slug).map((g) => (
            <li key={g.slug} className="min-w-0">
              <a href={`/guides/${g.slug}`} className={`${cardLink} flex h-full flex-col gap-1 p-[17px]`}>
                <span className="text-[13px] leading-5 text-(--accent-ink)">{g.topic}</span>
                <span className="text-[15px] leading-6 font-semibold text-(--ink)">{g.title}</span>
                <span className="text-[14px] leading-[22px] text-(--text-muted)">{g.summary}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <SourceList sources={sources} />
      <JsonLd data={article} />
      {faq && <JsonLd data={faqJsonLd(faq)} />}
    </ArticleShell>
  );
}
