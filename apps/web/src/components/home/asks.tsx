import { ArrowRight, Check } from "lucide-react";
import css from "./asks.module.css";
import { AskPrompt, type PromptClient } from "./copy-prompt";
import home from "./home.module.css";
import { InView } from "./in-view";
import { Head, Rule, Ticks, section } from "./parts";

// Five things to ask, in the order of the job, each next to what comes back. The people are the made-up ones of the
// page's demo. Every result is something Meerko's tools return: the profile set_icp saves, a table's rows with their
// fit and email check, a draft sequence's preview, the replies' intents with their drafts, and the two together.

interface Line {
  name: string;
  /** A field's name, in grey, rather than a person or an email. */
  field?: boolean;
  value?: string;
  tag?: [text: string, good: boolean];
  end?: string;
}

// In a prompt, [brackets] mark what to change. They aren't copied.
const asks: { name: string; prompt: string; client: PromptClient; lines: Line[]; note: string }[] = [
  {
    name: "Know who to target",
    client: "claude",
    prompt: "Read [our website] and set our ideal customer profile from it.",
    lines: [
      { name: "People", field: true, value: "Head of Sales, VP Sales" },
      { name: "Company", field: true, value: "Software, 50 to 200 employees" },
      { name: "Country", field: true, value: "Germany" },
    ],
    note: "Your customer profile, used to score every lead.",
  },
  {
    name: "Find the leads",
    client: "chatgpt",
    prompt: "Find [30 heads of sales] at [B2B SaaS] companies in [Germany] with [50 to 200] employees, and verify their work emails.",
    lines: [
      { name: "Lucía M.", tag: ["fit 94", true], end: "verified" },
      { name: "Pau R.", tag: ["fit 91", true], end: "verified" },
      { name: "Irene P.", tag: ["fit 78", false], end: "no email" },
    ],
    note: "A table of people with a fit score and verified emails.",
  },
  {
    name: "Draft the sequence",
    client: "claude",
    prompt: "Write a [3-step] sequence for that table, with a follow-up after [3 days] and a last one [7 days] later. Show me a preview and don't start it.",
    lines: [
      { name: "Email 1", value: "goes first", end: "draft" },
      { name: "Email 2", value: "3 days later", end: "draft" },
      { name: "Email 3", value: "7 days later", end: "draft" },
    ],
    note: "Three emails to read. Nothing is sent.",
  },
  {
    name: "Answer the replies",
    client: "chatgpt",
    prompt: "Go through [this week's] replies, label each one, and draft answers for the people who are interested.",
    lines: [
      { name: "Lucía M.", tag: ["interested", true], end: "answer drafted" },
      { name: "Pau R.", tag: ["interested", true], end: "answer drafted" },
      { name: "Ana L.", tag: ["not now", false] },
    ],
    note: "Every reply labelled, with drafts for you to approve.",
  },
  {
    name: "Check the pipeline",
    client: "claude",
    prompt: "Who replied [this week], who wants to talk, and what's waiting on me?",
    lines: [
      { name: "Replied", field: true, value: "Lucía M., Pau R., Ana L." },
      { name: "Want to talk", field: true, value: "Lucía M., Pau R." },
      { name: "For you", field: true, value: "2 drafts to approve" },
    ],
    note: "Where everyone stands, and what needs you.",
  },
];

const small = `${home.inter} text-[14px] leading-[20px] tracking-[-0.2px] text-black/60`;
/** From xl the name has its own column. From md the result sits beside the prompt. Under that, all in one column. */
const columns = "grid grid-cols-[52px_minmax(0,1fr)] md:grid-cols-[58px_minmax(0,1fr)_44px_minmax(0,1.1fr)] xl:grid-cols-[58px_218px_minmax(0,1fr)_44px_minmax(0,1.15fr)]";

