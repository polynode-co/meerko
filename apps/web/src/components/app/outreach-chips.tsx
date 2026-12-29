import {
  CalendarClock,
  CalendarOff,
  CircleDashed,
  CircleMinus,
  CirclePause,
  CirclePlay,
  CircleQuestionMark,
  Forward,
  Mail,
  MailX,
  Pencil,
  Tag,
  ThumbsUp,
  TriangleAlert,
  UserX,
  type LucideIcon,
} from "lucide-react";
import { Chip, type ChipTone } from "@/components/ui/chip";
import { label } from "./ui";

// The chips the inbox and the sequence pages share: a reply's intent, a sequence's status and "Email 2".

const intents: Record<string, readonly [ChipTone, LucideIcon]> = {
  interested: ["success", ThumbsUp],
  question: ["info", CircleQuestionMark],
  referral: ["info", Forward],
  not_now: ["neutral", CalendarClock],
  not_interested: ["neutral", CircleMinus],
  wrong_person: ["neutral", UserX],
  out_of_office: ["neutral", CalendarOff],
  bounce: ["danger", TriangleAlert],
  unsubscribe: ["neutral", MailX],
};

export function IntentChip({ intent }: { intent: string | null }) {
  const [tone, icon] = (intent && intents[intent]) || (["neutral", intent ? Tag : CircleDashed] as const);
  return (
    <Chip tone={tone} icon={icon}>
      {intent ? label(intent) : "unclassified"}
    </Chip>
  );
}

const statuses: Record<string, readonly [ChipTone, LucideIcon, string]> = {
  active: ["success", CirclePlay, "sending"],
  paused: ["outline", CirclePause, "paused"],
  draft: ["neutral", Pencil, "draft"],
};

export function SequenceStatusChip({ status }: { status: string }) {
  const [tone, icon, text] = statuses[status] ?? (["neutral", CircleDashed, status] as const);
  return (
    <Chip tone={tone} icon={icon}>
      {text}
    </Chip>
  );
}

export function EmailChip({ n }: { n: number }) {
  return (
    <Chip tone="outline" icon={Mail}>
      Email {n}
    </Chip>
  );
}
