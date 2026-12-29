"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Tells the figures' CSS (figures.module.css) where they are, as `data-view`: "ready" before they are first seen, then
 * "on" while on screen and "off" once scrolled away (motion pauses). Without JS there is no attribute, and the figures
 * are drawn in their final state.
 */
export function InView({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<"ready" | "on" | "off">();
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setView((v) => (e!.isIntersecting ? "on" : v === "on" || v === "off" ? "off" : "ready")), { threshold: 0.35 });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} data-view={view} className={className}>
      {children}
    </div>
  );
}
