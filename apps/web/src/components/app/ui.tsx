import type { ReactNode } from "react";

// The workspace's own small pieces: the page box and two formatters. Everything with a look is in components/ui.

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
