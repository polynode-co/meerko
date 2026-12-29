import { Reply } from "lucide-react";
import type { ThreadMessage } from "@meerko/sdk";
import { focusRing } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { splitQuoted } from "@/lib/inbox";

// The conversation as a chat. Your emails are white cards on the right with their step; the lead's replies sit on the
// left, the one waiting on you with a yellow edge. Quoted text and signatures fold away.

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

const stamp = "font-label text-[12px] text-kit-muted";

function Folded({ quoted }: { quoted: string }) {
  if (!quoted) return null;
  return (
    <details className="group">
      <summary
        className={`inline-flex cursor-pointer list-none items-center rounded-kit-sm border border-kit-line bg-white px-2 py-0.5 font-label text-[12px] text-kit-muted transition-colors hover:text-kit-text [&::-webkit-details-marker]:hidden ${focusRing}`}
      >
        <span className="group-open:hidden">··· quoted text and signature</span>
        <span className="hidden group-open:inline">hide quoted text</span>
      </summary>
      <p className="mt-2 text-[13px] leading-[1.6] break-words whitespace-pre-line text-kit-dim">{quoted}</p>
    </details>
  );
}

export function Thread({ messages, prospect, highlightId }: { messages: ThreadMessage[]; prospect: string; highlightId?: string }) {
  const firstIn = messages.findIndex((m) => m.direction === "in");
  const sequenced = messages.some((m) => m.direction === "out" && m.step !== null);
  const first = prospect.split(" ")[0];
  return (
    <ol className="flex flex-col gap-4">
      {messages.map((m, i) => {
        const mine = m.direction === "out";
        const waiting = m.id === highlightId;
        const { text, quoted } = splitQuoted(m.body);
        const subject = m.subject && i === messages.findIndex((x) => x.subject) ? m.subject.replace(/^re:\s*/i, "") : null;
        return (
          <li key={m.id} className="flex flex-col gap-4">
            {/* Meerko stops a sequence for anyone who answers. */}
            {i === firstIn && sequenced && (
              <div className="flex items-center gap-3 text-center font-label text-[12px] tracking-[0.5px] text-kit-muted uppercase">
                <span className="h-px min-w-4 flex-1 bg-kit-line" />
                Sequence stopped · {first} replied
                <span className="h-px min-w-4 flex-1 bg-kit-line" />
              </div>
            )}
            {mine ? (
              <div className="ml-6 flex w-auto max-w-[500px] flex-col gap-1.5 rounded-kit-lg border border-kit-line bg-white px-4 py-3 sm:ml-auto sm:w-full">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className={`${stamp} tracking-[0.5px] uppercase`}>You{m.step !== null && ` · step ${m.step + 1}`}</span>
                  <span className={stamp}>{when(m.sentAt)}</span>
                </div>
                {subject && <p className="text-[14px] font-semibold break-words text-kit-text">{subject}</p>}
                <p className="text-[14px] leading-[1.55] break-words whitespace-pre-line text-kit-muted">{text}</p>
                <Folded quoted={quoted} />
              </div>
            ) : (
              <div className={`flex w-full max-w-[560px] flex-col gap-1.5 rounded-kit-lg px-4 py-3 text-kit-text ${waiting ? "border-2 border-kit-accent bg-white" : "border border-kit-line bg-kit-surface"}`}>
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-[14px] font-semibold break-words">
                    {prospect}
                    {waiting && (
                      <Chip tone="outline" icon={Reply}>
                        needs reply
                      </Chip>
                    )}
                  </span>
                  <span className={stamp}>{when(m.sentAt)}</span>
                </div>
                {subject && <p className="text-[14px] font-semibold break-words">{subject}</p>}
                {text ? <p className="text-[15px] leading-[1.55] break-words whitespace-pre-line">{text}</p> : <p className="text-[14px] text-kit-muted italic">No message text</p>}
                <Folded quoted={quoted} />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
