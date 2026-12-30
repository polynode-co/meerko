"use client";

import { useEffect, useState } from "react";

/**
 * The sticky menu beside the steps: marks the step nearest the middle of the window. It measures where the steps are, at
 * most once a frame, because a fast scroll or a jump can skip the crossings an IntersectionObserver reports.
 */
export function StepMenu({ items }: { items: { id: string; name: string }[] }) {
  const [active, setActive] = useState<string>();
  useEffect(() => {
    let frame = 0;
    const mark = () => {
      frame = 0;
      const middle = window.innerHeight / 2;
      let nearest: string | undefined;
      let least = Infinity;
      for (const { id } of items) {
        const { top, bottom } = document.getElementById(id)!.getBoundingClientRect();
        const distance = Math.max(top - middle, middle - bottom, 0);
        if (distance < least) [nearest, least] = [id, distance];
      }
      setActive(nearest);
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(mark);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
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
