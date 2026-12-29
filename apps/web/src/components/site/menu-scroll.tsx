"use client";

import { useEffect, useRef } from "react";

/** The side menu's scroll box. It opens with the current page in view when that page is further down the list. */
export function MenuScroll({ className, children }: { className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    const current = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!box || !current) return;
    const below = current.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom;
    // Moves the box only, never the page. A third of its height leaves the next links in view too.
    if (below > -40) box.scrollTop += below + box.clientHeight / 3;
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
