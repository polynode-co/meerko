import { ArrowRight, ArrowUpRight, Bot, Check, Globe, RefreshCw } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { MeerkoApiError } from "@meerko/sdk";
import { ListingLink } from "@/components/analytics/listing-link";
import { drawnFor } from "@/components/app/drawn-for";
import { SiteChip } from "@/components/app/site-badge";
import { Page } from "@/components/app/ui";
import { Button, buttonClass, focusRing, linkClass } from "@/components/ui/button";
import { capsLabel, Card } from "@/components/ui/card";
import { CopyButton, CopyField } from "@/components/ui/copy";
import { Details } from "@/components/ui/details";
import { TextInput } from "@/components/ui/field";
import { PageHeading } from "@/components/ui/heading";
import { Notice } from "@/components/ui/notice";
import { connectCtas } from "@/lib/assistant-pages";
import { mcpUrl, session, SESSION_COOKIE } from "@/lib/meerko";
import { siteHost, siteName } from "@/lib/site-hint";

export const metadata: Metadata = { title: "Your first customers — Meerko", robots: { index: false } };

// "WS3 · Welcome" (G6Hci2) in docs/design/meerko.pen, as a checklist of the three steps below.
// "Your site in, your first customers out". Meerko runs no model of its own: it reads the site, and the person's own
// AI (Claude, ChatGPT…) decides who they sell to and runs the searches, through read_website and the
// first-customers prompt in packages/mcp. Reached from the landing hero's website field.

const agents = [
  ["Claude", "/docs/claude"],
  ["ChatGPT", "/docs/chatgpt"],
  ["Claude Code", "/docs/claude-code"],
  ["Codex & Cursor", "/docs/codex-cursor"],
] as const;

/** What Meerko could read from the site, or why it couldn't. */
async function readSite(site: string) {
  try {
    return { site: await (await session()).readWebsite(site) };
  } catch (err) {
    if (err instanceof MeerkoApiError) {
      if (err.status === 401) redirect(`/login?expired=1&next=${encodeURIComponent(`/app/welcome?site=${encodeURIComponent(site)}`)}`);
      return { error: err.message };
    }
    throw err;
  }
}

