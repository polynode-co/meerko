"use client";

import { useEffect } from "react";

/** Opens the <details> the URL hash points at (e.g. /docs/mcp-tools#enroll_rows), on load and on hash changes. */
export function OpenOnHash() {
  useEffect(() => {
    const open = () => {
      const el = window.location.hash && document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      if (el instanceof HTMLDetailsElement) {
        el.open = true;
        // After Next.js restores the scroll position on load.
        setTimeout(() => el.scrollIntoView({ block: "start" }), 100);
      }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}
