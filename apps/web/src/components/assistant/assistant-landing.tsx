import { ArrowDown, ArrowRight, ArrowUpRight, Check, X } from "lucide-react";
import Image from "next/image";
import { STAGES } from "@meerko/sdk";
import { ListingLink } from "@/components/analytics/listing-link";
import { JsonLd } from "@/components/json-ld";
import { ListingButton } from "@/components/site/button";
import { CommandLine } from "@/components/site/code-block";
import { ExampleWindow } from "@/components/site/example-window";
import { ArrowLink, Card, CardGrid, CheckList, ClosingPanel, Faq, LinkCard, NumberTile, Section, SectionHead, SourceList, citer } from "@/components/site/marketing";
import { SitePage } from "@/components/site/page";
import { LogoPair, MarketingTop } from "@/components/site/page-top";
import { card, h3 } from "@/components/site/type";
import { LogoMark } from "@/components/ui/brand";
import { ButtonLink, type ButtonVariant } from "@/components/ui/button";
import { approvalFact, assistantPages, type AssistantPage, type AssistantSlug } from "@/lib/assistant-pages";
import { toolByName } from "@/lib/docs";
import { integrationBySlug } from "@/lib/integrations";
import { mcpUrl } from "@/lib/meerko";
import { isListedServer, OWN_SERVER_STEPS, type ListedClient, type ListingLocation } from "@/lib/official-listings";
import { FREE_CREDITS } from "@/lib/pricing";
import { site } from "@/lib/site";

// "Claude for sales" (/claude), "ChatGPT for sales" (/chatgpt), the Perplexity plugin (/perplexity), the Mistral Vibe
// connector (/mistral) and every other AI client's page (/cursor, /n8n…): the title beside a chat, then one section per
// question a searcher has, in the order they have it. The same sequence as Antwork's /automate/<client>/<platform>
// leaves: the answer, the setup, what to ask, what it can and can't do, FAQ.
// The copy lives in lib/assistant-pages.ts. Where the client lists Meerko in its own directory, the buttons go to that
// listing (lib/official-listings.ts) in a new tab, and a click sends `official_listing_clicked`.

const text = "text-[15px] leading-6 text-(--text-muted)";

/** The clients /docs/mcp-clients covers, named under "Other AI clients" (less the page's own). */
const otherClients = ["Gemini CLI", "Muse", "Mistral Vibe", "Perplexity"];

/** The most steps a sequence takes, from the MCP server's own schema. */
const maxSteps = (toolByName("manage_sequence").inputSchema as { properties: { steps: { maxItems: number } } }).properties.steps.maxItems;

/** The page's call to action: yellow where it opens the client's listing, `variant` where it doesn't. */
function Connect({ p, location, variant }: { p: AssistantPage; location: ListingLocation; variant: ButtonVariant }) {
  // The arrow in the copy is an icon here.
  const label = p.cta.label.replace(/ →$/, "");
  return p.cta.listing ? (
    <ListingButton client={p.cta.listing} location={location} icon={<ArrowUpRight aria-hidden />}>
      {label}
    </ListingButton>
  ) : (
    <ButtonLink href={p.cta.href} variant={variant} trailing={<ArrowRight aria-hidden />}>
      {label}
    </ButtonLink>
  );
}

function ChatWindow({ p, logo }: { p: AssistantPage; logo?: string }) {
  return (
    <ExampleWindow title={p.chat.window} icon={logo && <Image src={logo} alt="" width={18} height={18} className="size-[18px] object-contain" />}>
      <div className="flex flex-col gap-4 p-[18px] text-[15px] leading-6 text-(--ink)">
        <p className="ml-9 self-end rounded-[14px] rounded-br-[2px] bg-(--surface-2) px-4 py-3">{p.chat.prompt}</p>
        <ul className="flex flex-col items-start gap-2">
          {p.chat.tools.map((t) => (
            <li key={t} className="flex items-center gap-2 rounded-[6px] border border-(--line) px-2.5 py-1 font-label text-[12px] leading-5 text-(--accent-ink)">
              <LogoMark size={18} /> Meerko · {t}
            </li>
          ))}
        </ul>
        <p>{p.chat.reply}</p>
        <div className="flex flex-wrap gap-2 text-[13px] leading-5 font-medium">
          {["Write the sequence", "Show the table"].map((b) => (
            <span key={b} className="rounded-[8px] border border-(--line) px-2.5 py-1.5">
              {b}
            </span>
          ))}
        </div>
      </div>
    </ExampleWindow>
  );
}

