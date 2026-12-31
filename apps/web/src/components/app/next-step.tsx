import { ArrowRight } from "lucide-react";
import type { Onboarding, OnboardingStep } from "@meerko/sdk";
import { ButtonLink } from "@/components/ui/button";
import { capsLabel } from "@/components/ui/card";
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
    <div data-asks-mailbox={step === "connect_mailbox" || undefined} className="flex w-full flex-col gap-3 rounded-kit border border-kit-line bg-white px-4 py-3 text-left sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className={capsLabel}>
          Next step · {onboarding.done_count} of {onboarding.steps.length} done
        </span>
        <span className="text-[14px] leading-[1.35] text-kit-text">{why?.[step] ?? STEP_TITLE[step]}</span>
      </span>
      <ButtonLink href={STEP_HREF[step]} variant="accent" icon={<ArrowRight aria-hidden />} className="max-sm:w-full">
        {STEP_TITLE[step]}
      </ButtonLink>
    </div>
  );
}
