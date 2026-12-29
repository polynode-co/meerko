"use client";

import { type ReactNode, useEffect, useState } from "react";

/** The fixed header: clear over the top of the hero, on a light blurred background once the page scrolls under it. */
export function HeaderBar({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 16);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <header className="fixed inset-x-0 top-0 z-40 h-[68px] lg:h-[90px]">
      <div aria-hidden className={`absolute inset-0 bg-white/86 backdrop-blur-lg transition-opacity duration-300 motion-reduce:transition-none ${scrolled ? "opacity-100" : "opacity-0"}`} />
      {children}
    </header>
  );
}
