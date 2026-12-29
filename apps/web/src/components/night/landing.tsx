import { ArrowUpRight, Check, ChevronRight } from "lucide-react";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/meerko";
import { FREE_CREDITS, creditCosts, creditPack, foundingFirstYear, foundingOffer, freePlan, proPlan, proPrices } from "@/lib/pricing";
import { site } from "@/lib/site";
import { CookieSettingsButton } from "../analytics/cookie-banner";
import { ListingLink } from "../analytics/listing-link";
import { ANTWORK_URL } from "../lookout/kit";
import { LogoMark } from "../ui/brand";
import { CopyPrompt } from "./copy-prompt";
import { PictureFigure, StackFigure } from "./figures";

// The home page, from the .pen design "Round 4 · E Night shift" with the hero "E1 One prompt".
// One main action, "Connect Claude to Meerko", and the first prompt to paste after it.

// The same prompts as /claude (lib/assistant-pages.ts), in the order someone would paste them.
const prompts = [
  { tag: "Start here", text: "Read our website and set our ideal customer profile from it." },
  { tag: "Find leads", text: "Find 30 heads of sales at B2B SaaS companies in Germany with 50 to 200 employees, and verify their work emails." },
  { tag: "Draft a sequence", text: "Write a 3-step sequence for that table, a follow-up after 3 days and a last one after 7. Show me a preview and don't start it." },
];
const firstPrompt = prompts[0]!.text;

const wrap = "mx-auto w-full max-w-[1148px] px-5 sm:px-6";
const section = `${wrap} pt-24 lg:pt-40`;
const mono = "font-mono text-[13px] leading-[1.6] text-ns-dim sm:text-[14px]";
const card = "rounded-[14px] border border-ns-line bg-ns-card";
const quiet = "text-[16px] text-ns-muted underline-offset-4 transition hover:text-ns-fg hover:underline";

/** A white line, then a grey one. */
function TwoTone({ id, children, second, className = "" }: { id: string; children: React.ReactNode; second: React.ReactNode; className?: string }) {
  return (
    <h2 id={id} className={`text-[30px] leading-[1.2] font-semibold tracking-[-0.4px] text-balance text-ns-fg sm:text-[36px] ${className}`}>
      {children} <span className="block text-ns-dim">{second}</span>
    </h2>
  );
}

function ConnectClaude() {
  return (
    <ListingLink
      client="claude"
      location="home"
      className="inline-flex min-h-14 w-full items-center justify-center gap-2.5 rounded-[10px] bg-ns-fg px-[22px] text-[17px] font-semibold text-ns-bg transition hover:bg-white sm:w-auto"
    >
      Connect Claude to Meerko
      <ArrowUpRight aria-hidden className="size-[18px]" />
    </ListingLink>
  );
}

function ConnectChatGpt({ children }: { children: React.ReactNode }) {
  return (
    <ListingLink client="chatgpt" location="home" className={`${quiet} inline-flex min-h-8 items-center`}>
      {children}
    </ListingLink>
  );
}

// ------------------------------------------------------------------ nav + hero

