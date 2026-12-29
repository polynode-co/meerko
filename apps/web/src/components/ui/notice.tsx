import { Bot, CircleCheck, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** `waiting` is yellow, so it's only for something that needs the person's approval; a plain note is `info`. */
export type NoticeTone = "info" | "waiting" | "success" | "error";

const looks: Record<NoticeTone, { box: string; ink: string; icon: LucideIcon }> = {
  info: { box: "border-kit-line bg-white", ink: "text-kit-muted", icon: Info },
  waiting: { box: "border-kit-accent bg-kit-accent-soft", ink: "text-kit-accent-ink", icon: TriangleAlert },
  success: { box: "border-kit-success bg-kit-success-soft", ink: "text-kit-success", icon: CircleCheck },
  error: { box: "border-kit-danger bg-kit-danger-soft", ink: "text-kit-danger", icon: TriangleAlert },
};

/** One line about what is happening and what to do. `action` is a link or a small button on the right. */
export function Notice({ tone = "info", title, icon, action, children, className = "" }: { tone?: NoticeTone; title?: ReactNode; icon?: LucideIcon; action?: ReactNode; children?: ReactNode; className?: string }) {
  const look = looks[tone];
  const Icon = icon ?? look.icon;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2.5 rounded-kit border px-4 py-3 text-[14px] leading-5 text-kit-text ${look.box} ${className}`}>
      <Icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${look.ink}`} />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-52 break-words">
          {title && <span className="mr-2 font-semibold">{title}</span>}
          <span className={title ? "text-kit-muted" : undefined}>{children}</span>
        </div>
        {action && <div className="shrink-0 font-semibold">{action}</div>}
      </div>
    </div>
  );
}

/** What came of a form or a button, as a plain line with its icon: beside the button, in a dialog or along the bottom of a card. */
export function Outcome({ ok = false, children, className = "" }: { ok?: boolean; children: ReactNode; className?: string }) {
  const Icon = ok ? CircleCheck : TriangleAlert;
  return (
    <p role={ok ? "status" : "alert"} className={`flex items-start gap-2 text-[14px] leading-5 ${ok ? "text-kit-success" : "text-kit-danger"} ${className}`}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

/** A note with a small label, a title and a sentence. `info` is white, with the label in the yellow's ink. */
export function Callout({ tone = "info", label, title, icon, children }: { tone?: NoticeTone; label?: ReactNode; title?: ReactNode; icon?: LucideIcon; children?: ReactNode }) {
  const look = looks[tone];
  const Icon = icon ?? look.icon;
  const ink = tone === "info" ? "text-kit-accent-ink" : look.ink;
  return (
    <div role={tone === "error" ? "alert" : undefined} className={`flex items-start gap-3 rounded-kit border px-4 py-3.5 ${look.box}`}>
      <Icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${ink}`} />
      <div className="flex min-w-0 flex-1 flex-col gap-[3px] break-words">
        {label && <span className={`font-label text-[12px] leading-[1.6] font-medium tracking-[1px] uppercase ${ink}`}>{label}</span>}
        {title && <span className="text-[15px] leading-[1.5] font-semibold text-kit-text">{title}</span>}
        {children && <div className={title || label ? "text-[14px] leading-[1.5] text-kit-muted" : "text-[15px] leading-[1.6] text-kit-text"}>{children}</div>}
      </div>
    </div>
  );
}

/** "Or ask your agent": something the person's AI can do from here, with the words to say to it. */
export function AgentHint({ children, command }: { children: ReactNode; command: string }) {
  return (
    <div className="flex items-start gap-3 rounded-kit border border-kit-line bg-white px-4 py-3 text-left text-[14px] leading-[1.45] text-kit-text">
      <Bot aria-hidden className="mt-0.5 size-4 shrink-0 text-kit-accent-ink" />
      <span className="flex min-w-0 flex-col gap-1">
        <span>{children}</span>
        <span className="font-label text-[13px] break-words text-kit-accent-ink">“{command}”</span>
      </span>
    </div>
  );
}
