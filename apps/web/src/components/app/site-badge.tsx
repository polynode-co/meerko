"use client";

import { useState } from "react";

/** A site's favicon (via /favicon-for), or its initial when it has none. */
export function SiteIcon({ host, name, size = 28 }: { host: string; name: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size };
  if (failed) {
    return (
      <span style={box} className="inline-flex shrink-0 items-center justify-center rounded-[5px] bg-kit-accent font-head text-[0.7em] font-bold text-kit-ink" aria-hidden>
        {name.charAt(0)}
      </span>
    );
  }
  return (
    // A plain img: the icon comes from our own route, at its native size, and may 404.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      // The 404 can arrive before React does, and then onError never runs.
      ref={(img) => {
        if (img?.complete && !img.naturalWidth) setFailed(true);
      }}
      src={`/favicon-for?domain=${encodeURIComponent(host)}`}
      alt=""
      style={box}
      className="shrink-0 rounded-[5px] bg-white p-0.5"
      onError={() => setFailed(true)}
    />
  );
}

/** The site as a small chip (icon + domain) that never wraps: long domains are cut with an ellipsis. */
export function SiteChip({ host, name }: { host: string; name: string }) {
  return (
    <span title={host} className="inline-flex max-w-full items-center gap-2 self-start rounded-kit border border-kit-line bg-white px-2 py-1.5">
      <SiteIcon host={host} name={name} size={20} />
      <span className="truncate font-label text-[13px] text-kit-text">{host}</span>
    </span>
  );
}
