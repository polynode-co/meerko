"use client";

import { Inbox, MousePointer2 } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "../ui/brand";
import css from "./engine-loop.module.css";
import home from "./home.module.css";

// The four circles as a short looping story: Claude finds leads, ChatGPT writes, you approve, Meerko sends and catches
// the reply. The motion is all CSS (engine-loop.module.css, 18s); this file only starts and pauses it, and shows a note
// for the part someone points at. Before it is first seen, and with reduced motion, it is a still picture.

type Tool = { name: string; src?: string; at: string; note: string };
type Part = { id: string; name: string; accent: boolean; center: [number, number]; quadrant: [number, number]; label: string; line: string; note: string; tools: Tool[] };

const agents = "/logos/agents";
const integrations = "/logos/integrations";

// Every tool here is one Meerko uses or connects to (lib/integrations.ts). Positions are pixels of the 228px
// diagram, which the CSS scales to the section; on phones the labels sit above and below the circles.
const parts: Part[] = [
  {
    id: "find",
    name: "Lead finding",
    accent: true,
    center: [76, 76],
    quadrant: [0, 0],
    label: "right-[calc(100%-4px)] top-[42px] max-sm:top-[-23px] max-sm:left-[64px]",
    line: "M-18 62L4 81H42",
    note: "Meerko searches for people and companies, then finds and verifies their work emails.",
    tools: [
      { name: "Icypeas", src: `${integrations}/icypeas.png`, at: "left-[30px] top-[22px]", note: "Icypeas runs Meerko's lead search and email finding. It's built in." },
      { name: "Firecrawl", src: `${integrations}/firecrawl.png`, at: "left-[10px] top-[52px]", note: "Add your own Firecrawl key and Meerko tries it when Icypeas finds no email." },
    ],
  },
  {
    id: "write",
    name: "Copywriting",
    accent: false,
    center: [76, 152],
    quadrant: [0, 114],
    label: "right-[calc(100%-4px)] top-[168px] max-sm:top-[236px] max-sm:left-[64px]",
    line: "M-24 153L-14 145H34",
    note: "Your AI writes the emails and saves them in Meerko, where they wait for you.",
    tools: [
      { name: "Claude", src: `${agents}/claude.svg`, at: "left-[18px] top-[158px]", note: "Claude uses Meerko's tools to find leads and write the emails from your chat." },
      { name: "ChatGPT", src: `${agents}/openai.svg`, at: "left-[20px] top-[186px]", note: "ChatGPT uses the same Meerko tools, from its own chat." },
    ],
  },
  {
    id: "send",
    name: "Sending",
    accent: false,
    center: [152, 76],
    quadrant: [114, 0],
    label: "left-[calc(100%-4px)] top-[50px] max-sm:top-[-23px] max-sm:left-[164px]",
    line: "M246 70L220 83H188",
    note: "Approved emails go out from your own mailbox, within the daily limit you set.",
    tools: [
      { name: "Gmail", src: `${integrations}/gmail.png`, at: "left-[146px] top-[22px]", note: "Connect Gmail and Meerko sends from your own address." },
      { name: "Outlook", src: `${integrations}/outlook.png`, at: "left-[162px] top-[50px]", note: "Connect Outlook and Meerko sends from your own address." },
    ],
  },
  {
    id: "reply",
    name: "Replies",
    accent: true,
    center: [152, 152],
    quadrant: [114, 114],
    label: "left-[calc(100%-4px)] top-[170px] max-sm:top-[236px] max-sm:left-[164px]",
    line: "M252 156L246 144H182",
    note: "Meerko catches each reply and stops the follow-ups to that person.",
    tools: [
      { name: "Slack", src: `${integrations}/slack.png`, at: "left-[156px] top-[158px]", note: "Replies and drafted answers show up in Slack, with a button to approve the draft." },
      { name: "Inbox", at: "left-[146px] top-[186px]", note: "Read every reply in your Meerko inbox and approve the drafted answers." },
    ],
  },
];