export default drawnFor(async function WelcomePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const site = (await searchParams).site?.trim().slice(0, 200) ?? "";
  // Straight from the landing page: sign in (or up) first, then come back here with the site.
  if (!(await cookies()).get(SESSION_COOKIE)?.value) redirect(`/login?next=${encodeURIComponent(site ? `/app/welcome?site=${encodeURIComponent(site)}` : "/app/welcome")}`);

  const read = site ? await readSite(site) : null;
  const host = siteHost(site);
  const prompt = `Use Meerko to find my first customers. My website is ${site || "…"}.`;

  const done = !!read?.site;

  return (
    <Page>
      <PageHeading
        eyebrow={host && <SiteChip host={host} name={siteName(host)} />}
        title="Your first customers"
        meta={
          <span className="font-sans text-[15px] leading-[1.55]">
            Meerko reads your site, your AI works out who buys from you, and Meerko finds 10 of those companies with the person to talk to at each. About two minutes.
          </span>
        }
      />

      <div className="mt-2 grid gap-6 sm:mt-4 xl:grid-cols-[minmax(0,820px)_284px] xl:gap-8">
        <Card className="self-start">
          <Step n={1} done={done} title="Your website" sub={done ? `${host ?? site} · read` : "Meerko reads it; your AI uses it to work out who you sell to"}>
            <form method="get" className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <TextInput label="Website" name="site" defaultValue={site} required inputMode="url" placeholder="yourcompany.com" wrapClassName="sm:max-w-[360px]" />
              <Button type="submit" size="lg" variant={site ? "secondary" : "primary"} icon={site ? <RefreshCw aria-hidden /> : <Globe aria-hidden />}>
                {site ? "Read again" : "Read my site"}
              </Button>
            </form>
            {read?.error && <Notice tone="error">{read.error}</Notice>}
            {read?.site && (
              <div className="flex gap-3 rounded-kit border border-kit-line bg-kit-head px-3.5 py-3 text-[14px] leading-[1.5]">
                <Globe aria-hidden className="mt-0.5 size-4 shrink-0 text-kit-muted" />
                <p className="flex min-w-0 flex-col gap-0.5 break-words">
                  <span className="font-semibold text-kit-text">{read.site.title ?? new URL(read.site.url).hostname}</span>
                  {read.site.description && <span className="text-kit-muted">{read.site.description}</span>}
                </p>
              </div>
            )}
          </Step>

          <Step n={2} title="Connect your AI" sub="Add Meerko to the assistant you already use; it signs in with this account">
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {connectCtas.map((c, i) => (
                <ListingLink key={c.client} client={c.client} mcpUrl={mcpUrl()} location="welcome" className={buttonClass(i === 0 ? "accent" : "outline")}>
                  <ArrowUpRight aria-hidden />
                  {c.label.replace(/ →$/, "")}
                </ListingLink>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 xl:hidden">
              {agents.map(([name, href]) => (
                <a key={name} href={href} target="_blank" rel="noreferrer" className={buttonClass("outline", "sm")}>
                  {name} <ArrowUpRight aria-hidden />
                </a>
              ))}
            </div>
          </Step>

          <Step n={3} title="Ask it" sub="10 companies, a decision-maker at each · about 20 credits · emails only when you ask">
            <div className="flex flex-col gap-3 rounded-kit border border-kit-line bg-white px-3.5 py-2.5 sm:flex-row sm:items-center">
              <p className="flex min-w-0 flex-1 items-start gap-2.5 text-[15px] leading-[1.55] text-kit-text">
                <Bot aria-hidden className="mt-[3px] size-4 shrink-0 text-kit-accent-ink" />
                <span className="min-w-0 break-words">“{prompt}”</span>
              </p>
              <CopyButton text={prompt} label="Copy the request" done="Copied: paste it into your AI" className={buttonClass()} />
            </div>
            <p className="text-[13px] leading-[1.5] text-kit-muted">It tells you who it thinks your customers are so you can correct it, then saves them to your tables.</p>
          </Step>
        </Card>

        <aside className="flex min-w-0 flex-col gap-5">
          <div className="hidden flex-col gap-2 xl:flex">
            <span className={capsLabel}>Setup guides</span>
            <div className="overflow-hidden rounded-kit-lg border border-kit-line-strong bg-white">
              {agents.map(([name, href]) => (
                <a
                  key={name}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className={`flex min-h-11 items-center justify-between gap-3 border-b border-kit-line px-3.5 py-2.5 text-[14px] text-kit-text transition-colors last:border-0 hover:bg-kit-surface ${focusRing} focus-visible:-outline-offset-2`}
                >
                  {name}
                  <ArrowUpRight aria-hidden className="size-3.5 text-kit-muted" />
                </a>
              ))}
            </div>
          </div>
          <Details>
            <p>For an AI that asks for an address. It signs in through your browser, with no key to copy.</p>
            <CopyField wrap label="MCP address" value={mcpUrl()} />
          </Details>
        </aside>
      </div>

      <p className="text-[14px] text-kit-muted">
        Rather search yourself?{" "}
        <Link href="/app/leads/find" className={`${linkClass} font-semibold`}>
          Find leads <ArrowRight aria-hidden />
        </Link>
      </p>
    </Page>
  );
});

/** One row of the checklist: its number, or a check once it's done, then what it is and what to do. */
function Step({ n, done = false, title, sub, children }: { n: number; done?: boolean; title: string; sub: string; children: ReactNode }) {
  return (
    <div className="flex gap-3.5 border-b border-kit-line px-4 py-[18px] last:border-0 sm:px-5">
      {done ? (
        <span className="grid size-[26px] shrink-0 place-items-center rounded-full bg-kit-success-soft text-kit-success">
          <Check aria-label="Done" className="size-3.5" />
        </span>
      ) : (
        <span className="grid size-[26px] shrink-0 place-items-center rounded-full border border-kit-line-strong bg-white font-label text-[12px] text-kit-muted">{n}</span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-col gap-0.5 break-words">
          <h2 className={`text-[15px] leading-[1.6] font-semibold ${done ? "text-kit-muted" : "text-kit-text"}`}>{title}</h2>
          <p className="text-[14px] leading-[1.5] text-kit-muted">{sub}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
