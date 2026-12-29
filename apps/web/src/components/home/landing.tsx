import { ArrowUpRight, Check } from "lucide-react";
import { cookies } from "next/headers";
import Image from "next/image";
import { FIND_FIRST_CUSTOMERS_PROMPT } from "@meerko/sdk/first-prompts";
import { toolCount } from "@/lib/assistant-kit";
import { SESSION_COOKIE } from "@/lib/meerko";
import { FREE_CREDITS, creditCosts, creditPack, foundingFirstYear, foundingOffer, freePlan, proPlan, proPrices } from "@/lib/pricing";
import { site } from "@/lib/site";
import { ListingLink } from "../analytics/listing-link";
import { LkLandscapeFooter } from "../lookout/kit";
import { Logo as Brand } from "../ui/brand";
import { CopyPrompt } from "./copy-prompt";
import { Cubes } from "./cubes";
import { MailboxFigure, StackFigure, SwitchFigure } from "./figures";
import { HeaderBar } from "./header-bar";
import css from "./home.module.css";
import { SiteForm } from "./site-form";

// The home page: a light drawing sheet. Thin grid lines, small mono labels and Meerko's isometric figures, with one
// accent (home.module.css). The website field starts the onboarding; "Connect Claude to Meerko" is the main link.

const logo = {
  claude: "/logos/agents/claude.svg",
  chatgpt: "/logos/agents/openai.svg",
  perplexity: "/logos/agents/perplexity.svg",
  cursor: "/logos/agents/cursor.svg",
  gemini: "/logos/agents/gemini.svg",
  gmail: "/logos/integrations/gmail.png",
  outlook: "/logos/integrations/outlook.png",
  slack: "/logos/integrations/slack.png",
};

function Logo({ src, size }: { src: string; size: number }) {
  return <Image src={src} alt="" width={size} height={size} className="shrink-0 object-contain" style={{ width: size, height: size }} />;
}

const wrap = "mx-auto w-full max-w-[1200px] px-5 sm:px-8";
const h2 = "font-display text-[34px] leading-[1.08] font-bold tracking-[-0.01em] text-balance sm:text-[46px]";
const h3 = "font-display text-[24px] leading-[1.15] font-bold tracking-[-0.01em]";
const text = "text-[17px] leading-[1.6] text-[#16161a]/70";
const mono = "font-mono text-[13px] leading-[1.5]";
const link = "underline decoration-[#16161a]/30 underline-offset-4 transition hover:decoration-[#16161a]";
const yellowButton =
  "inline-flex items-center justify-center gap-2 rounded-[6px] border border-[#16161a] bg-(--accent) font-semibold whitespace-nowrap text-[#16161a] transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16161a]";

function ConnectClaude() {
  return (
    <ListingLink client="claude" location="home" className={`${yellowButton} min-h-[52px] px-5 text-[16px]`}>
      Connect Claude to Meerko
      <ArrowUpRight aria-hidden className="size-[18px]" />
    </ListingLink>
  );
}

function ConnectChatGpt() {
  return (
    <ListingLink client="chatgpt" location="home" className={`${link} inline-flex min-h-9 items-center text-[16px]`}>
      or connect ChatGPT
    </ListingLink>
  );
}

// ------------------------------------------------------------------ nav

const navLinks: [string, string][] = [
  ["Product", "/#product"],
  ["Docs", site.docsUrl],
  ["Guides", "/guides"],
  ["Pricing", site.pricingUrl],
  ["GitHub", site.githubUrl],
];

