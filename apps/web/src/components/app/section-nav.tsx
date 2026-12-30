"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";
import { focusRing } from "@/components/ui/button";
import { capsLabel } from "@/components/ui/card";

export interface NavGroup {
  label: string;
  /** `icon` is a drawn one: the server can't pass a component to a client one. */
  items: { id: string; name: string; icon: ReactElement; count?: number }[];
}

/** How far down a section counts as the one being read. */
const READING_LINE = 160;

/**
 * Settings' parts as in-page links, the one being read marked: a column beside them on desktop, a scrolling row that
 * stays under the phone's bar.
 */
export function SectionNav({ label, groups }: { label: string; groups: NavGroup[] }) {
  const nav = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState<string>();
  // Clear over the glow at the top of the page, white once the page scrolls under it.
  const [stuck, setStuck] = useState(false);
  const ids = groups.flatMap((g) => g.items.map((i) => i.id)).join();

  useEffect(() => {
    const read = () => {
      const found = ids.split(",").flatMap((id) => document.getElementById(id) ?? []);
      // At the very bottom the last parts can't reach the line: the one in the address wins, else the last.
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2 && window.scrollY > 0;
      const asked = found.find((el) => el.id === window.location.hash.slice(1));
      const top = (el: HTMLElement) => el.getBoundingClientRect().top;
      const last = found.filter((el) => top(el) <= READING_LINE).at(-1);
      // Slack and CRM sit side by side on a wide screen: the one in the address wins, else the first.
      const beside = last && found.filter((el) => Math.abs(top(el) - top(last)) < 2);
      const passed = beside && (beside.find((el) => el === asked) ?? beside[0]);
      const next = atEnd ? (asked && asked.getBoundingClientRect().top >= 0 ? asked : found.at(-1)) : (passed ?? found[0]);
      setCurrent(next?.id);
      setStuck((nav.current?.getBoundingClientRect().top ?? 100) <= 57);
    };
    read();
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    window.addEventListener("hashchange", read);
    return () => {
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
      window.removeEventListener("hashchange", read);
    };
  }, [ids]);

  // On a phone, keep the marked link in sight in its row.
  useEffect(() => {
    const row = nav.current;
    const link = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && link && row.scrollWidth > row.clientWidth) row.scrollTo?.({ left: ids.startsWith(`${current},`) ? 0 : link.offsetLeft - 24 });
  }, [current, ids]);

  return (
    <nav
      ref={nav}
      aria-label={label}
      className={`relative -mx-4 overflow-x-auto px-4 [scrollbar-width:none] max-lg:sticky max-lg:top-14 max-lg:z-20 max-lg:py-2 sm:-mx-8 sm:px-8 lg:mx-0 lg:overflow-visible lg:px-0 ${stuck ? "max-lg:border-b max-lg:border-kit-line max-lg:bg-white" : ""}`}
    >
      <div className="flex gap-1 lg:sticky lg:top-6 lg:flex-col lg:gap-5">
        {groups.map((g) => (
          <div key={g.label} role="group" aria-label={g.label} className="flex shrink-0 items-center gap-1 max-lg:not-first:ml-2 lg:flex-col lg:items-stretch">
            <span aria-hidden className={`px-2.5 ${capsLabel}`}>
              {g.label}
            </span>
            <ul className="flex gap-1 lg:flex-col lg:gap-0.5">
              {g.items.map(({ id, name, icon, count }) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    aria-current={current === id ? "true" : undefined}
                    className={`flex h-9 items-center gap-2.5 rounded-kit-sm px-2.5 text-[14px] whitespace-nowrap transition-colors focus-visible:!outline-offset-[-2px] ${focusRing} ${current === id ? "bg-kit-ink/5 font-semibold text-kit-text" : "text-kit-muted hover:bg-kit-ink/5 hover:text-kit-text"}`}
                  >
                    <span className="shrink-0 [&>svg]:size-4">{icon}</span>
                    <span className="flex-1">{name}</span>
                    {!!count && <span className="font-label text-[12px] font-normal">{count}</span>}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
