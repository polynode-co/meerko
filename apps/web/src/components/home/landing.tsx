import { ArrowLeft, ArrowRight, ArrowUpRight, Check, CornerDownLeft, EllipsisVertical, House, Inbox, Layers, Lock, MessageCircle, MousePointer2, RotateCw, Send, SlidersHorizontal, Star, UserSearch } from "lucide-react";
import { DM_Mono, Fustat } from "next/font/google";
import { cookies } from "next/headers";
import Image from "next/image";
import { FIND_FIRST_CUSTOMERS_PROMPT } from "@meerko/sdk/first-prompts";
import { toolCount } from "@/lib/assistant-kit";
import { SESSION_COOKIE } from "@/lib/meerko";
import { FREE_CREDITS, foundingOffer } from "@/lib/pricing";
import { site } from "@/lib/site";
import { ListingLink } from "../analytics/listing-link";
import { LkLandscapeFooter } from "../lookout/kit";
import { LogoMark } from "../ui/brand";
import { CopyPrompt } from "./copy-prompt";
import { MailboxFigure, SequenceFigure, StackFigure, SwitchFigure } from "./figures";
import css from "./home.module.css";
import { Badge, Cubes, Head, Rule, Tag, Ticks, blackButton, body, h2, h3, section, sub } from "./parts";
import { Plans } from "./plans";
import { SiteForm } from "./site-form";
import { StepMenu } from "./step-menu";

// The home page, built to the layout of the .pen node s2aYdg (1710 wide): its sections, order and measurements, with
// Meerko's own copy, colours, drawings and logos. The accent is one variable, in home.module.css.

const fustat = Fustat({ subsets: ["latin"], variable: "--font-fustat" });
const dmMono = DM_Mono({ subsets: ["latin"], variable: "--font-dm-mono", weight: ["400"] });

const logo = {
  claude: "/logos/agents/claude.svg",
  chatgpt: "/logos/agents/openai.svg",
  perplexity: "/logos/agents/perplexity.svg",
  cursor: "/logos/agents/cursor.svg",
  gemini: "/logos/agents/gemini.svg",
  gmail: "/logos/integrations/gmail.png",
  outlook: "/logos/integrations/outlook.png",
  slack: "/logos/integrations/slack.png",
  icypeas: "/logos/integrations/icypeas.png",
  firecrawl: "/logos/integrations/firecrawl.png",
};

function Logo({ src, size, className = "" }: { src: string; size: number; className?: string }) {
  return <Image src={src} alt="" width={size} height={size} className={`shrink-0 object-contain ${className}`} style={{ width: size, height: size }} />;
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
    <header className="fixed inset-x-0 top-0 z-40 h-[68px] border-b border-black/12 bg-white/86 backdrop-blur-lg lg:h-[90px]">
      <div className="flex h-full items-center justify-between px-5 sm:px-8">
        <a href="/" aria-label="Meerko home" className="flex items-center gap-2 lg:pl-6 xl:w-[351px]">
          <LogoMark size={32} />
          <span className="text-[26px] leading-none tracking-[-1px]">meerko</span>
        </a>
        <nav aria-label="Main" className="hidden items-center gap-6 lg:flex">
          {navLinks.map(([name, href]) => (
            <a key={name} href={href} className="text-[15px] tracking-[-0.1px] text-[#0a0a0a]/65 transition hover:text-[#0a0a0a]">
              {name}
            </a>
          ))}
        </nav>
        <div className="flex items-center justify-end gap-3 text-[14px] tracking-[-0.1px] xl:w-[351px]">
          {!signedIn && (
            <a href={site.signupUrl} className="hidden px-1.5 whitespace-nowrap hover:underline sm:inline">
              Log in
            </a>
          )}
          <ListingLink client="claude" location="home" className="relative hidden h-[50px] items-center bg-[#f5f4f2]/35 px-3.5 whitespace-nowrap transition hover:bg-[#f5f4f2] sm:flex lg:hidden xl:flex">
            <Ticks className="border-(--accent-line)" />
            Connect Claude
          </ListingLink>
          <a href={signedIn ? "/app" : site.signupUrl} className="group relative flex h-11 items-center gap-3 bg-[#f5f4f3] pr-4 pl-[5px] text-[16px] whitespace-nowrap transition hover:bg-[#ebeae8] lg:h-[50px] lg:text-[17px]">
            <Ticks />
            <span className="relative grid size-[34px] place-items-center bg-(--accent) lg:size-10">
              <Ticks />
              <ArrowRight aria-hidden className="size-[18px] transition group-hover:translate-x-0.5" strokeWidth={1.75} />
            </span>
            {signedIn ? "Open app" : "Start free"}
          </a>
        </div>
      </div>
    </header>
  );
}

// ------------------------------------------------------------------ hero

