"use client";

import { useEffect, useRef } from "react";
import { Tabs, type TabItem } from "@/components/ui/tabs";

/** The stage filter of a lead table. On a phone it runs edge to edge and scrolls, starting with the picked stage in view. */
export function StageTabs({ items, value }: { items: TabItem[]; value: string }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const nav = root.current?.querySelector("nav");
    const on = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !on) return;
    const n = nav.getBoundingClientRect();
    const o = on.getBoundingClientRect();
    if (o.right > n.right || o.left < n.left) nav.scrollLeft += o.left - n.left - (n.width - o.width) / 2;
  }, [value]);
  return (
    <div ref={root} className="min-w-0 max-md:-mx-4 max-md:border-b max-md:border-kit-line max-md:pb-1.5">
      <Tabs label="Stage" items={items} value={value} className="max-md:!w-full max-md:!rounded-none max-md:!border-0 max-md:!bg-transparent max-md:!px-4 max-md:!py-0" />
    </div>
  );
}
