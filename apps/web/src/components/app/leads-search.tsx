"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { SearchInput } from "@/components/ui/field";

/** How long to wait after the last letter before searching. */
const PAUSE = 350;

/** The search box of a leads table. The search lives in the page's address, so reload and back keep it. */
export function LeadsSearch({ search, found, stage, keep }: { search: string; found: number; stage?: string; keep: { stage?: string; sort?: string } }) {
  const router = useRouter();
  const [text, setText] = useState(search);
  const [searching, start] = useTransition();
  // What this box last put in the address. Anything else there came from a link, or from going back.
  const sent = useRef(search);
  useEffect(() => {
    if (searching || search === sent.current) return;
    sent.current = search;
    setText(search);
  }, [search, searching]);

  const { stage: keepStage, sort } = keep;
  const go = (typed: string) => {
    const q = typed.trim();
    if (q === sent.current) return;
    sent.current = q;
    // A new search starts on its first page.
    const params = Object.entries({ q, stage: keepStage, sort }).filter((e): e is [string, string] => !!e[1]);
    start(() => router.replace(`?${new URLSearchParams(params)}`, { scroll: false }));
  };
  const latest = useRef(go);
  latest.current = go;
  useEffect(() => {
    const timer = setTimeout(() => latest.current(text), PAUSE);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(text);
      }}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 max-md:pb-3"
    >
      <SearchInput
        aria-label="Search these leads"
        placeholder="Search name, company, email or title"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={200}
        autoComplete="off"
        wrapClassName="md:!w-[340px]"
      />
      <span role="status" className="text-[14px] text-kit-muted">
        {searching ? "Searching…" : search && `${found.toLocaleString("en")} ${found === 1 ? "lead" : "leads"} found${stage ? ` at the ${stage} stage` : ""}`}
      </span>
    </form>
  );
}
