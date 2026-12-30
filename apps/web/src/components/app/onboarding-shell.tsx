import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/ui/brand";
import { Button, focusRing } from "@/components/ui/button";
import { Glow } from "@/components/ui/glow";

/** `short`: the label on a phone, where the footer has one line. */
interface Action {
  label: string;
  short?: string;
  run: () => void;
}

function Label({ label, short }: Action) {
  if (!short) return label;
  return (
    <>
      <span className="sm:hidden">{short}</span>
      <span className="hidden sm:inline">{label}</span>
    </>
  );
}

/**
 * The onboarding's frame: the progress bar (one entry of `progress` per numbered step, true once it's done or open), "Skip for
 * now", the page, and the footer with Back, a way to skip this page, and its next step.
 */
export function OnboardingShell({
  progress,
  onLeave,
  onBack,
  secondary,
  primary,
  children,
}: {
  progress: boolean[];
  /** "Skip for now". Left out on the last page. */
  onLeave?: () => void;
  onBack?: () => void;
  secondary?: Action | null;
  primary: Action & { icon: "arrow" | "check"; disabled?: boolean };
  children: ReactNode;
}) {
  return (
    // `data-ph-mask`: leads and emails are prospects' data, masked in replays.
    <div className="light relative isolate flex min-h-dvh flex-col bg-white font-sans text-kit-text">
      <Glow />
      <div className="flex shrink-0 gap-1.5 px-5 pt-4 sm:px-12 sm:pt-6" aria-hidden>
        {progress.map((on, i) => (
          <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 motion-reduce:transition-none ${on ? "bg-kit-ink" : "bg-white ring-1 ring-kit-line-strong ring-inset"}`} />
        ))}
      </div>
      <header className="flex min-h-[65px] sm:min-h-[69px] shrink-0 items-center justify-between gap-4 px-5 pt-5 pb-4 sm:px-12 sm:pt-[22px] sm:pb-[18px]">
        <span className="flex items-center gap-2">
          <LogoMark size={39} />
          <span className="font-head text-[26px] leading-none tracking-[-1px] text-kit-ink">meerko</span>
        </span>
        {onLeave && (
          <button type="button" onClick={onLeave} className={`rounded-sm py-1 text-[14px] text-kit-muted underline-offset-4 hover:text-kit-text hover:underline ${focusRing}`}>
            Skip for now
          </button>
        )}
      </header>

      <main data-ph-mask className="flex flex-1 flex-col px-5 pt-6 pb-10 sm:px-8 sm:pt-8">
        <div className="mx-auto flex w-full max-w-[760px] flex-col gap-6 sm:gap-7">{children}</div>
      </main>

      <footer className="sticky bottom-0 z-20 flex shrink-0 items-center gap-2 border-t border-kit-line bg-white px-5 pt-3 pb-5 max-[359px]:gap-0.5 max-[359px]:px-3 sm:gap-3.5 sm:px-12 sm:pt-[18px] sm:pb-[22px]">
        {onBack && (
          <Button onClick={onBack} icon={<ArrowLeft aria-hidden />}>
            <span className="max-[359px]:sr-only">Back</span>
          </Button>
        )}
        <span className="flex-1" />
        {secondary && (
          <Button variant="ghost" onClick={secondary.run}>
            <Label {...secondary} />
          </Button>
        )}
        {!primary.disabled && (
          <span className="hidden font-label text-[12px] text-kit-muted sm:inline" aria-hidden>
            press Enter ↵
          </span>
        )}
        <Button variant="accent" marked onClick={primary.run} disabled={primary.disabled} trailing={primary.icon === "check" ? <Check aria-hidden /> : <ArrowRight aria-hidden />}>
          <Label {...primary} />
        </Button>
      </footer>
    </div>
  );
}
