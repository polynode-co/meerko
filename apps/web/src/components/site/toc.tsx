"use client";

import { useEffect, useState } from "react";

/** "On this page": the section in view gets the yellow bar. */
export function Toc({ items }: { items: [id: string, label: string][] }) {
  const [active, setActive] = useState(items[0]?.[0]);
  useEffect(() => {
    const els = items.map(([id]) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-96px 0px -60% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [items]);
  return (
    <nav aria-label="On this page">
      <p className="mb-2.5 text-[13px] leading-5 font-semibold text-(--ink)">On this page</p>
      <ul className="flex flex-col">
        {items.map(([id, label]) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={active === id ? "location" : undefined}
              className={`block border-l-2 py-[7px] pl-3 text-[14px] leading-5 transition ${active === id ? "border-(--accent-line) font-medium text-(--ink)" : "border-(--line) text-(--text-muted) hover:text-(--ink)"}`}
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
