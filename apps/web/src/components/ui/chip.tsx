import { CircleCheck, CircleDashed, CircleDot, CircleMinus, Hourglass, Reply, Send, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

const tones = {
  neutral: "bg-kit-soft text-kit-muted",
  strong: "bg-kit-soft text-kit-text",
  outline: "border border-kit-line-strong bg-white text-kit-text",
  /** Worth a look, but nothing to approve: white, with the yellow's ink. */
  note: "border border-kit-line-strong bg-white text-kit-accent-ink",
  /** Yellow: only for something waiting for the person's approval. */
  waiting: "bg-kit-accent-soft text-kit-accent-ink",
  /** Teal: only for a verified email or phone. */
  verified: "bg-kit-verified-soft text-kit-verified",
  success: "bg-kit-success-soft text-kit-success",
  info: "bg-kit-info-soft text-kit-info",
  danger: "bg-kit-danger-soft text-kit-danger",
} as const;
export type ChipTone = keyof typeof tones;

/** A small rounded label. Colour never carries the meaning alone, so it always has a word. */
export function Chip({ tone = "neutral", icon: Icon, children }: { tone?: ChipTone; icon?: LucideIcon; children: ReactNode }) {
  return (
    <span className={`inline-flex h-[26px] w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 font-sans text-[13px] font-medium tracking-normal whitespace-nowrap ${tones[tone]}`}>
      {Icon && <Icon aria-hidden className="size-[13px] shrink-0" />}
      {children}
    </span>
  );
}

const statuses = {
  verified: ["verified", CircleCheck],
  "not found": ["neutral", CircleMinus],
  unverified: ["strong", CircleDashed],
  probable: ["strong", CircleDashed],
  bounces: ["danger", TriangleAlert],
  "waiting for approval": ["waiting", Hourglass],
  sent: ["info", Send],
  replied: ["success", Reply],
  "needs reconnecting": ["danger", TriangleAlert],
  "mailbox paused": ["danger", TriangleAlert],
} as const satisfies Record<string, readonly [ChipTone, LucideIcon]>;
export type Status = keyof typeof statuses;

/** The chips whose word, icon and colour go together. */
export function StatusChip({ status }: { status: Status }) {
  const [tone, icon] = statuses[status];
  return (
    <Chip tone={tone} icon={icon}>
      {status}
    </Chip>
  );
}

/** A lead's stage in the pipeline (new, contacted, replied…): the same white chip for all of them. */
export function StageChip({ stage }: { stage: string }) {
  return (
    <Chip tone="outline" icon={CircleDot}>
      {stage}
    </Chip>
  );
}

/** The yellow count of things that need the person ("3" next to Inbox). */
export function CountBadge({ children }: { children: ReactNode }) {
  return <span className="inline-block rounded-full bg-kit-accent px-1.5 py-px text-center font-label text-[11px] leading-[1.4] font-medium text-kit-ink">{children}</span>;
}
