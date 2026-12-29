import Image from "next/image";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui/brand";
import { Glow } from "@/components/ui/glow";

// The frames of the signed-out pages. They bring the page's <main>, the logo and the glow.

const quietLinks = "text-[14px] leading-[1.6] text-kit-muted [&_a]:underline-offset-4 [&_a]:hover:text-kit-text [&_a]:hover:underline";

/** The lookout scene beside the form, which has the page to itself on a phone or a tablet. `footer` is the line at the bottom. */
export function AuthSplit({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="light relative isolate flex min-h-dvh bg-white font-sans text-kit-text">
      <Glow className="lg:hidden" />
      <aside className="relative isolate hidden w-1/2 shrink-0 flex-col gap-24 overflow-hidden border-r border-kit-line px-12 py-[33px] lg:flex">
        <Glow />
        <Image src="/kit/lookout-dawn.webp" alt="" width={1584} height={562} priority className="absolute inset-x-0 bottom-0 -z-10 h-[62%] w-full object-cover object-right-bottom" />
        <Logo />
        <div className="flex flex-col gap-3">
          <p className="font-label text-[13px] leading-[1.5] text-kit-accent-ink">Open source · Your own inbox · Works in Claude Code</p>
          <p className="max-w-[560px] font-head text-[40px] leading-[1.08] font-semibold tracking-[-1.6px] text-kit-text xl:text-[48px] xl:tracking-[-2px]">Always on the lookout for your next reply.</p>
        </div>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="px-5 pt-[26px] sm:px-12 sm:pt-[33px] lg:hidden">
          <Logo />
        </div>
        <div className="flex flex-1 justify-center px-5 pt-[54px] pb-6 sm:items-center sm:px-12">
          <div className="flex w-full max-w-[420px] flex-col gap-5">{children}</div>
        </div>
        {footer && <div className={`px-5 pb-8 text-center lg:pb-10 [&_a]:font-medium [&_a]:text-kit-text ${quietLinks}`}>{footer}</div>}
      </main>
    </div>
  );
}

/** One thing in the middle of the page, up to `width`. `below` sits under it; `footer` is a row of links at the bottom. */
export function AuthCentred({ children, below, footer, width = 420 }: { children: ReactNode; below?: ReactNode; footer?: ReactNode; width?: number }) {
  return (
    <div className="light relative isolate flex min-h-dvh flex-col bg-white font-sans text-kit-text">
      <Glow size="hero" />
      <header className="px-5 pt-[26px] pb-10 sm:px-12 sm:pt-[33px] sm:pb-7">
        <Logo />
      </header>
      <main className="flex flex-1 flex-col items-center gap-7 px-5 pt-4 pb-10 sm:justify-center">
        <div style={{ maxWidth: width }} className="flex w-full flex-col gap-5">
          {children}
        </div>
        {below}
      </main>
      {footer && <footer className={`flex flex-wrap justify-center gap-x-6 gap-y-2 px-5 pb-7 ${quietLinks}`}>{footer}</footer>}
    </div>
  );
}