async function Nav() {
  // A saved session means signed in; /app re-checks it.
  const signedIn = !!(await cookies()).get(SESSION_COOKIE)?.value;
  const link = "transition hover:text-ns-fg";
  return (
    <header className="fixed inset-x-0 top-3 z-40 px-3 sm:top-[18px] sm:px-6">
      <div className="mx-auto flex h-14 max-w-[1100px] items-center justify-between rounded-[14px] border border-ns-line bg-ns-card/85 px-4 backdrop-blur-md sm:h-[62px] sm:px-[22px]">
        <a href="/" aria-label="Meerko home" className="flex items-center gap-2.5">
          <LogoMark size={28} />
          <span className="text-[17px] font-semibold text-ns-fg">Meerko</span>
        </a>
        <nav aria-label="Main" className="flex items-center gap-7 text-[16px] text-ns-muted">
          <a href={site.pricingUrl} className={`${link} hidden sm:inline`}>
            Pricing
          </a>
          <a href={site.docsUrl} className={`${link} hidden sm:inline`}>
            Docs
          </a>
          <a href={signedIn ? "/app" : site.signupUrl} className={`${link} text-ns-fg`}>
            {signedIn ? "Open app" : "Sign in"}
          </a>
        </nav>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className={`${wrap} flex min-h-[min(100svh,900px)] flex-col items-center justify-center pt-28 pb-16 text-center`}>
      <h1 className="text-[42px] leading-[1.06] font-semibold tracking-[-1.3px] text-balance text-ns-fg sm:text-[60px] lg:text-[76px] lg:tracking-[-2.4px]">
        Cold email from your AI.
      </h1>
      <p className="mt-5 max-w-[640px] text-[18px] leading-[1.55] text-ns-muted sm:text-[21px] lg:mt-6">Find leads, verify emails, send. You approve each one.</p>
      <div className="mt-8 flex w-full flex-col items-center gap-3 lg:mt-[38px]">
        <ConnectClaude />
        <ConnectChatGpt>or connect ChatGPT →</ConnectChatGpt>
      </div>
      {/* Label and button share the first row on a phone; from `md` everything is one line. */}
      <div className="mt-5 grid w-full max-w-[420px] grid-cols-[1fr_auto] items-center gap-x-3.5 gap-y-2 rounded-[10px] border border-ns-line bg-ns-card px-3.5 py-3 text-left font-mono md:flex md:w-auto md:max-w-none md:py-2 md:pr-2.5 md:pl-[18px]">
        <span className="text-[13px] text-ns-dim">then paste</span>
        <span className="order-last col-span-2 text-[15px] leading-[1.55] text-ns-fg md:order-none">{firstPrompt}</span>
        <CopyPrompt text={firstPrompt} index={0} />
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ product window

const leads: [name: string, title: string, company: string, verified: boolean][] = [
  ["Lucía M.", "Head of Growth", "Ledgr", true],
  ["Pau R.", "Growth Lead", "Tallyo", true],
  ["Ana L.", "VP Growth", "Fondo", true],
  ["Irene P.", "Growth Manager", "Bancal", false],
];

function ProductWindow() {
  const th = "py-2.5 pr-3 font-normal first:pl-3.5";
  const td = "py-3 pr-3 first:pl-3.5";
  return (
    <figure className={`${wrap} flex flex-col items-center gap-4 pt-6`}>
      <div className="w-full overflow-hidden rounded-2xl border border-ns-line bg-ns-card shadow-[0_0_120px_rgb(244_180_0/0.22)]">
        <div className="relative flex h-11 items-center justify-center border-b border-ns-line font-mono text-[13px] text-ns-muted">
          <span aria-hidden className="absolute left-4 flex gap-[7px]">
            {[0, 1, 2].map((i) => (
              <span key={i} className="size-[11px] rounded-full bg-[#2c3036]" />
            ))}
          </span>
          Claude · Meerko connected
        </div>
        <div className="grid lg:grid-cols-[400px_1fr]">
          <div className="flex flex-col gap-3 border-b border-ns-line p-4 sm:p-5 lg:border-r lg:border-b-0">
            <h2 className="font-mono text-[13px] tracking-[0.5px] text-ns-dim">First prompts</h2>
            {prompts.map(({ tag, text }, i) => (
              <div key={tag} className={`flex flex-col gap-2 rounded-[10px] border px-3.5 py-3 font-mono ${i === 1 ? "border-[#3a3f46] bg-ns-raised" : "border-ns-line"}`}>
                <div className="flex items-center justify-between gap-3">
                  <span className={`text-[13px] ${i === 1 ? "text-ws-acc" : "text-ns-muted"}`}>{tag}</span>
                  <CopyPrompt text={text} index={i} />
                </div>
                <p className="text-[14.5px] leading-[1.55] text-ns-fg">{text}</p>
              </div>
            ))}
          </div>
          <div className="flex min-w-0 flex-col gap-4 p-4 sm:p-6">
            <p className="flex items-start gap-2.5 rounded-[10px] border border-ns-line bg-ns-raised px-3.5 py-3 font-mono text-[14.5px] leading-[1.55] text-ns-fg">
              <ChevronRight aria-hidden className="mt-[3px] size-4 shrink-0 text-ws-acc" />
              Find 20 heads of growth at Series A fintechs in Spain and verify their emails.
            </p>
            {["Meerko found 20 people", "Meerko verified 17 work emails"].map((line) => (
              <p key={line} className="flex items-center gap-2.5 text-[16px] text-ns-muted">
                <Check aria-hidden className="size-4 shrink-0 text-signal" />
                {line}
              </p>
            ))}
            <div className="overflow-hidden rounded-[10px] border border-ns-line">
              <table className="w-full text-left text-[15px] text-ns-muted sm:text-[16px]">
                <thead className="bg-ns-bg font-mono text-[13px] text-ns-dim">
                  <tr>
                    <th className={th}>Name</th>
                    <th className={`${th} hidden sm:table-cell`}>Title</th>
                    <th className={th}>Company</th>
                    <th className={th}>Email</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map(([name, title, company, verified]) => (
                    <tr key={name} className="border-t border-ns-line">
                      <td className={`${td} text-ns-fg`}>{name}</td>
                      <td className={`${td} hidden sm:table-cell`}>{title}</td>
                      <td className={td}>{company}</td>
                      <td className={`${td} font-mono text-[14px] ${verified ? "text-signal" : "text-ns-dim"}`}>
                        <span aria-hidden className="mr-1.5 inline-block size-[7px] rounded-full bg-current align-[1px]" />
                        {verified ? "verified" : "miss"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="flex flex-wrap justify-between gap-x-4 font-mono text-[13px] leading-[1.6] text-ns-dim">
              <span>Fintech growth, Spain · 20 rows</span>
              <span>Misses are free</span>
            </p>
          </div>
        </div>
      </div>
      <figcaption className={mono}>Example run. Names are illustrative.</figcaption>
    </figure>
  );
}

// ------------------------------------------------------------------ how it works

const steps: [title: string, text: string][] = [
  ["Connect", "Open Meerko's listing in Claude or ChatGPT and sign in with Google. No install."],
  ["Ask", "Paste a first prompt. Meerko finds the people and verifies their work emails into a table."],
  ["Approve", "Your agent drafts each email and reply. They wait in Meerko until you approve them."],
];

function HowItWorks() {
  return (
    // #product: the other marketing pages' nav links here.
    <section id="product" aria-labelledby="how-title" className={`${section} flex flex-col gap-10 lg:gap-12`}>
      <TwoTone id="how-title" second="Meerko does the lookup. You keep the send button.">
        Ask in plain words.
      </TwoTone>
      <ol className="grid gap-4 lg:grid-cols-3">
        {steps.map(([title, text], i) => (
          <li key={title} className={`${card} flex flex-col gap-3 p-[26px]`}>
            <span className="font-mono text-[14px] text-ws-acc">0{i + 1}</span>
            <h3 className="text-[22px] font-semibold text-ns-fg">{title}</h3>
            <p className="text-[17px] leading-[1.6] text-ns-muted">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ------------------------------------------------------------------ blueprint grid

function TextCell({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col justify-end gap-2.5 bg-ns-cell p-7 ${className}`}>
      <h3 className="text-[20px] font-semibold text-ns-fg">{title}</h3>
      <p className="text-[17px] leading-[1.6] text-ns-muted">{children}</p>
    </div>
  );
}

function Blueprint() {
  return (
    <section aria-labelledby="blueprint-title" className={`${section} flex flex-col items-center gap-6`}>
      {/* The hairlines are the grid's own background showing through 1px gaps. */}
      <div className="grid w-full gap-px border border-ns-line bg-ns-line lg:grid-cols-3 [&>*]:bg-ns-cell">
        <div className="flex flex-col justify-between gap-8 px-7 py-9">
          <div className="flex flex-col gap-[18px]">
            <h2 id="blueprint-title" className="text-[34px] leading-[1.15] tracking-[-0.8px] text-ns-fg lg:text-[38px]">
              Built so the send button stays yours.
            </h2>
            <p className="text-[17px] leading-[1.6] text-ns-muted">Your AI asks. Meerko finds, verifies and drafts. Nothing reaches a lead until you say yes.</p>
          </div>
          <a href={site.docsUrl} className="flex w-fit items-center gap-1.5 text-[16px] font-medium text-ns-fg underline-offset-4 hover:underline">
            Read the docs
            <ArrowUpRight aria-hidden className="size-[15px]" />
          </a>
        </div>
        <div className="lg:col-span-2">
          <StackFigure />
        </div>
        <PictureFigure n={2} className="aspect-[733/400] lg:col-span-2 lg:aspect-auto lg:min-h-[340px]" />
        <TextCell title="Sends from your mailbox">Gmail or Outlook, connected once. Replies come back to the inbox you already read.</TextCell>
        <TextCell title="Approve every send" className="lg:min-h-[300px]">
          Emails and replies wait for your OK. Reply drafts can come to you in Slack.
        </TextCell>
        <PictureFigure n={3} className="aspect-[367/300] lg:aspect-auto" />
        <TextCell title="Stops on reply">When a lead answers, their sequence ends on its own.</TextCell>
      </div>
      <ListingLink client="claude" location="home" className="inline-flex min-h-8 items-center gap-1.5 text-[16px] font-medium text-ns-fg underline-offset-4 hover:underline">
        Connect Claude to Meerko
        <ArrowUpRight aria-hidden className="size-[15px]" />
      </ListingLink>
    </section>
  );
}

// ------------------------------------------------------------------ pricing

function Plan({ name, price, per, sub, features, pro = false, children }: { name: string; price: string; per: string; sub: string; features: string[]; pro?: boolean; children?: React.ReactNode }) {
  return (
    <div className={`${card} flex flex-col gap-[22px] p-6 sm:p-8 ${pro ? "border-ws-acc" : ""}`}>
      <div className="flex min-h-[26px] items-center justify-between">
        <h3 className={`font-mono text-[14px] tracking-[1.2px] uppercase ${pro ? "text-ws-acc" : "text-ns-muted"}`}>{name}</h3>
        {pro && <span className="rounded-full border border-ns-line px-2.5 py-1 font-mono text-[12px] tracking-[0.6px] text-ns-muted uppercase">{proPlan.badge}</span>}
      </div>
      <p className="flex items-end gap-2.5">
        <span className="text-[52px] leading-none font-semibold tracking-[-2px] text-ns-fg">{price}</span>
        <span className="pb-1 font-mono text-[13px] tracking-[0.6px] text-ns-dim uppercase">{per}</span>
      </p>
      <p className="text-[17px] font-medium text-ns-fg">{sub}</p>
      {pro && (
        <p className="text-[16px] text-ns-dim">
          Or ${proPrices.year} a year, about ${Math.round(proPrices.year / 12)} a month
        </p>
      )}
      <ul className="flex flex-col gap-[11px]">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2.5 text-[16px] leading-[1.5] text-ns-muted">
            <Check aria-hidden className={`mt-1 size-4 shrink-0 ${pro ? "text-ws-acc" : "text-ns-dim"}`} />
            {f}
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}

const creditLines = [
  `${creditCosts.foundEmail} credits per found work email, misses free`,
  `${creditCosts.lead} per lead or verification`,
  `${creditCosts.sending} for sending, replies and drafts`,
  `Packs of ${creditPack.credits.toLocaleString("en-US")} credits for $${creditPack.price}, never expire`,
  "Self-host free under AGPL-3.0",
];

function Pricing() {
  const offerOpen = Date.now() < Date.parse(foundingOffer.endsAt);
  return (
    <section id="pricing" aria-labelledby="pricing-title" className={`${section} flex flex-col gap-10 lg:gap-14`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <TwoTone id="pricing-title" second="Pay for data, not seats.">
          Start free.
        </TwoTone>
        <a href={site.pricingUrl} className={quiet}>
          See full pricing →
        </a>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Plan {...freePlan} />
        <Plan name={proPlan.name} price={`$${proPrices.month}`} per="/ month" sub={proPlan.sub} features={proPlan.features} pro>
          {offerOpen && (
            <div className="flex flex-col gap-1.5 rounded-[10px] border border-ws-acc/35 bg-ws-acc/10 px-4 py-3.5">
              <h4 className="font-mono text-[12px] tracking-[1.2px] text-ws-acc uppercase">Founding offer</h4>
              <p className="text-[15px] leading-[1.5] text-ns-fg">
                {foundingOffer.percentOff}% off your first year of yearly Pro: ${foundingFirstYear}. First {foundingOffer.places} customers, until {foundingOffer.until}.
              </p>
            </div>
          )}
        </Plan>
      </div>
      <ul className={`${mono} flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:justify-center lg:gap-x-10`}>
        {creditLines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <div className="flex flex-col items-center gap-3">
        <ConnectClaude />
        <ConnectChatGpt>Or connect ChatGPT</ConnectChatGpt>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ faq, closing, footer

/** Also the page's FAQPage markup (app/page.tsx), so it must stay the text people see. */
export const homeFaq: [question: string, answer: string][] = [
  ["Do I need to set anything up?", "No install. Open Meerko's listing in Claude, ChatGPT or Perplexity, click connect and sign in with Google. Your account is made on the way."],
  [
    "Does it email people without asking?",
    "No. By default every sequence email and reply draft waits until you approve it in Meerko, and reply drafts can be approved in Slack too. You can switch either to sending on its own later.",
  ],
  [
    "What uses credits?",
    `Only data: lead search, and finding and verifying contact details. Sending, reply detection and drafts never cost credits, and misses are free. You start with ${FREE_CREDITS} credits.`,
  ],
  ["Can I run it myself?", "Yes. Meerko is open source under AGPL-3.0. Self-host the whole stack for free with your own provider keys."],
];

function Faq() {
  return (
    <section aria-labelledby="faq-title" className={`${section} grid gap-6 lg:grid-cols-[320px_1fr] lg:gap-16`}>
      <TwoTone id="faq-title" second="Short answers.">
        Questions.
      </TwoTone>
      <dl>
        {homeFaq.map(([q, a]) => (
          <div key={q} className="flex flex-col gap-2 border-b border-ns-line py-[22px]">
            <dt className="text-[19px] leading-[1.5] font-semibold text-ns-fg">{q}</dt>
            <dd className="max-w-[640px] text-[17px] leading-[1.6] text-ns-muted">{a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const alsoWorksWith: [string, string][] = [
  ["Cursor", "/cursor"],
  ["Grok", "/grok"],
  ["Gemini", "/gemini"],
  ["Antigravity", "/antigravity"],
];

function Closing() {
  const link = "underline-offset-4 hover:text-ns-fg hover:underline";
  return (
    <section aria-labelledby="start-title" className={`${wrap} flex flex-col items-center gap-7 pt-28 pb-24 text-center lg:pt-[180px] lg:pb-[140px]`}>
      <TwoTone id="start-title" second="Connect, paste, approve." className="max-sm:text-[28px] sm:text-[40px]">
        Start with one prompt.
      </TwoTone>
      <div className="flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row sm:gap-6">
        <ConnectClaude />
        <ConnectChatGpt>or connect ChatGPT →</ConnectChatGpt>
      </div>
      <p className={mono}>
        Also works with{" "}
        {alsoWorksWith.map(([name, href], i) => (
          <span key={name}>
            {i > 0 && ", "}
            <a href={href} className={link}>
              {name}
            </a>
          </span>
        ))}{" "}
        and{" "}
        <a href="/docs/mcp-clients" className={link}>
          any MCP client
        </a>
      </p>
    </section>
  );
}

const footerLinks: [string, string][] = [
  ["Docs", site.docsUrl],
  ["Guides", "/guides"],
  ["Pricing", site.pricingUrl],
  ["Claude", "/claude"],
  ["ChatGPT", "/chatgpt"],
  ["Perplexity", "/perplexity"],
  ["Mistral", "/mistral"],
  ["Integrations", "/integrations"],
  ["Alternatives", "/alternatives"],
  ["GitHub", site.githubUrl],
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
];

function Footer() {
  return (
    <footer className="border-t border-ns-line">
      <div className={`${wrap} flex flex-col gap-5 py-7 text-[15px] text-ns-dim lg:flex-row lg:justify-between lg:gap-12`}>
        <p className="shrink-0 leading-[1.7]">
          Meerko · AGPL-3.0
          <br />
          Made by the{" "}
          <a href={ANTWORK_URL} className="underline decoration-ns-line underline-offset-4 hover:text-ns-fg">
            Antwork
          </a>{" "}
          team
          <br />© {new Date().getFullYear()} Polynode Technologies S.L.
        </p>
        <nav aria-label="Footer" className="flex max-w-[640px] flex-wrap items-center gap-x-6 gap-y-2.5 lg:justify-end">
          {footerLinks.map(([name, href]) => (
            <a key={name} href={href} className="hover:text-ns-fg">
              {name}
            </a>
          ))}
          <CookieSettingsButton className="hover:text-ns-fg" />
        </nav>
      </div>
    </footer>
  );
}

export function NightLanding() {
  return (
    <div className="bg-ns-bg text-ns-fg">
      <Nav />
      <main>
        <Hero />
        <ProductWindow />
        <HowItWorks />
        <Blueprint />
        <Pricing />
        <Faq />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}