function Result({ lines, note }: { lines: Line[]; note: string }) {
  return (
    <div className="col-span-2 mt-4 md:col-span-1 md:col-start-4 md:row-span-2 md:row-start-1 md:mt-0 xl:col-start-5">
      <p className={`${small} mb-1.5 md:sr-only`}>You get back</p>
      <ul data-result className="grid grid-cols-[auto_minmax(0,1fr)_auto] border border-black/12 bg-white px-3.5 py-1 text-[15px] leading-[21px] tracking-[-0.1px]">
        {lines.map(({ name, field, value, tag, end }, i) => (
          <li key={name} className={`${css.line} relative isolate col-span-3 grid min-h-[31px] grid-cols-subgrid items-center gap-x-3`} style={{ "--i": i } as React.CSSProperties}>
            <span className={field ? "text-black/65" : undefined}>{name}</span>
            <span className={field ? undefined : "text-black/65"}>
              {tag ? <span className={`${tag[1] ? css.good : "bg-black/[0.05]"} ${css.tag}`}>{tag[0]}</span> : value}
            </span>
            {end && (
              <span className={`flex items-center justify-end gap-1.5 whitespace-nowrap ${end === "verified" ? "text-kit-verified" : "text-black/65"}`}>
                {end === "verified" && <Check aria-hidden strokeWidth={2.25} className={`${css.check} size-3.5`} />}
                {end}
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className={`${small} mt-1.5`}>{note}</p>
    </div>
  );
}

export function Asks() {
  return (
    <section aria-labelledby="asks-title" className={section}>
      <Rule />
      <Head id="asks-title" title="What you can ask it">
        Copy one, paste it into Claude or ChatGPT, and change the details.
      </Head>
      <div className="w-full max-w-[1400px] lg:px-20">
        <div aria-hidden className={`${columns} ${small} px-5 pb-1 max-md:hidden`}>
          <span className="col-start-2">You ask</span>
          <span className="md:col-start-4 xl:col-start-5">You get back</span>
        </div>
        <ol>
          {asks.map(({ name, prompt, client, lines, note }, i) => (
            <li
              key={name}
              className="group/ask relative border-black/12 py-7 transition-colors not-first:border-t first:pt-2 last:pb-0 md:border-0! md:px-5 md:py-3.5! md:hover:bg-(--ask-tint) md:has-data-copied:bg-(--ask-tint)"
              style={{ "--ask-tint": "color-mix(in srgb, var(--accent) 9%, white)" } as React.CSSProperties}
            >
              <span aria-hidden className="opacity-0 transition-opacity max-md:hidden group-hover/ask:opacity-100 group-has-data-copied/ask:opacity-100">
                <Ticks />
              </span>
              <InView watch="[data-result]" className={`${columns} items-start md:grid-rows-[auto_1fr] xl:grid-rows-1`}>
                <span
                  aria-hidden
                  className="grid size-[38px] place-items-center rounded-[10px] bg-(--accent-soft) text-[17px] text-(--accent-ink) transition-colors md:row-span-2 md:group-hover/ask:bg-(--accent) md:group-hover/ask:text-[#0a0a0a] md:group-has-data-copied/ask:bg-(--accent) md:group-has-data-copied/ask:text-[#0a0a0a]"
                >
                  {i + 1}
                </span>
                {i < asks.length - 1 && <span aria-hidden className={`${css.thread} absolute top-[52px] -bottom-3.5 left-[39px] w-px bg-(--accent-line) max-md:hidden`} />}
                <h3 className="pt-1 text-[24px] leading-[30px] tracking-[-0.7px]">{name}</h3>
                <div className="col-span-2 mt-3 md:col-span-1 md:col-start-2 md:mt-1.5 xl:col-start-3 xl:row-start-1 xl:pt-1.5">
                  <AskPrompt prompt={prompt} name={name} index={i + 1} client={client} />
                </div>
                <ArrowRight aria-hidden strokeWidth={1.75} className={`${css.arrow} mt-[9px] size-5 justify-self-center text-(--accent-line) max-md:hidden md:col-start-3 md:row-start-1 xl:col-start-4`} />
                <Result lines={lines} note={note} />
              </InView>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
