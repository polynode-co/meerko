import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { buttonClass as kitButton, type ButtonVariant } from "@/components/ui/button";
import { capsLabel } from "@/components/ui/card";
import { Chip, CountBadge, type ChipTone } from "@/components/ui/chip";
import { EmptyState as KitEmptyState } from "@/components/ui/empty-state";
import { fieldClass, labelClass } from "@/components/ui/field";
import { eyebrowClass, PageHeading } from "@/components/ui/heading";
import { Notice as KitNotice } from "@/components/ui/notice";
import { thText as kitThText } from "@/components/ui/table";

/**
 * The workspace's own pieces (the page box, tones for stages and intents, small formatters), and the names its pages
 * used before components/ui existed. The old names only pass on to the kit, so there is one look; new and moved code
 * imports from components/ui directly.
 */

/** The padding and rhythm of every workspace page. */
export function Page({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto flex w-full max-w-[1280px] min-w-0 flex-col gap-5 px-4 pt-5 pb-10 sm:px-8 lg:pt-7 ${className}`}>{children}</div>;
}

export const label = (s: string) => s.replace(/_/g, " ");

export function formatWhen(iso: string) {
  const d = new Date(iso);
  const mins = Math.round((Date.now() - d.getTime()) / 60_000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins} min`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)} h`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

// ---- The old names ------------------------------------------------------------------------------------------------

export { AgentHint } from "@/components/ui/notice";
export { Card, CardHead, cardTitle, headLink } from "@/components/ui/card";
export { PageHeading as PageHeader };

/** → capsLabel in ui/card. */
export const monoLabel = capsLabel;
/** → eyebrowClass in ui/heading. */
export const crumb = eyebrowClass;
/** → Th and Td in ui/table. */
export const thText = kitThText;
export const th = `px-4 py-2.5 ${kitThText}`;
export const td = "px-4 py-3 text-[14px] text-kit-text";
/** → TextInput, Textarea and Select in ui/field. */
export const field = fieldClass;
export const fieldLabel = labelClass;

const pillTones = {
  neutral: "neutral",
  /** Worth a look: in progress, a question. */
  amber: "note",
  /** A good signal (interested, sending). */
  signal: "success",
  /** Where a lead is in the pipeline. */
  solid: "outline",
  blue: "info",
  red: "danger",
} as const satisfies Record<string, ChipTone>;
export type PillTone = keyof typeof pillTones;

/** → Chip, StatusChip and StageChip in ui/chip. */
export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: PillTone }) {
  return <Chip tone={pillTones[tone]}>{children}</Chip>;
}

export const stageTone: Record<string, PillTone> = { new: "solid", contacted: "solid", replied: "solid", meeting: "solid", won: "solid", lost: "solid" };

export const intentTone: Record<string, PillTone> = {
  interested: "signal",
  question: "blue",
  referral: "blue",
  not_now: "neutral",
  not_interested: "neutral",
  wrong_person: "neutral",
  other: "neutral",
  out_of_office: "neutral",
  bounce: "red",
  unsubscribe: "neutral",
};

const oldButtons = { primary: "primary", secondary: "outline", ghost: "ghost", lime: "accent", danger: "danger" } as const satisfies Record<string, ButtonVariant>;

/** → Button and ButtonLink in ui/button. Careful: the old "secondary" is the kit's "outline", and "lime" its "accent". */
export function buttonClass(variant: keyof typeof oldButtons = "secondary", size: "md" | "sm" = "md") {
  return kitButton(oldButtons[variant], size);
}

/** → CountBadge in ui/chip. */
export const Count = CountBadge;

/** → EmptyState in ui/empty-state. */
export function EmptyState({ icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <KitEmptyState icon={icon} title={title}>
      {children}
    </KitEmptyState>
  );
}

/** → Notice in ui/notice, with a tone. */
export function Notice({ ok, children, className }: { ok: boolean; children: ReactNode; className?: string }) {
  return (
    <KitNotice tone={ok ? "success" : "error"} className={className}>
      {children}
    </KitNotice>
  );
}