async function Nav() {
  // A saved session means signed in; /app re-checks it.
  const signedIn = !!(await cookies()).get(SESSION_COOKIE)?.value;
  return (
    <HeaderBar>
      <div className={`${wrap} relative flex h-full items-center gap-10`}>
        <a href="/" aria-label="Meerko home">
          <Brand size={34} className="text-[24px]" />
        </a>
        <nav aria-label="Main" className="hidden items-center gap-6 text-[15px] lg:flex">
          {navLinks.map(([name, href]) => (
            <a key={name} href={href} className="underline-offset-4 hover:underline">
              {name}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-5 text-[15px] whitespace-nowrap sm:gap-6">
          {!signedIn && (
            <a href={site.signupUrl} className="hidden underline-offset-4 hover:underline sm:inline">
              Log in
            </a>
          )}
          <a href={signedIn ? "/app" : site.signupUrl} className="underline-offset-4 hover:underline">
            {signedIn ? "Open app" : "Start free"}
          </a>
          <ListingLink client="claude" location="home" className={`${yellowButton} h-10 px-4 max-sm:hidden`}>
            Connect Claude
          </ListingLink>
        </div>
      </div>
    </HeaderBar>
  );
}

// ------------------------------------------------------------------ hero, with the example run

function Hero() {
  return (
    <section className="relative pt-[112px] pb-16 lg:pt-[150px] lg:pb-20">
      <div aria-hidden className={`${css.glow} absolute inset-0 overflow-hidden`}>
        <Cubes id="cubes-hero" className="[mask-image:linear-gradient(to_bottom,#000_45%,transparent_90%)]" />
      </div>
      <div className={`${wrap} relative grid items-center gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)] xl:grid-cols-[minmax(0,1fr)_minmax(0,540px)] lg:gap-12 xl:gap-20`}>
        <div className="flex flex-col items-start">
          <h1 className="font-display text-[48px] leading-[0.98] font-bold tracking-[-0.015em] text-balance sm:text-[68px] lg:text-[54px] xl:text-[76px]">Cold email, from your AI.</h1>
          <p className="mt-6 max-w-[500px] text-[18px] leading-[1.55] text-[#16161a]/80 sm:text-[19px]">
            Meerko plugs into Claude or ChatGPT. Ask for leads, get verified work emails, and send from your own mailbox once you approve.
          </p>
          <div className="mt-9 w-full max-w-[500px]">
            <SiteForm />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 max-sm:w-full max-sm:flex-col max-sm:[&>a:first-child]:w-full">
            <ConnectClaude />
            <ConnectChatGpt />
          </div>
          <p className={`${mono} mt-6 text-[#16161a]/80`}>
            {FREE_CREDITS} free credits. Open source,{" "}
            <a href={site.githubUrl} className={link}>
              AGPL-3.0
            </a>
            .
          </p>
        </div>
        <ExampleRun />
      </div>
    </section>
  );
}

const people: [name: string, title: string, company: string, verified: boolean][] = [
  ["Lucía M.", "Head of Growth", "Ledgr", true],
  ["Pau R.", "Growth Lead", "Tallyo", true],
  ["Ana L.", "VP Growth", "Fondeo", true],
  ["Irene P.", "Growth Manager", "Bancal", false],
];

/** One line of the run: who acts in the margin, what they did beside it. */
function Turn({ who, children }: { who: string; children: React.ReactNode }) {
  return (
    <div className="grid border-t border-(--line) sm:grid-cols-[84px_minmax(0,1fr)]">
      <span className="px-4 pt-3 font-mono text-[12px] leading-[1.9] text-[#16161a]/60 sm:border-r sm:border-(--line) sm:pb-3">{who}</span>
      <div className="min-w-0 px-4 pt-1 pb-3.5 text-[15px] leading-[1.5] sm:pt-3">{children}</div>
    </div>
  );
}

/** From a request to an email waiting for a yes. A picture, not a control. */
function ExampleRun() {
  return (
    <figure className="w-full overflow-hidden rounded-[8px] border border-[#16161a] bg-white">
      <figcaption className="flex flex-wrap justify-between gap-x-4 px-4 py-2.5 font-mono text-[12px] leading-[1.6] text-[#16161a]/65">
        <span className="text-[#16161a]">EXAMPLE RUN</span>
        <span>People and companies are made up</span>
      </figcaption>
      <Turn who="You">Find 20 heads of growth at Series A fintechs in Spain and verify their emails.</Turn>
      <Turn who="Meerko">
        <p>Found 20 people. Verified 17 work emails.</p>
        <table className="mt-2 w-full text-left text-[14px]">
          <thead className="sr-only">
            <tr>
              <th>Name</th>
              <th>Title</th>
              <th>Company</th>
              <th>Email</th>
            </tr>
          </thead>
          <tbody>
            {people.map(([name, title, company, verified]) => (
              <tr key={name} className="border-t border-(--line)">
                <td className="py-2 pr-2 font-medium">{name}</td>
                <td className="hidden py-2 pr-2 text-[#16161a]/65 xl:table-cell">{title}</td>
                <td className="py-2 pr-2 text-[#16161a]/65">{company}</td>
                <td className={`py-2 text-right whitespace-nowrap ${verified ? "text-[#0b7a63]" : "text-[#16161a]/60"}`}>
                  {verified && <Check aria-hidden className="mr-1 inline size-3.5" />}
                  {verified ? "verified" : "not found, free"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Turn>
      <Turn who="Claude">
        <p className="text-[#16161a]/65">Drafted 3 emails for each. The first one to Lucía:</p>
        <p className="mt-2 border-l-2 border-(--accent) pl-3">Hi Lucía, Ledgr has two growth roles open. While you hire, who is keeping outbound moving? Worth a 15-minute call this week?</p>
      </Turn>
      <div className="flex items-center justify-between gap-4 border-t border-(--line) bg-(--accent-soft) px-4 py-3 text-[15px]">
        <span>Waiting for your OK</span>
        <span className="rounded-[6px] bg-[#16161a] px-3.5 py-1.5 text-[14px] font-semibold text-white">Approve</span>
      </div>
    </figure>
  );
}

// ------------------------------------------------------------------ three steps and the prompts

const steps: [title: string, text: string][] = [
  ["Connect", "Open Meerko's listing in Claude or ChatGPT and sign in with Google. That makes your account. There's nothing to install."],
  ["Ask", "Say who you want to reach. Meerko finds the people and puts them in a table with verified work emails."],
  ["Approve", "Your AI writes the emails and they wait in Meerko. Read them, approve them, and they go out from your mailbox."],
];

const prompts: { name: string; text: string }[] = [
  { name: "Start", text: FIND_FIRST_CUSTOMERS_PROMPT },
  { name: "Find leads", text: "Find 30 heads of sales at B2B SaaS companies in Germany with 50 to 200 employees, and verify their work emails." },
  { name: "Write", text: "Write a 3-step sequence for that table, a follow-up after 3 days and a last one after 7. Show me a preview and don't start it." },
  { name: "Reply", text: "Go through this week's replies, label each one, and draft answers for the people who are interested." },
  { name: "Check in", text: "Who replied this week, who booked a meeting, and what's waiting on me?" },
];

function Steps() {
  return (
    // #product: the other marketing pages' nav links here.
    <section id="product" aria-labelledby="steps-title" className={`${wrap} scroll-mt-10 py-16 lg:py-24`}>
      <h2 id="steps-title" className={h2}>
        You ask. It does the digging.
      </h2>
      <div className="mt-10 border border-(--line) lg:mt-12">
        <ol className="grid divide-(--line) max-lg:divide-y lg:grid-cols-3 lg:divide-x">
          {steps.map(([title, copy], i) => (
            <li key={title} className="flex flex-col gap-3 p-6 lg:p-8">
              <span className={`${mono} text-[#16161a]/65`}>STEP {i + 1}</span>
              <h3 className={h3}>{title}</h3>
              <p className={text}>{copy}</p>
            </li>
          ))}
        </ol>
        <div className="border-t border-(--line) bg-(--paper) px-6 py-4 lg:px-8">
          <h3 className={`${mono} text-[#16161a]/65`}>PROMPTS TO COPY</h3>
        </div>
        <ul>
          {prompts.map(({ name, text: prompt }, i) => (
            <li key={name} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 border-t border-(--line) px-6 py-4 lg:grid-cols-[130px_1fr_auto] lg:px-8">
              <span className="text-[16px] font-semibold">{name}</span>
              <p className="text-[16px] leading-[1.5] text-[#16161a]/80 max-lg:order-last max-lg:col-span-2">{prompt}</p>
              <CopyPrompt text={prompt} index={i} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ figures

const figures: { title: string; text: string; figure: React.ReactNode }[] = [
  {
    title: "It sits between your AI and your mailbox.",
    text: `Claude or ChatGPT does the talking. Meerko gives it ${toolCount} tools for the rest: finding people, verifying emails, running sequences and reading replies.`,
    figure: <StackFigure />,
  },
  {
    title: "Emails leave from your address.",
    text: "Connect Gmail or Outlook once and set a daily limit. Replies land in the inbox you already read, and sending never costs a credit.",
    figure: <MailboxFigure />,
  },
  {
    title: "The switch stays in your hand.",
    text: "Sequence emails wait in Meerko until you approve them. When someone answers, the follow-ups stop and your AI drafts a reply, which you can also approve in Slack.",
    figure: <SwitchFigure />,
  },
];

function Figures() {
  return (
    <section aria-labelledby="figures-title" className="border-y border-(--line) bg-(--paper) py-16 lg:py-24">
      <div className={wrap}>
        <h2 id="figures-title" className={h2}>
          How it&apos;s put together.
        </h2>
        <ol className="mt-8 flex flex-col gap-16 lg:mt-4 lg:gap-4">
          {figures.map(({ title, text: copy, figure }, i) => (
            <li key={title} className="grid items-center gap-6 lg:grid-cols-12">
              <div className={`relative aspect-[5/4] lg:col-span-7 lg:aspect-[7/5] ${i % 2 ? "" : "lg:order-last"}`}>
                <span aria-hidden className={`${css.sheet} absolute inset-0`} />
                {figure}
              </div>
              <div className={`flex flex-col gap-4 lg:col-span-5 ${i % 2 ? "lg:pl-8" : "lg:pr-8"}`}>
                <span className="w-fit rounded-[3px] border border-(--line) bg-white px-2 py-0.5 font-mono text-[12px]">FIG.{i + 1}</span>
                <h3 className="font-display text-[28px] leading-[1.1] font-bold tracking-[-0.01em] text-balance sm:text-[34px]">{title}</h3>
                <p className={text}>{copy}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ pricing

function PlanRow({ name, price, per, sub, features, cta, href, children }: typeof freePlan & { children?: React.ReactNode }) {
  return (
    <div className="grid gap-6 border-t border-[#16161a] py-8 md:grid-cols-[210px_1fr] lg:grid-cols-[250px_1fr_auto] lg:gap-10">
      <div>
        <h3 className={h3}>{name}</h3>
        <p className="mt-2 flex items-baseline gap-2">
          <span className="font-display text-[52px] leading-none font-bold">{price}</span>
          <span className="text-[15px] text-[#16161a]/65">{per}</span>
        </p>
      </div>
      <div className="flex flex-col gap-3">
        <p className="text-[18px] font-semibold">{sub}</p>
        <p className={text}>{features.join(". ")}.</p>
        {children}
      </div>
      <a href={href} className="inline-flex h-12 w-fit items-center rounded-[6px] border border-[#16161a] px-5 text-[16px] font-semibold transition hover:bg-[#16161a] hover:text-white md:col-start-2 lg:col-start-auto lg:min-w-[130px] lg:justify-center">
        {cta}
      </a>
    </div>
  );
}

const costs: [number, string][] = [
  [creditCosts.foundEmail, "a work email found"],
  [creditCosts.lead, "a lead from search"],
  [creditCosts.verification, "an email verified"],
  [creditCosts.sending, "sending, replies and drafts"],
];

function Pricing() {
  const offerOpen = Date.now() < Date.parse(foundingOffer.endsAt);
  return (
    <section id="pricing" aria-labelledby="pricing-title" className={`${wrap} scroll-mt-10 py-16 lg:py-24`}>
      <div className="mb-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 lg:mb-12">
        <h2 id="pricing-title" className={h2}>
          You pay for data. That&apos;s it.
        </h2>
        <a href={site.pricingUrl} className={`${link} text-[16px]`}>
          Full pricing
        </a>
      </div>
      <PlanRow {...freePlan} />
      <PlanRow {...proPlan} price={`$${proPrices.month}`} per="a month">
        <p className={text}>
          Or ${proPrices.year} a year, about ${Math.round(proPrices.year / 12)} a month.
        </p>
        {offerOpen && (
          <p className="w-fit rounded-[6px] bg-(--accent-soft) px-4 py-3 text-[16px] leading-[1.5]">
            <strong className="font-semibold">Founding offer:</strong> {foundingOffer.percentOff}% off your first year of yearly Pro, ${foundingFirstYear}. For the first {foundingOffer.places} customers, until {foundingOffer.until}.
          </p>
        )}
      </PlanRow>
      <div className="border-t border-[#16161a] pt-8">
        <h3 className={`${mono} text-[#16161a]/65`}>WHAT IT COSTS, IN CREDITS</h3>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
          {costs.map(([n, what]) => (
            <div key={what} className="flex items-baseline gap-3">
              <dd className="font-display text-[28px] leading-none font-bold">{n}</dd>
              <dt className="order-last text-[16px] leading-[1.4] text-[#16161a]/70">{what}</dt>
            </div>
          ))}
        </dl>
        <p className={`${text} mt-6`}>
          Misses are free. {creditPack.credits.toLocaleString("en-US")} more credits cost ${creditPack.price}. Host Meerko yourself and it&apos;s free, with your own provider keys.
        </p>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ works with

const worksWith: [name: string, src: string, href: string][] = [
  ["Claude", logo.claude, "/claude"],
  ["ChatGPT", logo.chatgpt, "/chatgpt"],
  ["Perplexity", logo.perplexity, "/perplexity"],
  ["Cursor", logo.cursor, "/cursor"],
  ["Gemini", logo.gemini, "/gemini"],
  ["Gmail", logo.gmail, "/integrations/gmail"],
  ["Outlook", logo.outlook, "/integrations/outlook"],
  ["Slack", logo.slack, "/docs/slack"],
];

function WorksWith() {
  return (
    <section aria-labelledby="works-title" className="border-y border-(--line)">
      <div className={`${wrap} flex flex-wrap items-center gap-x-7 gap-y-4 py-7 lg:justify-between lg:gap-x-4`}>
        <h2 id="works-title" className={`${mono} text-[#16161a]/65 max-sm:w-full`}>
          WORKS WITH
        </h2>
        {worksWith.map(([name, src, href]) => (
          <a key={name} href={href} className="flex items-center gap-2 text-[16px] underline-offset-4 hover:underline lg:text-[15px] xl:text-[16px]">
            <Logo src={src} size={20} />
            {name}
          </a>
        ))}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ questions, closing

const faq: [question: string, answer: string][] = [
  ["Do I need to set anything up?", "No install. Open Meerko's listing in Claude, ChatGPT or Perplexity, click connect and sign in with Google. Your account is made on the way."],
  ["Does it email people without asking?", "No. By default every sequence email and reply draft waits until you approve it in Meerko, and reply drafts can be approved in Slack too. You can switch either to sending on its own later."],
  ["What uses credits?", "Only data: lead search, and finding and verifying contact details. Sending, reply detection and drafts never cost credits, and misses are free."],
  ["Can I run it myself?", "Yes. Meerko is open source under AGPL-3.0. Self-host the whole stack for free with your own provider keys."],
];

function Faq() {
  return (
    <section aria-labelledby="faq-title" className={`${wrap} grid gap-8 py-16 lg:grid-cols-[1fr_2fr] lg:gap-12 lg:py-24`}>
      <h2 id="faq-title" className={h2}>
        Short answers.
      </h2>
      <dl className="divide-y divide-(--line) border-y border-(--line)">
        {faq.map(([q, a]) => (
          <div key={q} className="flex flex-col gap-2 py-6">
            <dt className="text-[18px] font-semibold">{q}</dt>
            <dd className={text}>{a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Closing() {
  return (
    <section aria-labelledby="start-title" className="overflow-hidden bg-(--accent)">
      <div className={`${wrap} grid items-center gap-6 py-16 lg:grid-cols-2 lg:gap-12 lg:py-20`}>
        <div>
          <h2 id="start-title" className="font-display text-[42px] leading-[1] font-bold tracking-[-0.015em] sm:text-[60px]">
            Put a meerkat on the lookout.
          </h2>
          <p className="mt-5 text-[18px] leading-[1.55]">Tell it your website and see who it finds. The first {FREE_CREDITS} credits are free.</p>
          <div className="mt-8 max-w-[500px]">
            <SiteForm />
          </div>
          <p className="mt-4 text-[16px]">
            Or{" "}
            <ListingLink client="claude" location="home" className="font-semibold underline underline-offset-4">
              connect Claude to Meerko
            </ListingLink>
            .
          </p>
        </div>
        <div className="relative aspect-[5/4] w-full max-lg:mx-auto max-lg:max-w-[460px]">
          <MailboxFigure />
        </div>
      </div>
    </section>
  );
}

// The site's own footer, with this page's accent in place of the lime.
const footerColors = { "--color-lk-lime": "var(--accent)" } as React.CSSProperties;

export function HomeLanding() {
  return (
    <div className={css.page}>
      <Nav />
      <main>
        <Hero />
        <Steps />
        <Figures />
        <Pricing />
        <WorksWith />
        <Faq />
        <Closing />
      </main>
      <div style={footerColors}>
        <LkLandscapeFooter />
      </div>
    </div>
  );
}