/** The listings only connect Meerko Cloud: on any other install, the first step adds its own address instead. */
function ownServerSetup(p: AssistantPage, client: ListedClient): Pick<AssistantPage["setup"], "sub" | "steps"> {
  const add = { title: "Add your server", body: `Add Meerko to ${p.name} as a custom connector, with this address.`, copyUrl: true, link: { href: OWN_SERVER_STEPS[client], label: `Steps for ${p.name}` } };
  return { sub: "With this Meerko server's own address.", steps: [add, ...p.setup.steps.slice(1)] };
}

function Setup({ p }: { p: AssistantPage }) {
  const url = mcpUrl();
  const { sub, steps } = p.cta.listing && !isListedServer(url) ? ownServerSetup(p, p.cta.listing) : p.setup;
  return (
    <Section id="setup">
      <SectionHead id="setup" label="Set it up" title={p.setup.title}>
        {sub}
      </SectionHead>
      <div className="flex flex-col gap-5">
        <ol className={`grid gap-3.5 lg:gap-4 ${steps.length === 4 ? "md:grid-cols-2" : "lg:grid-cols-3"}`}>
          {steps.map((s, k) => (
            <li key={s.title} className={`${card} flex min-w-0 flex-col items-start gap-2.5 p-[21px]`}>
              <NumberTile n={k + 1} />
              <p className={h3}>{s.title}</p>
              <p className={`${text} [overflow-wrap:anywhere]`}>{s.body}</p>
              {s.copyUrl && <CommandLine soft command={url} prefix="" label="Copy server URL" />}
              {s.command && <CommandLine soft command={s.command.replace("{url}", url)} prefix="" />}
              {s.link?.listing ? (
                <ListingLink
                  client={s.link.listing}
                  mcpUrl={url}
                  location="landing_setup"
                  className="inline-flex items-center gap-1.5 text-[14px] leading-6 font-medium text-(--ink) underline-offset-4 hover:underline"
                >
                  {s.link.label} <ArrowUpRight aria-hidden className="size-3.5" strokeWidth={1.75} />
                </ListingLink>
              ) : s.link ? (
                <ArrowLink href={s.link.href} newTab>
                  {s.link.label}
                </ArrowLink>
              ) : null}
            </li>
          ))}
        </ol>
        {p.setup.after && (
          <p className={`${text} max-w-[860px]`}>
            {p.setup.after}
            {p.setup.afterLink && (
              <>
                {" "}
                <ArrowLink href={p.setup.afterLink.href} newTab className="text-[15px]!">
                  {p.setup.afterLink.label}
                </ArrowLink>
              </>
            )}
          </p>
        )}
        {p.alt && (
          <div className={`${card} flex flex-col gap-3 bg-(--surface)! p-5 sm:p-[27px] ${p.setup.after ? "" : "lg:mt-3"}`}>
            <h3 className={h3}>{p.alt.title}</h3>
            <p className={`${text} [overflow-wrap:anywhere]`}>{p.alt.body}</p>
            {p.alt.command && <CommandLine command={p.alt.command.replace("{url}", url)} />}
            {p.alt.also && (
              <>
                <p className={text}>{p.alt.also.body}</p>
                <CommandLine command={p.alt.also.command} />
              </>
            )}
            <ArrowLink href={p.alt.link.href}>{p.alt.link.label}</ArrowLink>
          </div>
        )}
      </div>
    </Section>
  );
}

