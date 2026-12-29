import { ArrowRight } from "lucide-react";
import { alternatives } from "@/lib/content";
import { freePlan, pricingFaq, proPlan, proPrices } from "@/lib/pricing";
import { site } from "@/lib/site";
import { CHECKED_ON, stackPrices } from "@/lib/sources";
import { LogoMark } from "../ui/brand";
import { ButtonLink } from "../ui/button";
import { ArrowLink, CheckList, Faq, LogoTile, Section, SectionHead } from "./marketing";
import { SitePage } from "./page";
import { MarketingTop } from "./page-top";
import { Price, ProPrice } from "./pro-price";
import { card, display, h3, wrap } from "./type";

// /pricing. Plans and FAQ come from lib/pricing.ts.

const planName = `${display} text-[26px] leading-8 tracking-[-1px] text-(--ink)`;

function Plans() {
  return (
    <div className={`${wrap} flex max-w-[1080px]! flex-col gap-4 pt-14 pb-16 lg:pt-[88px] lg:pb-24`}>
      <ul className="grid gap-4 md:grid-cols-2 md:gap-5">
        <li className={`${card} flex flex-col gap-6 p-6 sm:p-[31px]`}>
          <h2 className={planName}>{freePlan.name}</h2>
          {/* As tall as Pro's billing switch, so the two prices line up. */}
          <span aria-hidden className="hidden h-10 md:block" />
          <Price amount={freePlan.price} per={freePlan.per} />
          <p className="text-[17px] leading-6 font-medium text-(--ink)">{freePlan.sub}</p>
          <CheckList items={freePlan.features} className="flex-1 border-t border-(--line) pt-[22px]" />
          <ButtonLink href={freePlan.href} trailing={<ArrowRight aria-hidden />}>
            {freePlan.cta}
          </ButtonLink>
        </li>
        <li className={`${card} flex flex-col gap-6 border-2! border-(--accent-line)! p-[23px] sm:p-[30px]`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className={planName}>{proPlan.name}</h2>
            <span className="rounded-full bg-(--accent) px-2.5 py-[3px] text-[13px] leading-5 font-semibold text-(--ink)">{proPlan.badge}</span>
          </div>
          <ProPrice />
          <p className="text-[17px] leading-6 font-medium text-(--ink)">{proPlan.sub}</p>
          <CheckList items={proPlan.features} className="flex-1 border-t border-(--line) pt-[22px]" />
          <ButtonLink href={proPlan.href} variant="primary" trailing={<ArrowRight aria-hidden />}>
            {proPlan.cta}
          </ButtonLink>
        </li>
      </ul>
      <div className={`${card} flex flex-col gap-3 p-[23px] sm:flex-row sm:items-center sm:justify-between`}>
        <div className="flex flex-col gap-1">
          <h2 className={h3}>Sending at volume?</h2>
          <p className="text-[15px] leading-6 text-(--text-muted)">Volume credit pricing and help getting set up. Tell us what you send.</p>
        </div>
        <ArrowLink href={`mailto:${site.contactEmail}`} className="shrink-0">
          Talk to us
        </ArrowLink>
      </div>
      <div className="flex flex-col gap-2.5 pt-1 lg:flex-row lg:justify-between">
        <ArrowLink href="/docs/self-hosting">Or self-host it for free: open source, AGPL-3.0</ArrowLink>
        <ArrowLink href="/docs/credits">Credit packs: 1,000 for $10, any plan, never expire</ArrowLink>
      </div>
    </div>
  );
}

// What a credit buys on Meerko Cloud (packages/core/src/credits.ts: charged per successful result, misses free).
const costs: [n: string, what: string, note: string][] = [
  ["5", "a found work email", "Misses are free"],
  ["1", "a lead from search", "Per result returned"],
  ["1", "an email verification", "Per result"],
  ["0", "sending, reply detection and drafts", "Always free"],
];

function Credits() {
  return (
    <Section>
      <SectionHead label="What credits pay for" title="What a credit buys">
        $1 = 100 credits. You only pay when we find something: misses are free.
      </SectionHead>
      <ul className={card}>
        {costs.map(([n, what, note], i) => (
          <li key={what} className={`flex items-center px-[17px] py-4 sm:px-[27px] ${i ? "border-t border-(--line)" : ""}`}>
            <span className={`${display} w-[52px] shrink-0 text-[40px] leading-[43px] sm:w-[114px] ${n === "0" ? "text-(--accent-ink)" : "text-(--ink)"}`}>{n}</span>
            <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:justify-between sm:gap-6">
              <span className="text-[17px] leading-6 text-(--ink)">
                <span className="sr-only">{n === "1" ? "credit" : "credits"}: </span>
                {what}
              </span>
              <span className="text-[14px] leading-6 text-(--text-muted)">{note}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
        <span className="text-[15px] leading-6 text-(--text-muted)">Bought credits never expire.</span>
        <ArrowLink href="/docs/credits">Your own provider keys on Pro? 0 credits</ArrowLink>
      </div>
    </Section>
  );
}

// What the same loop costs when it's bought as four tools (lib/sources.ts: each vendor's own pricing page).
const stackTotal = stackPrices.reduce((sum, s) => sum + s.price, 0);
const usd = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
const included = [
  "Tables, enrichment & verification",
  "Sequences from your own Gmail or Outlook",
  "Reply detection & AI drafts",
  "Pipeline to booked meeting",
  "CLI + MCP for your agent",
];

function StackCost() {
  return (
    <Section>
      <SectionHead label="The stack it replaces" title={`The usual outbound stack costs ${usd(Math.round(stackTotal))} a month, and you own none of it.`}>
        Four tools, four logins, four bills, glued together with Zapier. Meerko replaces the loop with one open-source engine you can run
        yourself.
      </SectionHead>
      <div className="flex flex-col items-center gap-6 lg:flex-row lg:gap-9">
        <div className="flex w-full flex-1 flex-col">
          <ul className={card}>
            {stackPrices.map(({ tool, logo, job, plan, price, url }, i) => (
              <li key={tool} className={`flex items-center gap-3.5 px-3.5 py-3 sm:px-[17px] ${i ? "border-t border-(--line)" : ""}`}>
                <LogoTile src={logo} />
                <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center">
                  <span className="shrink-0 text-[15px] leading-6 font-semibold text-(--ink) sm:w-[114px] sm:text-[17px]">
                    {/* Tools with a comparison page link to it (lib/content.ts) */}
                    {alternatives.some((a) => a.name === tool) ? (
                      <a href={`/alternatives/${tool.toLowerCase()}`} className="underline-offset-4 hover:underline">
                        {tool}
                      </a>
                    ) : (
                      tool
                    )}
                  </span>
                  <span className="min-w-0 text-[13px] leading-6 text-(--text-muted) sm:flex sm:flex-col">
                    <span className="sm:text-[15px] sm:text-(--ink)">{job}</span>
                    <span className="sm:hidden"> · </span>
                    <span>{plan}</span>
                  </span>
                </span>
                <a href={url} target="_blank" rel="noopener" className="shrink-0 text-[15px] whitespace-nowrap text-(--ink) underline decoration-(--line-strong) underline-offset-4 hover:decoration-(--ink)">
                  {usd(price)}/mo
                </a>
              </li>
            ))}
          </ul>
          <div className="flex justify-between px-[17px] pt-[18px] pb-3 leading-6">
            <span className="text-[15px] text-(--text-muted)">Entry-level stack</span>
            <span className="text-[17px] font-semibold text-(--ink)">{usd(stackTotal)}/mo</span>
          </div>
          <p className="px-[17px] pt-1 text-[13px] leading-[21px] text-(--text-muted)">
            Entry-level paid plans, billed monthly, from each vendor&apos;s pricing page (linked) on {CHECKED_ON}.
          </p>
          <ArrowLink href="/alternatives" className="px-[17px] pt-1 text-[13px]">
            Compare Meerko with Clay, Apollo and Instantly
          </ArrowLink>
        </div>
        <ArrowRight aria-hidden className="size-6 shrink-0 rotate-90 text-(--accent-line) lg:rotate-0" />
        <div className={`${card} flex w-full flex-1 flex-col gap-5 border-(--accent-line)! p-6 sm:p-[31px]`}>
          <p className="flex items-center gap-3">
            <LogoMark size={32} />
            <span className={h3}>Meerko, one engine</span>
          </p>
          <CheckList items={included} />
          <div className="flex flex-wrap items-center justify-between gap-x-4 border-t border-(--line) pt-5 leading-6">
            <span className="text-[17px] font-semibold text-(--ink)">${proPrices.month}/mo, all in one</span>
            <a href="/docs/self-hosting" className="text-[14px] text-(--text-muted) underline-offset-4 hover:text-(--ink) hover:underline">
              or $0 self-hosted
            </a>
          </div>
        </div>
      </div>
    </Section>
  );
}

// The product questions that used to close the landing page; they sit with the pricing ones in one FAQ.
const productFaq: [string, string][] = [
  [
    "Why not just give my agent a Gmail and an Icypeas connector?",
    "Your agent forgets between sessions and can't send on a schedule. Meerko keeps the leads, sequences, replies and pipeline in one place, sends within each mailbox's daily limit while your agent is closed, skips unsubscribes and duplicates, and wakes your agent when someone replies.",
  ],
  [
    "Is Meerko an open-source Clay alternative?",
    "For outbound, yes: tables, enrichment and AI columns, plus sending from your own Gmail or Outlook and a reply inbox. The difference is that Meerko is open source, so you can self-host it and keep every row in your own Postgres.",
  ],
  [
    "How do you protect deliverability?",
    "You send from your own mailboxes with daily caps, send windows, jitter and threading. Unsubscribes are honored across every sequence in your workspace.",
  ],
  [
    "Can my AI agent really run campaigns?",
    "Every action is an MCP tool. Replies are drafted for your approval, and the Meerko commands never start a sequence without your OK.",
  ],
];

export function PricingPage() {
  return (
    <SitePage>
      <MarketingTop center label="Pricing" title="Start free. Pay for data, not seats." lead="Sending, reply detection and drafts never cost credits. Lookups do, and misses are free." />
      <Plans />
      <Credits />
      <StackCost />
      <Section>
        <SectionHead label="Questions" title="Pricing, plainly." />
        <Faq items={[...(pricingFaq as [string, string][]), ...productFaq]} />
      </Section>
    </SitePage>
  );
}
