import type { ReactNode } from "react";

/** A drawing of another app's window beside a page's title: its logo, its name, "Example data". Hidden from screen readers. */
export function ExampleWindow({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div aria-hidden className="w-full min-w-0 overflow-hidden rounded-[14px] border border-(--line) bg-white shadow-[0_16px_40px_#0a0a0a0d]">
      <div className="flex min-h-12 items-center gap-2.5 border-b border-(--line) px-[17px] py-2.5 text-[13px] leading-5">
        {icon}
        <span className="min-w-0 flex-1 truncate font-medium text-(--ink)">{title}</span>
        <span className="shrink-0 text-(--text-muted)">Example data</span>
      </div>
      {children}
    </div>
  );
}
