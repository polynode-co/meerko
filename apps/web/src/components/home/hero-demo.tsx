"use client";

import { ArrowUp, Check, CornerUpLeft, MousePointer2 } from "lucide-react";
import Image from "next/image";
import { useRef } from "react";
import { LogoMark } from "../ui/brand";
import css from "./hero-demo.module.css";
import home from "./home.module.css";
import { usePlay } from "./use-play";

// The demo under the hero: one 15-second loop on a single clock (hero-demo.module.css), from the prompt to the reply.
// The markup is the finished picture; the loop only hides what hasn't happened yet.

/** Typed one after the other. On phones each is a line. */
const prompt = ["Find 20 heads of growth at ", "Series A fintechs in Spain ", "and verify their emails."];

const people: [name: string, title: string, company: string, verified: boolean][] = [
  ["Lucía M.", "Head of Growth", "Ledgr", true],
  ["Pau R.", "Growth Lead", "Tallyo", true],
  ["Ana L.", "VP Growth", "Fondeo", true],
  ["Irene P.", "Growth Manager", "Bancal", false],
];

function Leads() {
  return (
    <div className="lg:pt-3">
      <p className="relative flex h-9 items-center gap-2.5 px-3 text-[14px] text-black/65">
        <span className={`${css.search} flex items-center gap-2.5`}>
          <LogoMark size={20} />
          <span className="relative">
            <span className={`${css.searching} absolute inset-0 whitespace-nowrap`}>Meerko is searching</span>
            <span className={`${css.found} whitespace-nowrap`}>
              <span className="text-[#0a0a0a]">20 people found</span> · 17 verified
            </span>
          </span>
        </span>
      </p>
      {people.map(([name, title, company, verified], i) => (
        <div key={name} className={css.line}>
          <div className={`${css.row} grid h-[46px] grid-cols-[5.2rem_1fr_8.6rem] items-center gap-2 px-3 text-[14px] sm:h-[54px] sm:grid-cols-[6rem_1fr_6rem_9rem] sm:text-[15px]`} style={{ "--i": i } as React.CSSProperties}>
            <span>{name}</span>
            <span className="hidden text-black/65 sm:block">{title}</span>
            <span className="text-black/65">{company}</span>
            <span className="relative">
              <span className={`${css.checking} absolute inset-0 text-black/60`}>checking</span>
              <span className={`${css.checked} flex w-fit items-center gap-1.5 whitespace-nowrap ${verified ? "text-[#0b7a63]" : "text-black/60"}`}>
                {verified && <Check className="size-4" strokeWidth={2.25} />}
                {verified ? "verified" : "no email, no charge"}
              </span>
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

function Email() {
  return (
    <div className="relative">
      <div className={`${css.card} flex flex-col gap-4 rounded-[22px] bg-white p-5 sm:p-6`}>
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-(--accent-soft) text-[15px] text-(--accent-ink)">LM</span>
          <span className="flex flex-col gap-1">
            <span className="text-[16px] leading-none tracking-[-0.2px]">Lucía M.</span>
            <span className="text-[13px] leading-none text-black/60">Head of Growth, Ledgr</span>
          </span>
          <span className="ml-auto text-[13px] whitespace-nowrap text-black/60">Email 1 of 3</span>
        </div>
        <div className={`${home.inter} flex flex-col gap-2 text-[14px] leading-[1.5] tracking-[-0.1px] text-black/80`}>
          <p>Hi Lucía,</p>
          <p>Ledgr has two growth roles open. While you hire, who is keeping outbound moving?</p>
          <p className="max-sm:hidden">Worth a 15-minute call this week?</p>
        </div>
        <div className="relative h-11">
          <div className={`${css.waiting} absolute inset-0 flex items-center justify-between`}>
            <span className="flex items-center gap-2.5">
              <LogoMark size={22} />
              <span className="flex flex-col gap-1">
                <span className="text-[15px] leading-none">Waiting for you</span>
                <span className="text-[13px] leading-none text-black/60">Nothing sent yet</span>
              </span>
            </span>
            <span className="relative">
              <span className={`${css.approve} block rounded-full border border-(--accent-line) bg-(--accent-soft) px-5 py-2.5 text-[15px] leading-none text-[#0a0a0a]`}>Approve</span>
              <MousePointer2 className={`${css.cursor} absolute top-[62%] left-[62%] z-10 size-7 fill-(--accent) text-[#141414]`} strokeWidth={1.25} />
            </span>
          </div>
          <span className={`${css.sent} absolute inset-0 flex items-center gap-2.5 text-[15px]`}>
            <span className="grid size-6 place-items-center rounded-full bg-(--accent)">
              <Check className="size-4" strokeWidth={2.25} />
            </span>
            Sent from your mailbox
          </span>
        </div>
      </div>
      <div className={`${css.reply} relative z-10 mt-2.5 flex items-center gap-3 rounded-[18px] bg-white px-4 py-3 sm:ml-8 lg:mr-6 lg:-ml-10`}>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-(--accent-soft) text-(--accent-ink)">
          <CornerUpLeft className="size-[18px]" strokeWidth={1.75} />
        </span>
        <span className="flex flex-col gap-1.5">
          <span className="text-[15px] leading-none">Lucía replied: “Thursday works.”</span>
          <span className={`${css.stopped} text-[14px] leading-none text-(--accent-ink)`}>Follow-ups stopped</span>
        </span>
      </div>
    </div>
  );
}

export function HeroDemo() {
  const stage = useRef<HTMLElement>(null);
  const play = usePlay(stage, 0.1);
  return (
    <figure ref={stage} data-play={play} className={`${css.stage} relative w-full max-w-[1040px]`}>
      <p className="sr-only">
        You ask Claude: {prompt.join("")} Meerko finds 20 people and verifies 17 emails, with no charge when there is no email. It drafts the first email and waits for you. You approve it, and it goes out from your own mailbox. When Lucía replies, the
        follow-ups stop.
      </p>
      <div aria-hidden className={css.scene}>
        <div className={`${css.prompt} mx-auto flex w-full items-center gap-2.5 rounded-[14px] bg-white/60 py-2 pr-2 pl-3 sm:w-fit`}>
          <Image src="/logos/agents/claude.svg" alt="" width={16} height={16} className="shrink-0 max-sm:mt-0.5 max-sm:self-start" />
          <span className="flex-1 text-[14px] leading-[1.45] tracking-[-0.1px] text-black/75 sm:text-[13px]">
            {prompt.map((text) => (
              <span key={text} className={`${css.chunk} relative block w-fit whitespace-pre md:inline-block`}>
                <span className={`${css.typed} block`}>{text}</span>
                <span className={css.caret} />
              </span>
            ))}
          </span>
          <span className={`${css.send} grid size-6 shrink-0 place-items-center rounded-full border border-black/15 text-black/45 max-sm:self-end`}>
            <ArrowUp className="size-3.5" strokeWidth={1.75} />
          </span>
        </div>
        <div className="mt-4 grid gap-5 lg:mt-6 lg:grid-cols-[minmax(0,1fr)_390px] lg:items-start lg:gap-14">
          <Leads />
          <Email />
        </div>
      </div>
      <figcaption className={`${home.mono} mt-7 text-center text-[12px] text-balance text-black/60`}>Example run. The people and companies are made up.</figcaption>
    </figure>
  );
}
