"use client";

import { ArrowRight, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { SearchEntry } from "@/lib/docs";

/** Docs search over page titles, MCP tools and CLI commands. ⌘K (or Ctrl+K) focuses it; the arrows, Enter and Escape work the list. */
export function DocsSearch({ entries, size = "sm" }: { entries: SearchEntry[]; size?: "sm" | "lg" }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useId();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && input.current?.offsetParent) {
        e.preventDefault();
        input.current.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (terms.length === 0) return [];
    return entries
      .map((e) => {
        const title = e.title.toLowerCase();
        const hay = `${title} ${e.text.toLowerCase()}`;
        if (!terms.every((t) => hay.includes(t))) return null;
        return { e, score: terms.filter((t) => title.includes(t)).length * 2 + (title.startsWith(terms[0]!) ? 1 : 0) };
      })
      .filter((r): r is { e: SearchEntry; score: number } => !!r)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((r) => r.e);
  }, [q, entries]);

  const move = (to: number) => {
    const next = Math.max(0, to);
    setActive(next);
    document.getElementById(`${list}-${next}`)?.scrollIntoView({ block: "nearest" });
  };

  const lg = size === "lg";
  const shown = open && q.trim() !== "";
  return (
    <div className="relative w-full">
      <label
        className={`flex items-center rounded-[10px] border border-(--line-strong) bg-white focus-within:border-(--accent-ink) focus-within:ring-1 focus-within:ring-(--accent-ink) ${lg ? "h-14 gap-3 px-[15px]" : "h-10 gap-3 px-[15px]"}`}
      >
        <Search aria-hidden className={`shrink-0 text-(--text-muted) ${lg ? "size-[18px]" : "size-4"}`} />
        <input
          ref={input}
          role="combobox"
          aria-expanded={shown}
          aria-controls={list}
          aria-autocomplete="list"
          aria-activedescendant={shown && results[active] ? `${list}-${active}` : undefined}
          autoComplete="off"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") move(Math.min(active + 1, results.length - 1));
            else if (e.key === "ArrowUp") move(active - 1);
            else if (e.key === "Enter") {
              const r = results[active];
              if (r) window.location.href = r.href;
            } else if (e.key === "Escape") input.current?.blur();
            else return;
            e.preventDefault();
          }}
          placeholder={lg ? "Search the docs, e.g. “send window” or enroll_rows" : "Search docs"}
          aria-label="Search the docs"
          // The frame around it shows the focus. 16px on a phone, or iOS zooms in on the field.
          className={`min-w-0 flex-1 bg-transparent text-ellipsis text-(--ink) placeholder:text-(--text-muted) focus-visible:outline-none max-sm:text-[16px] ${lg ? "sm:text-[15px]" : "sm:text-[14px]"}`}
        />
        <kbd className="hidden rounded-[5px] border border-(--line) bg-(--surface) px-1.5 text-[12px] leading-[18px] text-(--text-muted) sm:block">⌘K</kbd>
      </label>
      {shown && (
        <div className={`absolute top-full left-0 z-30 mt-2 overflow-hidden rounded-[10px] border border-(--line-strong) bg-white shadow-[0_12px_32px_rgb(0_0_0/0.14)] ${lg ? "right-0" : "w-[min(380px,100%)] lg:w-[380px]"}`}>
          {results.length === 0 && (
            <p role="status" className="px-4 py-3 text-[14px] leading-6 text-(--text-muted)">
              Nothing found for “{q}”.
            </p>
          )}
          <ul id={list} role="listbox" aria-label="Results" className="max-h-[min(560px,70dvh)] overflow-y-auto">
            {results.map((r, i) => (
              <li key={r.href + r.title} id={`${list}-${i}`} role="option" aria-selected={i === active}>
                <a href={r.href} tabIndex={-1} onMouseEnter={() => setActive(i)} className={`flex items-center gap-3 px-[15px] py-2.5 ${i === active ? "bg-(--accent-soft)" : ""}`}>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={`text-(--ink) ${r.kind === "Page" ? "text-[14px] leading-5 font-semibold" : "font-mono text-[13px] leading-5 break-words"}`}>{r.title}</span>
                    <span className="truncate text-[13px] leading-5 text-(--text-muted)">{r.text}</span>
                  </span>
                  <span className="shrink-0 text-[13px] text-(--text-muted)">{r.kind}</span>
                  {i === active && <ArrowRight aria-hidden className="size-3.5 shrink-0 text-(--accent-ink)" />}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
