import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { Onboarding, OnboardingStep } from "@meerko/sdk";
import { buttonClass } from "@/components/app/ui";
import { STEP_HREF, STEP_TITLE } from "@/lib/onboarding";

/**
 * An empty page's answer to "what now", as in Antwork's first-run guide: until the first sequence starts, the one
 * getting-started step still missing, unless it's `skip` (the step this page itself is for, which its own empty
 * state already offers).
 */
export function NextStep({ onboarding, skip, why }: { onboarding: Onboarding; skip?: OnboardingStep; why?: Partial<Record<OnboardingStep, string>> }) {
  const step = onboarding.next_step;
  if (!step || step === skip) return null;
  return (
    <span className="flex flex-col items-center gap-2.5 rounded-lg border border-lk-line bg-lk-frame px-4 py-3 sm:flex-row sm:gap-4">
      <span className="flex flex-col gap-0.5 text-center sm:text-left">
        <span className="font-mono text-[10px] tracking-[1px] text-lk-dim uppercase">
          Next step · {onboarding.done_count} of {onboarding.steps.length} done
        </span>
        <span className="text-[13px] text-lk-fg">{why?.[step] ?? STEP_TITLE[step]}</span>
      </span>
      <Link href={STEP_HREF[step]} className={buttonClass("primary", "sm")}>
        {STEP_TITLE[step]} <ArrowRight />
      </Link>
    </span>
  );
}