function Hero() {
  return (
    <section className="relative px-5 pt-[116px] pb-10 lg:min-h-[648px] lg:pt-[174px] lg:pb-[22px]">
      <div aria-hidden className={`${css.heroGlow} absolute inset-0 overflow-hidden`}>
        <Cubes id="cubes-hero" className="[mask-image:linear-gradient(to_bottom,#000_40%,transparent)]" />
      </div>
      <div className="relative flex flex-col items-center gap-1">
        <a href={site.githubUrl} className={`${css.mono} relative inline-flex h-10 items-center gap-3 px-2.5 text-[12px] leading-[1.7] text-(--accent-ink) transition hover:text-[#0a0a0a]`}>
          <Ticks />
          <span aria-hidden className="grid size-5 place-items-center">
            <LogoMark size={20} />
          </span>
          Open source · AGPL-3.0
        </a>
        <div className="mt-5 flex w-full max-w-[787px] flex-col items-center gap-2.5 bg-white/40 p-2.5 text-center">
          <h1 className="text-[36px] leading-[1.12] tracking-[-1.8px] text-balance [word-spacing:2px] sm:text-[48px] sm:leading-[1.17] sm:tracking-[-2.8px]">
            Your AI finds your next customers and emails them from your inbox.
          </h1>
          <p className={`${sub} max-w-[602px]`}>Start with your site. Meerko finds the people you sell to, verifies their emails and holds every message until you approve it.</p>
        </div>
        <div className="relative mt-5 w-full max-w-[503px] p-4">
          <Ticks />
          <SiteForm />
        </div>
        <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row sm:gap-[33px]">
          <ListingLink client="claude" location="home" className="flex min-h-[55px] w-full items-center gap-3.5 rounded-[12px] border border-white bg-white/45 py-2 pr-4 pl-2 backdrop-blur-[5px] transition hover:bg-white sm:w-[303px]">
            <span className="grid size-[37px] shrink-0 place-items-center rounded-[10px] bg-white">
              <Logo src={logo.claude} size={22} />
            </span>
            <span className="flex flex-col gap-0.5 text-left">
              <span className="text-[15px] leading-[1.2] tracking-[-0.1px]">Connect Claude to Meerko</span>
              <span className="text-[12px] leading-[1.2] text-[#0a0a0a]/65">From the Claude directory</span>
            </span>
            <ArrowUpRight aria-hidden className="ml-auto size-4 shrink-0 text-[#0a0a0a]/60" strokeWidth={1.75} />
          </ListingLink>
          <ListingLink client="chatgpt" location="home" className={`${body} flex min-h-9 items-center gap-2 text-[#0a0a0a]/75 underline-offset-4 hover:text-[#0a0a0a] hover:underline sm:w-[197px]`}>
            <Logo src={logo.chatgpt} size={20} />
            or connect ChatGPT
          </ListingLink>
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ product window + logo wall

const people: [name: string, title: string, company: string, verified: boolean][] = [
  ["Lucía M.", "Head of Growth", "Ledgr", true],
  ["Pau R.", "Growth Lead", "Tallyo", true],
  ["Ana L.", "VP Growth", "Fondeo", true],
  ["Irene P.", "Growth Manager", "Bancal", false],
];

/** The email waiting for a yes: in the product window and beside the last step. A picture, not a control. */
function ApprovalCard({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-col gap-4 bg-white p-6 text-left shadow-[0_8px_60px_rgb(0_0_0/0.16)] ${className}`}>
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid size-11 place-items-center rounded-full bg-(--accent-soft) text-[16px] text-(--accent-ink)">
          LM
        </span>
        <div className="flex flex-col gap-1">
          <span className="text-[17px] leading-none tracking-[-0.2px]">Lucía M.</span>
          <span className="text-[13px] leading-none text-black/60">Head of Growth, Ledgr</span>
        </div>
        <span className="ml-auto text-[13px] text-black/60">Email 1 of 3</span>
      </div>
      <div className={`${css.inter} flex flex-col gap-2.5 bg-[#f3f2ef] p-3.5 text-[13.5px] leading-[1.5] tracking-[-0.1px]`}>
        <p>Hi Lucía,</p>
        <p>Ledgr has two growth roles open. While you hire, who is keeping outbound moving?</p>
        <p>Worth a 15-minute call this week?</p>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-[13px] text-black/60">Waiting for you</span>
        <span className="rounded-full bg-[#141414] px-3.5 py-1.5 text-[14px] text-white">Approve</span>
      </div>
    </div>
  );
}

function ProductWindow() {
  const icon = "size-4 text-[#444]";
  return (
    <figure className="relative w-full max-w-[980px]">
      <Ticks />
      <div aria-hidden className="flex flex-col gap-4 bg-[#fafafa] p-3 lg:h-[95px] lg:gap-6">
        <span className="flex gap-2.5">
          {["#ff5c5f", "#fac800", "#34c759"].map((c) => (
            <span key={c} className="size-3 rounded-full" style={{ background: c }} />
          ))}
        </span>
        <span className="flex items-center gap-4 lg:gap-[27px]">
          <span className="hidden gap-2.5 sm:flex">
            <ArrowLeft className={icon} strokeWidth={1.75} />
            <ArrowRight className={`${icon} opacity-40`} strokeWidth={1.75} />
            <RotateCw className={icon} strokeWidth={1.75} />
            <House className={icon} strokeWidth={1.75} />
          </span>
          <span className={`${css.inter} flex h-[33px] flex-1 items-center gap-6 rounded-[15px] border border-black/12 bg-white px-3 text-[14px] tracking-[0.25px]`}>
            <Lock className="size-3 fill-[#444] text-[#444]" />
            meerko.ai/app
            <Star className="ml-auto size-3.5 text-[#444]" strokeWidth={1.75} />
          </span>
          <span className="flex items-center gap-2">
            <LogoMark size={18} />
            <EllipsisVertical className="size-4 text-[#444]" />
          </span>
        </span>
      </div>
      <div className={`${css.floor} relative flex flex-col gap-5 p-4 pt-6 pb-14 sm:p-8 sm:pb-14 lg:h-[561px] lg:p-0`}>
        <div className="border border-black/10 bg-white lg:absolute lg:top-[64px] lg:left-[60px] lg:w-[560px]">
          <p className="flex items-start gap-3 border-b border-black/10 px-5 py-4 text-[15px] leading-[1.4] tracking-[-0.1px]">
            <Logo src={logo.claude} size={18} className="mt-0.5" />
            Find 20 heads of growth at Series A fintechs in Spain and verify their emails.
          </p>
          <table className="w-full text-left text-[14px]">
            <thead className="text-[13px] text-black/60">
              <tr>
                <th className="px-5 py-2.5 font-normal">Name</th>
                <th className="hidden py-2.5 font-normal sm:table-cell">Title</th>
                <th className="py-2.5 font-normal">Company</th>
                <th className="py-2.5 pr-5 font-normal">Email</th>
              </tr>
            </thead>
            <tbody>
              {people.map(([name, title, company, verified]) => (
                <tr key={name} className="border-t border-black/[0.07]">
                  <td className="px-5 py-3">{name}</td>
                  <td className="hidden py-3 text-black/65 sm:table-cell">{title}</td>
                  <td className="py-3 text-black/65">{company}</td>
                  <td className={`py-3 pr-5 ${verified ? "text-[#0b7a63]" : "text-black/60"}`}>
                    <span className="inline-flex items-center gap-1.5">
                      {verified && <Check aria-hidden className="size-3.5" />}
                      {verified ? "verified" : "no email, no charge"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-black/[0.07] px-5 py-3 text-[13px] text-black/60">Fintech growth, Spain · 20 people · 17 verified</p>
        </div>
        <ApprovalCard className="lg:absolute lg:top-[152px] lg:right-[60px] lg:w-[366px]" />
        <figcaption className={`${css.mono} absolute bottom-4 left-4 text-[12px] text-black/60 lg:left-[60px]`}>Example run. The people and companies are made up.</figcaption>
      </div>
    </figure>
  );
}

const worksWith: [name: string, src: string, href: string][] = [
  ["Claude", logo.claude, "/claude"],
  ["ChatGPT", logo.chatgpt, "/chatgpt"],
  ["Perplexity", logo.perplexity, "/perplexity"],
  ["Cursor", logo.cursor, "/cursor"],
  ["Gmail", logo.gmail, "/integrations/gmail"],
  ["Outlook", logo.outlook, "/integrations/outlook"],
  ["Slack", logo.slack, "/docs/slack"],
  ["Gemini", logo.gemini, "/gemini"],
];

function Showcase() {
  return (
    <section aria-label="Product example" className="relative flex flex-col items-center gap-6 px-5 pt-5 pb-16 sm:px-10 lg:pb-[100px]">
      <div aria-hidden className={`${css.stage} ${css.stageGlow} absolute inset-x-0 bottom-0 h-[610px] overflow-hidden`}>
        <Cubes id="cubes-stage" />
      </div>
      <ProductWindow />
      <div className="relative flex w-full flex-col items-center gap-6 py-[31px]">
        <h2 className={`${body} flex h-10 items-center`}>Works with</h2>
        <ul className="grid w-full max-w-[950px] grid-cols-2 gap-1 md:grid-cols-4">
          {worksWith.map(([name, src, href]) => (
            <li key={name} className="bg-white/50 p-3 backdrop-blur-[5px] transition hover:bg-white/80">
              <a href={href} className="relative flex h-[73px] items-center justify-center gap-2.5 text-[22px] tracking-[-0.7px]">
                <Ticks />
                <Logo src={src} size={28} />
                {name}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ feature rows

const features: { title: string; text: string; figure: React.ReactNode; extra?: React.ReactNode; tall?: boolean }[] = [
  {
    title: "Runs inside the AI you use",
    text: `Ask Claude or ChatGPT in plain words. Meerko gives it ${toolCount} tools for outbound: it finds the people, verifies their work emails and keeps them in a table you can open any time.`,
    figure: <StackFigure />,
  },
  {
    title: "Sent from your own mailbox",
    text: "Connect Gmail or Outlook once. Emails go out under your name, within the daily limit you set, and replies come back to the inbox you already read.",
    figure: <MailboxFigure />,
  },
  {
    title: "Nothing goes out until you say so",
    text: "Emails wait in Meerko for your OK. When someone answers, your AI drafts the reply, and you can approve that draft in Slack.",
    figure: <SwitchFigure />,
    tall: true,
    extra: (
      <div className={`${body} flex h-11 flex-wrap items-center gap-x-5 gap-y-2`}>
        <span className="text-black/60">Works in</span>
        {(
          [
            ["Claude", logo.claude],
            ["ChatGPT", logo.chatgpt],
          ] as const
        ).map(([name, src]) => (
          <span key={name} className="flex items-center gap-2">
            <Logo src={src} size={18} />
            {name}
          </span>
        ))}
      </div>
    ),
  },
  {
    title: "Stops when they reply",
    text: "Follow-ups go out on the days you pick, in the same thread. The moment a lead answers, their sequence ends on its own.",
    figure: <SequenceFigure />,
    extra: (
      <a href={site.signupUrl} className={`${blackButton} w-fit`}>
        Start with {FREE_CREDITS} free credits
      </a>
    ),
  },
];

/** A large open cube in the accent's glow, half behind the last row. */
function BigCube() {
  return (
    <svg aria-hidden viewBox="0 0 456 504" className="absolute bottom-[-90px] left-[-130px] hidden h-[504px] w-[456px] -rotate-10 lg:block">
      <defs>
        <linearGradient id="cube-a" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--glow-pale)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0.8" />
        </linearGradient>
        <linearGradient id="cube-b" x1="1" y1="0" x2="0" y2="1">
          <stop stopColor="var(--glow-pale)" stopOpacity="0.2" />
          <stop offset="1" stopColor="var(--glow-deep)" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <path d="M228 0L446 126L228 252L10 126Z" fill="url(#cube-b)" opacity="0.45" />
      <path d="M10 126L228 252V504L10 378Z" fill="url(#cube-a)" />
      <path d="M446 126L228 252V504L446 378Z" fill="url(#cube-b)" />
    </svg>
  );
}

function Features() {
  return (
    // #product: the other marketing pages' nav links here.
    <section id="product" aria-labelledby="features-title" className={`${section} scroll-mt-10 overflow-hidden`}>
      <Rule />
      <Head id="features-title" title="Your AI does the legwork. You keep the send button.">
        From the first lead to the last follow-up, it all runs from one chat.
      </Head>
      <div className="relative w-full max-w-[1400px] lg:px-[100px] lg:pt-[60px] lg:pb-[100px]">
        <BigCube />
        <ol className="relative flex flex-col gap-6">
          {features.map(({ title, text, figure, extra, tall }, i) => (
            <li key={title} className="relative grid gap-6 border border-black/12 bg-white/88 p-5 backdrop-blur-[5px] lg:h-[535px] lg:grid-cols-2 lg:items-center">
              <Ticks />
              <div className={`flex flex-col gap-6 py-4 lg:py-0 ${tall ? "lg:gap-[100px]" : ""}`}>
                <div className={`flex flex-col ${tall ? "gap-2.5" : "gap-6"}`}>
                  <Badge icon={<Layers aria-hidden strokeWidth={1.5} />}>
                    {i + 1}/{features.length}
                  </Badge>
                  <h3 className={h2}>{title}</h3>
                  <p className={sub}>{text}</p>
                </div>
                {extra}
              </div>
              <div className="relative aspect-[568/495] border border-black/12 bg-white lg:aspect-auto lg:h-full">
                <Ticks />
                {figure}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ steps

const tile = "border border-black/12 bg-white shadow-[0_8px_40px_rgb(0_0_0/0.08)]";

const steps: { id: string; menu: string; title: string; text: string; note: string; visual: React.ReactNode }[] = [
  {
    id: "step-connect",
    menu: "Connect",
    title: "Connect your AI",
    text: "Open Meerko's listing in Claude or ChatGPT, press connect and sign in with Google. Your account is made on the way.",
    note: "Nothing to install.",
    visual: (
      <div aria-hidden className="flex items-center">
        <span className={`${tile} grid size-[124px] -rotate-6 place-items-center`}>
          <Logo src={logo.claude} size={60} />
        </span>
        <span className="h-px w-14 border-t border-dashed border-(--accent-line)" />
        <span className={`${tile} grid size-[124px] rotate-6 place-items-center`}>
          <LogoMark size={74} />
        </span>
      </div>
    ),
  },
  {
    id: "step-ask",
    menu: "Ask",
    title: "Paste a first prompt",
    text: "Tell it your website. Meerko reads it, your AI works out who to look for, and the leads land in a table with verified emails.",
    note: "An email it can't find costs nothing.",
    visual: (
      <div className={`${tile} flex w-full max-w-[348px] flex-col gap-5 p-6`}>
        <span className="flex items-center gap-2.5 text-[15px] text-black/60">
          <Logo src={logo.claude} size={18} /> New chat
        </span>
        <p className="text-[22px] leading-[1.3] tracking-[-0.6px]">{FIND_FIRST_CUSTOMERS_PROMPT}</p>
        <CopyPrompt text={FIND_FIRST_CUSTOMERS_PROMPT} index={0} />
      </div>
    ),
  },
  {
    id: "step-approve",
    menu: "Approve",
    title: "Approve what goes out",
    text: "Your AI writes the sequence and leaves it waiting in Meerko. Read each email, ask for changes if you want them, then approve. It sends from your mailbox.",
    note: "You can switch to automatic sending later.",
    visual: <ApprovalCard className="w-full max-w-[348px]" />,
  },
];

function Steps() {
  return (
    <section aria-labelledby="steps-title" className={section}>
      <Rule />
      <Head id="steps-title" title="Three steps. The first is a click.">
        Connect, ask, approve. Your AI does the rest.
      </Head>
      <div className="flex w-full max-w-[1400px] gap-[60px] lg:px-5 lg:pt-[60px]">
        <StepMenu items={steps.map(({ id, menu }) => ({ id, name: menu }))} />
        <ol className="flex flex-1 flex-col gap-14 lg:gap-12 lg:border-l lg:border-black/[0.06] lg:pt-8 lg:pb-[49px]">
          {steps.map(({ id, title, text, note, visual }, i) => (
            <li key={id} id={id} className="flex scroll-mt-[130px] flex-col gap-8 lg:min-h-[384px] lg:flex-row lg:items-center lg:gap-10 lg:pl-10">
              <div className="flex flex-col gap-5 lg:w-1/2 lg:shrink-0 xl:w-[480px]">
                <Badge icon={<CornerDownLeft aria-hidden strokeWidth={1.5} />}>0{i + 1}</Badge>
                <div className="flex flex-col gap-6 lg:gap-10">
                  <h3 className="text-[30px] leading-[1.17] tracking-[-0.9px] sm:text-[36px] sm:tracking-[-1.1px]">{title}</h3>
                  <div className={`${body} flex flex-col gap-3 text-[#6e6e6e]`}>
                    <p>{text}</p>
                    <span className="h-px bg-[#919191]" />
                    <p>{note}</p>
                  </div>
                  {i === steps.length - 1 && (
                    <ListingLink client="claude" location="home" className={`${blackButton} w-fit`}>
                      Connect Claude to Meerko
                    </ListingLink>
                  )}
                </div>
              </div>
              <div className="grid flex-1 place-items-center">{visual}</div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ card strip

const jobs = [
  { tag: "Leads", text: "People and companies, by search", Icon: UserSearch, place: "right-[-70px] top-[-20px]" },
  { tag: "Sending", text: "From your Gmail or Outlook", Icon: Send, place: "right-[-60px] top-[-10px]" },
  { tag: "Control", text: "Approve each one, or let it run", Icon: SlidersHorizontal, place: "right-[-50px] top-[-40px]" },
  { tag: "Replies", text: "Caught, labelled and drafted", Icon: MessageCircle, place: "left-[-50px] top-[-50px]" },
];

function Jobs() {
  return (
    <section aria-labelledby="jobs-title" className={`${section} overflow-hidden`}>
      <Rule />
      <Head id="jobs-title" title="Built for the whole outbound job.">
        Lead search, email finding, sequences and replies share one place, so nothing gets copied between tools.
      </Head>
      <div tabIndex={0} role="group" aria-label="What Meerko does" className={`${css.strip} w-full snap-x overflow-x-auto pt-6 pb-10 lg:pt-[60px]`}>
        <ul className="flex w-max gap-4 lg:gap-[26px]">
          {jobs.map(({ tag, text, Icon, place }) => (
            <li key={tag} className="relative flex h-[380px] w-[300px] snap-start flex-col justify-end gap-6 overflow-hidden border border-black/12 bg-white p-6 sm:w-[444px] lg:h-[459px] lg:p-10">
              <Icon aria-hidden className={`absolute ${place} size-[340px] text-[#f2f2f2]`} strokeWidth={2} />
              <Tag>{tag}</Tag>
              <p className={`${h3} relative`}>{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ four circles

const circles: { name: string; accent: boolean; label: string; line: string; tools: [string, string, string][] }[] = [
  { name: "Lead finding", accent: true, label: "right-[calc(100%-4px)] top-[42px]", line: "M-18 62L4 81H42", tools: [["Icypeas", logo.icypeas, "left-[34px] top-[22px]"], ["Firecrawl", logo.firecrawl, "left-[10px] top-[52px]"]] },
  { name: "Sending", accent: false, label: "left-[calc(100%-4px)] top-[50px]", line: "M246 70L220 83H188", tools: [["Gmail", logo.gmail, "left-[146px] top-[22px]"], ["Outlook", logo.outlook, "left-[162px] top-[50px]"]] },
  { name: "Copywriting", accent: false, label: "right-[calc(100%-4px)] top-[168px]", line: "M-24 153L-14 145H34", tools: [["Claude", logo.claude, "left-[18px] top-[158px]"], ["ChatGPT", logo.chatgpt, "left-[26px] top-[186px]"]] },
  { name: "Replies", accent: true, label: "left-[calc(100%-4px)] top-[170px]", line: "M252 156L246 144H182", tools: [["Slack", logo.slack, "left-[156px] top-[158px]"], ["Inbox", "", "left-[146px] top-[186px]"]] },
];

function Pointer({ name, className, right = false }: { name: string; className: string; right?: boolean }) {
  return (
    <span className={`absolute hidden lg:block ${className}`}>
      <MousePointer2 aria-hidden className={`absolute -top-[18px] size-6 fill-white text-[#a8a8a8] ${right ? "left-[-20px] fill-(--accent-soft)" : "right-[-20px] -scale-x-100"}`} strokeWidth={1} />
      <span className={`${css.mono} flex h-[35px] items-center border border-[#d4d4d4] px-4 text-[12px] text-black/60 ${right ? "rounded-[18px] rounded-tl-none bg-(--accent-soft)" : "rounded-[18px] rounded-tr-none bg-white/80"}`}>{name}</span>
    </span>
  );
}

function OnePlace() {
  return (
    <section aria-labelledby="one-title" className="relative mx-auto w-full max-w-[1400px] overflow-hidden">
      <Cubes id="cubes-faint" faint />
      <div className={`${section} relative`}>
        <Rule />
        <Head id="one-title" title="One engine. The whole outbound stack.">
          Your AI writes, your mailbox sends, and Meerko keeps the two in step from the first lead to the reply.
        </Head>
        <div className="relative grid h-[420px] w-full place-items-center lg:h-[735px]">
          <Pointer name="Claude" className="top-[169px] left-[7.4%]" />
          <Pointer name="ChatGPT" className="top-[609px] left-[11%]" />
          <Pointer name="You" className="top-[357px] right-[1.4%]" right />
          <div className="relative size-[228px] max-sm:scale-[0.8]">
            <svg aria-hidden viewBox="0 0 228 228" className="absolute inset-0 overflow-visible fill-white stroke-[#8b8b8b]" strokeWidth={0.75}>
              <defs>
                <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
                  <path d="M0 0H4" stroke="#8b8b8b" strokeWidth={0.6} />
                </pattern>
              </defs>
              {([[76, 76], [152, 76], [76, 152], [152, 152]] as const).map(([cx, cy]) => (
                <circle key={`${cx} ${cy}`} cx={cx} cy={cy} r={76} />
              ))}
              <g fill="none">
                {([[76, 76], [152, 76], [76, 152], [152, 152]] as const).map(([cx, cy]) => (
                  <circle key={`${cx} ${cy}`} cx={cx} cy={cy} r={76} />
                ))}
              </g>
              {/* Where all four meet: the corners are on the axes, 27.8 from the centre. */}
              <path d="M114 86.2A76 76 0 0 1 141.8 114A76 76 0 0 1 114 141.8A76 76 0 0 1 86.2 114A76 76 0 0 1 114 86.2Z" fill="url(#hatch)" />
              {circles.map(({ name, line, accent }) => (
                <path key={name} d={line} fill="none" className={accent ? "stroke-(--accent-line)" : "stroke-[#444]"} />
              ))}
            </svg>
            <span className="absolute inset-0 grid place-items-center">
              <LogoMark size={28} />
            </span>
            {circles.map(({ name, accent, label, tools }) => (
              <div key={name}>
                <span className={`absolute ${label} px-2 text-[12px] leading-[1.25] tracking-[-0.35px] whitespace-nowrap max-sm:text-[14px] ${accent ? "text-(--accent-ink)" : "text-[#111]"}`}>{name}</span>
                {tools.map(([tool, src, at]) => (
                  <span key={tool} className={`absolute ${at} flex items-center gap-1 text-[11px] leading-[14px] tracking-[-0.2px]`}>
                    {src ? <Logo src={src} size={13} /> : <Inbox aria-hidden className="size-[13px]" strokeWidth={1.75} />}
                    {tool}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ stats + prompt cards

const stats: [figure: string, text: string][] = [
  [String(FREE_CREDITS), "Free credits when you start on Meerko Cloud"],
  [String(toolCount), "Tools your AI can use through Meerko"],
  ["0", "Credits to send, catch replies or draft answers"],
];

// Things people can really ask, in place of testimonials: Meerko has none yet.
const prompts: { name: string; note: string; text: string; src: string }[] = [
  { name: "Know who to target", note: "Prompt for Claude", src: logo.claude, text: "Read our website and set our ideal customer profile from it." },
  { name: "Find the leads", note: "Prompt for Claude or ChatGPT", src: logo.chatgpt, text: "Find 30 heads of sales at B2B SaaS companies in Germany with 50 to 200 employees, and verify their work emails." },
  { name: "Draft the sequence", note: "Prompt for Claude", src: logo.claude, text: "Write a 3-step sequence for that table, a follow-up after 3 days and a last one after 7. Show me a preview and don't start it." },
  { name: "Answer the replies", note: "Prompt for Claude or ChatGPT", src: logo.chatgpt, text: "Go through this week's replies, label each one, and draft answers for the people who are interested." },
  { name: "Check the pipeline", note: "Prompt for Claude", src: logo.claude, text: "Who replied this week, who booked a meeting, and what's waiting on me?" },
];

function Numbers() {
  return (
    <section aria-labelledby="numbers-title" className={`${section} overflow-hidden`}>
      <Rule />
      <div className="w-full max-w-[1400px] lg:px-5">
        <div className="relative w-full max-w-[706px] p-2.5">
          <Ticks />
          <h2 id="numbers-title" className={h2}>
            Open source under AGPL-3.0. Run it on Meerko Cloud, or host the same engine yourself, for free, on your own servers.
          </h2>
        </div>
      </div>
      <div className="flex w-full max-w-[1400px] flex-col gap-[52px] lg:p-5">
        <dl className="flex flex-col gap-6 pt-6 md:flex-row md:justify-between lg:pt-[100px]">
          {stats.map(([figure, text]) => (
            <div key={text} className="flex w-full max-w-[353px] flex-col-reverse justify-end gap-8 lg:p-[22px]">
              <dt className={`${h3} min-h-[60px] text-[#111]`}>{text}</dt>
              <dd className="border-b border-[#eaeaea] pb-2.5 text-[64px] leading-[1.8] text-[#1e1e1e] lg:text-[82px]">{figure}</dd>
            </div>
          ))}
        </dl>
        <div tabIndex={0} role="group" aria-label="Prompts to copy" className={`${css.strip} w-full snap-x overflow-x-auto lg:pt-[60px]`}>
          <ul className="flex w-max gap-2.5">
            {prompts.map(({ name, note, text, src }, i) => (
              <li key={name} className="flex min-h-[313px] w-[310px] snap-start flex-col justify-between gap-6 border border-black/12 bg-white p-6 sm:w-[432px] sm:p-[30px]">
                <div className="flex items-center gap-4 sm:gap-[22px] sm:pl-2.5">
                  <span className="grid size-[58px] shrink-0 place-items-center rounded-full border border-black/10 bg-[#fafafa]">
                    <Logo src={src} size={28} />
                  </span>
                  <div className="flex flex-col gap-1">
                    <h3 className={h3}>{name}</h3>
                    <p className={`${body} max-sm:text-[15px]`}>{note}</p>
                  </div>
                </div>
                <div className="flex flex-col items-start gap-4">
                  <p className={`${body} text-[#0a0a0a]/65`}>{text}</p>
                  <CopyPrompt text={text} index={i + 1} client={src === logo.chatgpt ? "chatgpt" : "claude"} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ integrations

const spokes: { name: string; src?: string; into?: true }[] = [
  { name: "Claude", src: logo.claude, into: true },
  { name: "ChatGPT", src: logo.chatgpt, into: true },
  { name: "Perplexity", src: logo.perplexity, into: true },
  { name: "Gmail", src: logo.gmail },
  { name: "Outlook", src: logo.outlook },
  { name: "Slack", src: logo.slack },
  { name: "Meerko inbox" },
];
const HUB = 628;
const spokeX = (i: number) => 89.5 + i * 179.5;

function Integrations() {
  return (
    <section aria-labelledby="integrations-title" className={`${section} overflow-hidden`}>
      <Rule />
      <Head id="integrations-title" title="Fits the tools you have open.">
        Ask from Claude, ChatGPT or Perplexity. Send from Gmail or Outlook. Hear back in Slack and your Meerko inbox.
      </Head>
      <div className="w-full max-w-[1256px] pt-5 lg:pt-14 lg:pb-9">
        <div className="mx-auto grid h-[96px] w-[90px] place-items-center bg-[#f7f7f7] lg:h-[134px] lg:w-[123px]">
          <LogoMark size={72} />
        </div>
        <svg aria-hidden viewBox="0 0 1256 244" preserveAspectRatio="none" fill="none" className="mt-1 h-[150px] w-full stroke-(--accent-line) lg:h-[244px]">
          {spokes.map(({ name, into }, i) => {
            const x = spokeX(i);
            const line = `M${HUB} 0C${HUB} 0 ${x} ${i === 3 ? 80 : 44} ${x} 240`;
            return (
              <g key={name}>
                <path d={line} vectorEffect="non-scaling-stroke" strokeWidth={1.1} />
                <path d={line} pathLength={1} strokeWidth={4} strokeLinecap="round" className={`${css.bead} ${into ? css.beadIn : ""} hidden lg:block`} style={{ "--i": i } as React.CSSProperties} />
              </g>
            );
          })}
        </svg>
        <ul className="grid grid-cols-7">
          {spokes.map(({ name, src }) => (
            <li key={name} className="flex flex-col items-center gap-3 pt-2 text-center text-[11px] leading-[1.2] tracking-[-0.1px] sm:text-[15px]">
              <span className="grid size-9 place-items-center lg:size-[57px]">
                {src ? <Image src={src} alt="" width={48} height={48} className="size-full object-contain p-0.5 lg:p-1.5" /> : <Inbox aria-hidden className="size-7 lg:size-11" strokeWidth={1.25} />}
              </span>
              <span className="max-sm:sr-only">{name}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ pricing

function Pricing() {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className={`${section} scroll-mt-10`}>
      <Rule />
      <div className="flex w-full max-w-[1400px] justify-center py-4 lg:p-10">
        <div className="relative flex w-full max-w-[702px] flex-col items-center gap-[7px] p-3 text-center">
          <Ticks />
          <h2 id="pricing-title" className={h2}>
            Pay for data, not for seats
          </h2>
          <p className={sub}>
            Credits go on lead data. Sending and replies cost none.{" "}
            <a href={site.pricingUrl} className="underline underline-offset-4 hover:text-black">
              Full pricing
            </a>
          </p>
        </div>
      </div>
      <Plans offerOpen={Date.now() < Date.parse(foundingOffer.endsAt)} />
    </section>
  );
}

// ------------------------------------------------------------------ closing

/** Three lines that leave together, bend once and join again. */
function Ribbon({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 130 720" preserveAspectRatio="none" fill="none" className={`absolute inset-y-0 hidden h-full w-[130px] stroke-(--accent-line) lg:block ${className}`}>
      {[180, 262, 344].map((y) => (
        <path key={y} d={`M129 0V${y}C129 ${y + 130} 1 ${y + 70} 1 ${y + 200}V720`} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

function Closing() {
  return (
    <section aria-labelledby="start-title" className="p-5 lg:p-[91px]">
      <div className="relative grid min-h-[560px] place-items-center overflow-hidden rounded-[30px] border border-black/12 px-5 py-20 lg:min-h-[719px]">
        <div aria-hidden className={`${css.closingGlow} absolute inset-0`}>
          <Cubes id="cubes-closing" className="[mask-image:linear-gradient(to_top,#000_30%,transparent_80%)]" />
        </div>
        <Ribbon className="left-[17.7%]" />
        <Ribbon className="right-[17.7%]" />
        <div className="relative flex w-full max-w-[503px] flex-col items-center gap-6 text-center">
          <h2 id="start-title" className={`${h2} text-balance`}>
            Someone out there needs what you sell.
          </h2>
          <p className={`${body} text-black/60`}>Put a meerkat on the lookout.</p>
          <div className="w-full pt-3 sm:px-4">
            <SiteForm />
          </div>
          <p className={`${body} text-black/60`}>{FREE_CREDITS} free credits · Open source · You approve every send</p>
        </div>
      </div>
    </section>
  );
}

// The site's own footer, with this page's accent in place of the lime.
const footerColors = { "--color-lk-lime": "var(--accent)" } as React.CSSProperties;

export function HomeLanding() {
  return (
    <div className={`${css.page} ${fustat.variable} ${dmMono.variable}`}>
      <Nav />
      <main>
        <Hero />
        <Showcase />
        <Features />
        <Steps />
        <Jobs />
        <OnePlace />
        <Numbers />
        <Integrations />
        <Pricing />
        <Closing />
      </main>
      <div className="font-sans" style={footerColors}>
        <LkLandscapeFooter />
      </div>
    </div>
  );
}
