"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Tells the CSS of the figures (figures.module.css) and of the pricing strip (plans.module.css) where they are, as
 * `data-view`: "ready" before they are first seen, then "on" while on screen and "off" once scrolled away (motion
 * pauses). Without JS there is no attribute, and they are drawn in their final state. `watch` picks the part that has to
 * be seen, when the whole is taller than a phone.
 */
export function InView({ className, watch, children }: { className?: string; watch?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<"ready" | "on" | "off">();
  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      const seen = entries.at(-1)!.isIntersecting;
      setView((v) => (seen ? "on" : v === "on" || v === "off" ? "off" : "ready"));
    }, { threshold: 0.35 });
    io.observe((watch && ref.current!.querySelector(watch)) || ref.current!);
    return () => io.disconnect();
  }, [watch]);
  return (
    <div ref={ref} data-view={view} className={className}>
      {children}
    </div>
  );
}
