import { useLayoutEffect, type RefObject } from "react";

export type Side = "bottom" | "top" | "right";
export type Align = "start" | "center" | "end";

/** What a floating panel needs in its class: it's a popover, whose browser styles centre it. */
export const floating = "fixed inset-auto m-0";

const EDGE = 8;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));

/**
 * Keeps an open `panel` next to its `anchor`, on `side` if there's room and on another side if not, inside the window.
 * The panel needs `popover="manual"`, which lifts it above the page and any open dialog while it stays where it is in
 * the document, so nothing that scrolls cuts it off.
 */
export function useFloating(open: boolean, anchor: RefObject<HTMLElement | null>, panel: RefObject<HTMLElement | null>, { side, align, gap }: { side: Side; align: Align; gap: number }) {
  useLayoutEffect(() => {
    const [a, p] = [anchor.current, panel.current];
    if (!open || !a || !p) return;
    if (p.showPopover && !p.matches(":popover-open")) p.showPopover();
    const place = () => {
      const r = a.getBoundingClientRect();
      const [vw, vh] = [document.documentElement.clientWidth, window.innerHeight];
      const w = p.offsetWidth;
      // Its full height, also while a max-height is on.
      const h = p.scrollHeight + p.offsetHeight - p.clientHeight;
      let x: number, y: number, room: number;
      if (side === "right" && r.right + gap + w <= vw - EDGE) {
        room = vh - 2 * EDGE;
        x = r.right + gap;
        y = align === "end" ? r.bottom - h : align === "center" ? r.top + (r.height - h) / 2 : r.top;
        y = clamp(y, EDGE, Math.max(EDGE, vh - EDGE - h));
      } else {
        const above = r.top - gap - EDGE;
        const below = vh - r.bottom - gap - EDGE;
        const up = side === "top" ? h <= above || above >= below : h > below && above > below;
        room = up ? above : below;
        y = up ? r.top - gap - Math.min(h, room) : r.bottom + gap;
        x = align === "end" ? r.right - w : align === "center" ? r.left + (r.width - w) / 2 : r.left;
      }
      p.style.left = `${clamp(x, EDGE, Math.max(EDGE, vw - EDGE - w))}px`;
      p.style.top = `${y}px`;
      p.style.maxHeight = `${room}px`;
    };
    place();
    const onScroll = (e: Event) => !p.contains(e.target as Node) && place();
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", place);
    const sizes = new ResizeObserver(place);
    sizes.observe(a);
    sizes.observe(p);
    return () => {
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", place);
      sizes.disconnect();
    };
  }, [open, anchor, panel, side, align, gap]);
}