export function AssistantLanding({ slug }: { slug: AssistantSlug }) {
  const p = assistantPages[slug];
  const other = Object.values(assistantPages).find((x) => x.slug !== slug)!;
  const { logo } = integrationBySlug(p.integration);
  const Cite = citer(p.sources);
  const facts = [...p.only, approvalFact];
  const pageUrl = new URL(`/${slug}`, site.url).toString();

  const can = [
    "Find people and companies, then find and verify their work emails",
    `Write and send sequences of up to ${maxSteps} emails from your own mailbox, follow-ups in the same thread`,
    "Spot replies, bounces, out-of-office answers and unsubscribes, and stop the sequence for that person",
    "Sort replies and draft answers for you to approve",
    `Track every lead through the pipeline (${STAGES.join(", ")}) and push contacts to HubSpot or Attio`,
  ];
  const cannot = [
    "Send LinkedIn messages or make calls: Meerko works over email",
    "Attach files: sequence emails are plain text",
    "Read or change deals in your CRM: the sync only writes contacts",
  ];

  return (
    <SitePage>
      <MarketingTop
        crumbs={[["Home", "/"], [`${p.name} for sales`, `/${slug}`]]}
        above={<LogoPair a={{ src: logo }} b={{}} label={`${p.name} for sales · Meerko`} />}
        title={p.h1}
        lead={p.lede}
        below={
          <p className="text-[13px] leading-5 text-(--text-muted)">
            {FREE_CREDITS} free credits · Open source, AGPL-3.0 ·{" "}
            <a href={p.docs} className="inline-flex items-center gap-1 underline-offset-4 hover:text-(--ink) hover:underline">
              Setup docs <ArrowRight aria-hidden className="size-3" />
            </a>
          </p>
        }
        aside={<ChatWindow p={p} logo={logo} />}
      >
        <div className="flex flex-wrap gap-3">
          <Connect p={p} location="landing_hero" variant="primary" />
          <ButtonLink href="#setup" variant="ghost" trailing={<ArrowDown aria-hidden />}>
            See the setup
          </ButtonLink>
        </div>
      </MarketingTop>

      <Section>
        <SectionHead label="The short answer" title={p.question} />
        <div className="flex flex-col gap-8 lg:flex-row lg:gap-10 lg:rounded-[12px] lg:border lg:border-(--line) lg:p-[31px]">
          <p className="min-w-0 flex-1 text-[17px] leading-7 text-(--ink)">{p.answer}</p>
          <ul className="flex shrink-0 flex-col gap-[18px] lg:w-[440px] lg:border-l lg:border-(--line) lg:pl-8">
            {facts.map((f) => (
              <li key={f.title} className="flex gap-3.5">
                <Check aria-hidden className="mt-1 size-4 shrink-0 text-(--accent-line)" strokeWidth={1.75} />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[15px] leading-6 font-semibold text-(--ink)">
                    {f.title}
                    {f.source ? <Cite s={f.source} /> : null}
                  </span>
                  <span className="text-[14px] leading-[22px] text-(--text-muted)">{f.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Setup p={p} />

      <Section id="prompts">
        <SectionHead id="prompts" label="What you ask" title={`What to ask ${p.name} once Meerko is connected`}>
          Plain language is enough. These are starting points: change the titles, places and numbers to your own.
        </SectionHead>
        <CardGrid columns={2}>
          {p.prompts.map((g) => (
            <li key={g.group} className={`${card} flex min-w-0 flex-col gap-3.5 p-[23px]`}>
              <div className="flex flex-col gap-0.5">
                <h3 className={h3}>{g.group}</h3>
                <span className="text-[13px] leading-5 text-(--text-muted)">{g.query}</span>
              </div>
              <ul className="flex flex-col gap-3">
                {g.items.map((q) => (
                  <li key={q} className="rounded-[8px] bg-(--surface) px-3.5 py-3 text-[15px] leading-[23px] text-(--ink)">
                    › {q}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </CardGrid>
      </Section>

      <Section id="inbox">
        <SectionHead id="inbox" label="Your inbox · your CRM" title="It sends from your own mailbox and keeps the pipeline" />
        <CardGrid columns={2}>
          <Card title="Gmail, Outlook or any IMAP inbox">
            <p>
              Gmail and Google Workspace connect with an app password; Outlook and Microsoft 365 with Sign in with Microsoft. Each mailbox
              has a daily limit (50 by default) and waits 3 to 7 minutes between sends. On Meerko Cloud, Meerko checks for replies every
              minute, even with {p.name} closed.
            </p>
            <p className="mt-2 flex flex-wrap gap-x-5 max-sm:flex-col">
              <ArrowLink href="/integrations/gmail">Gmail</ArrowLink>
              <ArrowLink href="/integrations/outlook">Outlook</ArrowLink>
              <ArrowLink href="/docs/mailboxes">Mailboxes</ArrowLink>
              {p.inboxGuide && <ArrowLink href={p.inboxGuide.href}>{p.inboxGuide.label}</ArrowLink>}
            </p>
          </Card>
          <Card title="A pipeline, and HubSpot or Attio">
            <p>
              Every lead has a stage ({STAGES.join(", ")}) that moves on its own when Meerko emails them and when they reply, and that{" "}
              {p.name} can move when you ask. Connect HubSpot or Attio and contacted leads go there as contacts, one way.
            </p>
            <p className="mt-2 flex flex-wrap gap-x-5 max-sm:flex-col">
              <ArrowLink href="/docs/pipeline">Pipeline</ArrowLink>
              <ArrowLink href="/docs/crm">CRM sync</ArrowLink>
            </p>
          </Card>
        </CardGrid>
      </Section>

      <Section id="does">
        <SectionHead id="does" label="What it does" title={`What ${p.name} can and can't do with Meerko`} />
        <CardGrid columns={2}>
          <Card title="Can">
            <CheckList items={can} className="mt-1 text-(--ink)" />
          </Card>
          <Card title="Can't">
            <CheckList items={cannot} icon={X} className="mt-1 text-(--ink)" />
          </Card>
        </CardGrid>
      </Section>

      <Section id="faq">
        <SectionHead id="faq" label="Questions" title={`${p.name} for sales: questions`} />
        <Faq items={p.faq} />
      </Section>

      <Section>
        <SectionHead as="p" title="Keep going" />
        <CardGrid columns={4}>
          <LinkCard href={`/${other.slug}`} title={`${other.name} for sales`}>
            The same, from {other.name}.
          </LinkCard>
          <LinkCard href={p.docs} title={`${p.name} setup docs`}>
            Every step, and how to disconnect.
          </LinkCard>
          {p.guide ? (
            <LinkCard href={p.guide.href} title={p.guide.label}>
              What connectors are and how they work.
            </LinkCard>
          ) : (
            <LinkCard href="/docs/mcp-clients" title="Other AI clients">
              {otherClients.filter((n) => n !== p.name).slice(0, 3).join(", ")} and more.
            </LinkCard>
          )}
          <LinkCard href="/docs/mcp-tools" title="All the tools">
            What {p.name} can call, one by one.
          </LinkCard>
        </CardGrid>
        <nav aria-label="Meerko in other AI clients" className="flex flex-col gap-2">
          <h2 className="text-[15px] leading-6 font-semibold text-(--ink)">Meerko in other AI clients</h2>
          <ul className="flex flex-wrap text-[15px] leading-[29px] text-(--text-muted)">
            {Object.values(assistantPages)
              .filter((x) => x.slug !== slug)
              .map((x, i, all) => (
                <li key={x.slug}>
                  <a href={`/${x.slug}`} className="underline-offset-4 hover:text-(--ink) hover:underline">
                    {x.name}
                  </a>
                  {i < all.length - 1 && (
                    <span aria-hidden className="px-2.5">
                      ·
                    </span>
                  )}
                </li>
              ))}
          </ul>
        </nav>
        <SourceList sources={p.sources} />
        <div className="pt-6 lg:pt-14">
          <ClosingPanel
            title={`Run your outbound from ${p.name}`}
            body={`Meerko finds the leads, sends from your own Gmail or Outlook and stops the sequence when someone replies. Start free with ${FREE_CREDITS} credits, or self-host it.`}
          >
            <Connect p={p} location="landing_cta" variant="outline" />
          </ClosingPanel>
        </div>
      </Section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "HowTo",
          name: p.setup.title,
          description: p.answer,
          step: p.setup.steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.title, text: s.body })),
        }}
      />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebPage", name: p.title, description: p.description, url: pageUrl, inLanguage: "en" }} />
    </SitePage>
  );
}