function Cursor({ name, className, right = false }: { name: string; className: string; right?: boolean }) {
  return (
    <span aria-hidden className={`${css.cursor} ${className}`}>
      <span className={css.size}>
        <span className={`${css.ping} absolute ${right ? "-top-[14px] -left-[16px]" : "-top-[14px] -right-[16px]"}`} />
        <MousePointer2 className={`absolute -top-[18px] size-6 fill-white text-[#a8a8a8] ${right ? "left-[-20px] fill-(--accent-soft)" : "right-[-20px] -scale-x-100"}`} strokeWidth={1} />
        <span className={`${home.mono} flex h-[35px] items-center border border-[#d4d4d4] px-4 text-[12px] text-black/60 ${right ? "rounded-[18px] rounded-tl-none bg-(--accent-soft)" : "rounded-[18px] rounded-tr-none bg-white/80"}`}>{name}</span>
      </span>
    </span>
  );
}

const chips: [className: string, text: string][] = [
  [css.chipFind!, "20 leads found"],
  [css.chipWrite!, "Draft ready"],
  [css.chipApprove!, "Approved"],
  [css.chipSend!, "Sent from your mailbox"],
  [css.chipReply!, "1 reply, follow-ups stopped"],
];

export function EngineLoop() {
  const stage = useRef<HTMLDivElement>(null);
  const [play, setPlay] = useState<"on" | "paused">();
  const [focus, setFocus] = useState<{ part: string; tool?: string } | null>(null);

  // Runs only on screen in a visible tab. It starts the first time it is seen, from the still picture.
  useEffect(() => {
    let seen = false;
    const update = () => setPlay((was) => (seen && !document.hidden ? "on" : was && "paused"));
    const io = new IntersectionObserver(
      ([e]) => {
        seen = e!.isIntersecting;
        update();
      },
      { threshold: 0.4 },
    );
    io.observe(stage.current!);
    document.addEventListener("visibilitychange", update);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  // A tapped note stays until the next tap elsewhere.
  useEffect(() => {
    if (!focus) return;
    const close = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && !(e.target as Element).closest?.("[data-engine-part]")) setFocus(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [focus]);

  /** Mouse: while over it. Touch: a tap, and a second tap lets go. Keyboard: while it has the focus. */
  const target = (part: string, tool?: string) => ({
    "data-engine-part": part,
    onPointerEnter: (e: React.PointerEvent) => e.pointerType === "mouse" && setFocus({ part, tool }),
    onPointerLeave: (e: React.PointerEvent) => e.pointerType === "mouse" && setFocus(null),
    onClick: (e: React.MouseEvent) => {
      if ((e.nativeEvent as PointerEvent).pointerType === "mouse") return;
      setFocus((f) => (f?.part === part && f.tool === tool && e.detail > 0 ? null : { part, tool }));
    },
    onFocus: (e: React.FocusEvent) => e.currentTarget.matches(":focus-visible") && setFocus({ part, tool }),
    onBlur: () => setFocus(null),
  });

  const part = parts.find((p) => p.id === focus?.part);
  const note = part?.tools.find((t) => t.name === focus?.tool)?.note ?? part?.note;
  const on = (id: string) => (focus ? focus.part === id : undefined);

  return (
    <div ref={stage} data-play={play} data-focus={focus ? "" : undefined} className={`${css.stage} relative grid h-[490px] w-full place-items-center sm:h-[560px] lg:h-[735px]`}>
      <div className={`${css.diagram} relative size-[228px]`}>
        <svg aria-hidden viewBox="0 0 228 228" className="absolute inset-0 overflow-visible fill-white stroke-[#8b8b8b]">
          <defs>
            <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
              <path d="M0 0H4" stroke="#8b8b8b" strokeWidth={0.6} />
            </pattern>
            {parts.map(({ id, quadrant: [x, y] }) => (
              <clipPath key={id} id={`engine-${id}`}>
                <rect x={x} y={y} width={114} height={114} />
              </clipPath>
            ))}
          </defs>
          {parts.map(({ id, center: [cx, cy] }) => (
            <circle key={id} cx={cx} cy={cy} r={76} />
          ))}
          <g fill="none">
            {parts.map(({ id, center: [cx, cy] }) => (
              <circle key={id} cx={cx} cy={cy} r={76} />
            ))}
          </g>
          {/* The yellow of a circle at work (the loop) and of one pointed at (its group). */}
          {parts.map(({ id, center: [cx, cy] }) => (
            <g key={id} className={`${css.glow} ${css[id]}`} data-on={on(id)}>
              <circle cx={cx} cy={cy} r={76} className={css.lit} />
              <circle cx={cx} cy={cy} r={76} className={css.held} />
            </g>
          ))}
          {/* Where all four meet: the corners are on the axes, 27.8 from the centre. */}
          <path d="M114 86.2A76 76 0 0 1 141.8 114A76 76 0 0 1 114 141.8A76 76 0 0 1 86.2 114A76 76 0 0 1 114 86.2Z" fill="url(#hatch)" />
          <g className={`${css.glow} ${css.approve}`}>
            <path d="M114 86.2A76 76 0 0 1 141.8 114A76 76 0 0 1 114 141.8A76 76 0 0 1 86.2 114A76 76 0 0 1 114 86.2Z" className={css.lit} />
          </g>
          {parts.map(({ id, line, accent }) => (
            <path key={id} d={line} fill="none" className={`max-sm:hidden ${accent ? "stroke-(--accent-line)" : "stroke-[#444]"}`} />
          ))}
          {/* What the pointer meets: each circle inside its own quarter, so overlaps go to the nearest one. */}
          {parts.map(({ id, center: [cx, cy] }) => (
            <circle key={id} cx={cx} cy={cy} r={76} clipPath={`url(#engine-${id})`} fill="transparent" stroke="none" className="cursor-default" {...target(id)} onFocus={undefined} onBlur={undefined} />
          ))}
        </svg>
        <span className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className={css.meerkat}>
            <LogoMark size={28} />
          </span>
        </span>
        {parts.map(({ id, name, accent, label, tools }) => (
          <div key={id} className={`${css.part} ${css[id]}`} data-on={on(id)}>
            <button type="button" {...target(id)} className={`${css.label} absolute ${label} cursor-default px-2 text-[12px] leading-[1.25] tracking-[-0.35px] whitespace-nowrap max-sm:right-auto max-sm:-translate-x-1/2 ${accent ? "text-(--accent-ink)" : "text-[#111]"}`}>
              <span aria-hidden className={`${css.lit} ${css.wash}`} />
              <span className="relative">{name}</span>
            </button>
            {tools.map(({ name: tool, src, at }, i) => (
              <button key={tool} type="button" {...target(id, tool)} data-held={focus?.tool === tool || undefined} className={`${css.tool} absolute ${at} cursor-default text-[11px] leading-[14px] tracking-[-0.2px]`}>
                <span className={`${css.pop} flex items-center gap-1`} style={{ "--late": i } as React.CSSProperties}>
                  {src ? <Image src={src} alt="" width={32} height={32} className="size-[13px] shrink-0 rounded-[3px] object-contain" /> : <Inbox aria-hidden className="size-[13px]" strokeWidth={1.75} />}
                  {tool}
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className={css.actors}>
        <Cursor name="Claude" className={css.claude!} />
        <Cursor name="ChatGPT" className={css.chatgpt!} />
        <Cursor name="You" className={css.you!} right />
        {chips.map(([className, text]) => (
          <span key={text} aria-hidden className={`${css.chip} ${className} ${home.mono}`}>
            {text}
          </span>
        ))}
      </div>
      <p role="status" className={`${css.note} ${home.inter}`} data-shown={note ? "" : undefined}>
        {note}
      </p>
    </div>
  );
}
