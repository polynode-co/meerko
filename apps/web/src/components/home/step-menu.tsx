"use client";

import { useEffect, useState } from "react";

/** The sticky menu beside the steps: marks the step in the middle of the window. */
export function StepMenu({ items }: { items: { id: string; name: string }[] }) {
  const [active, setActive] = useState<string>();
  useEffect(() => {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: "-45% 0px -45% 0px" });
    for (const { id } of items) io.observe(document.getElementById(id)!);
    return () => io.disconnect();
  }, [items]);
  return (
    <nav aria-label="Steps" className="sticky top-[130px] hidden w-[217px] shrink-0 flex-col gap-5 self-start lg:flex">
      {items.map(({ id, name }) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={active === id ? "step" : undefined}
          className={`mx-2 border-b pt-2 pb-1 text-[24px] leading-[1.25] tracking-[-0.7px] transition hover:text-[#0a0a0a] ${active === id ? "border-[#0a0a0a] text-[#0a0a0a]" : "border-[#c7c7c7] text-[#757575]"}`}
        >
          {name}
        </a>
      ))}
    </nav>
  );
}
