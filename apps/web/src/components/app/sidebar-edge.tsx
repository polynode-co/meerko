"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from "react";
import { floating, useFloating } from "@/components/ui/floating";
import { WIDTH, type SidebarSize } from "@/lib/sidebar-state";

/** The collapsed sidebar's width, its hairline included. */
const RAIL = 65;
/** The most of the window an open sidebar takes, so the page beside it keeps its layout in a narrow one. */
const SHARE = 0.3;
/** How long the sidebar's width animation takes (its `duration-150`). */
const SNAP_MS = 150;
const TIP_MS = 600;
const STEP = 16;

/** The sidebar's width as CSS. The limit is in CSS too, because the server doesn't know the window. */
export const sidebarWidth = ({ collapsed, width }: SidebarSize) => (collapsed ? `${RAIL}px` : `min(${width}px, ${SHARE * 100}vw)`);

const onResize = (run: () => void) => {
  window.addEventListener("resize", run);
  return () => window.removeEventListener("resize", run);
};
/** The largest width this window allows. */
const largest = () => Math.max(WIDTH.min, Math.min(WIDTH.max, Math.floor(window.innerWidth * SHARE)));

/** A drag: "snapping" for the moment the width animates to or from the rail, otherwise it follows the pointer exactly. */
export type Drag = "following" | "snapping" | null;

/**
 * The sidebar's right edge: drag it to change the width, or past half the smallest width to collapse to the rail and
 * back. It goes in the sidebar's positioned box, which must not clip it. While `drag` is "following", that box and
 * anything moving with it must not animate.
 */
export function SidebarEdge({ size, onSize, drag, onDrag }: { size: SidebarSize; onSize: (size: SidebarSize) => void; drag: Drag; onDrag: (drag: Drag) => void }) {
  const max = useSyncExternalStore(onResize, largest, () => WIDTH.max);
  const shown = size.collapsed ? RAIL : Math.min(size.width, max);
  const open = (width: number) => onSize({ collapsed: false, width: Math.round(Math.max(WIDTH.min, Math.min(max, width))) });

  const start = useRef<{ x: number; shown: number; width: number; moved: boolean } | null>(null);
  const snap = useRef<number>(undefined);
  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    const { style } = document.documentElement;
    style.cursor = "col-resize";
    style.setProperty("user-select", "none");
    style.setProperty("-webkit-user-select", "none");
    return () => {
      window.clearTimeout(snap.current);
      for (const name of ["cursor", "user-select", "-webkit-user-select"]) style.removeProperty(name);
    };
  }, [dragging]);

  const down = (e: PointerEvent<HTMLElement>) => {
    hideTip();
    if (e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, shown, width: size.width, moved: false };
    onDrag("following");
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    pointerY.current = e.clientY - e.currentTarget.getBoundingClientRect().top;
    const from = start.current;
    if (!from || (!from.moved && e.clientX === from.x)) return;
    from.moved = true;
    const width = from.shown + e.clientX - from.x;
    const collapsed = width < WIDTH.min / 2;
    if (collapsed !== size.collapsed) {
      onDrag("snapping");
      window.clearTimeout(snap.current);
      snap.current = window.setTimeout(() => onDrag("following"), SNAP_MS);
    }
    // Collapsing keeps the width from before the drag, not the narrow one it passed on the way.
    if (!collapsed) open(width);
    else if (!size.collapsed) onSize({ collapsed, width: from.width });
  };
  const end = () => {
    if (!start.current) return;
    start.current = null;
    window.clearTimeout(snap.current);
    onDrag(null);
  };

  const key = (e: KeyboardEvent) => {
    hideTip();
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    if (e.key === "Enter") onSize({ ...size, collapsed: !size.collapsed });
    else if (e.key === "Home") open(WIDTH.min);
    else if (e.key === "End") open(max);
    else if (e.key === "ArrowRight") open(size.collapsed ? size.width : shown + STEP);
    else if (e.key === "ArrowLeft") !size.collapsed && open(shown - STEP);
    else return;
    e.preventDefault();
  };

  // The tooltip opens where the pointer is, or halfway down for the keyboard.
  const [tipAt, setTipAt] = useState<string | null>(null);
  const pointerY = useRef(0);
  const wait = useRef<number>(undefined);
  const anchor = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  useFloating(tipAt !== null, anchor, tip, { side: "right", align: "center", gap: 10 });
  const showTip = (at: () => string) => {
    window.clearTimeout(wait.current);
    wait.current = window.setTimeout(() => setTipAt(at()), TIP_MS);
  };
  const hideTip = () => {
    window.clearTimeout(wait.current);
    setTipAt(null);
  };
  useEffect(() => () => window.clearTimeout(wait.current), []);

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label="Resize sidebar"
      aria-orientation="vertical"
      aria-valuemin={WIDTH.min}
      aria-valuemax={max}
      aria-valuenow={size.collapsed ? WIDTH.min : shown}
      aria-valuetext={size.collapsed ? "Collapsed" : `${shown} pixels`}
      aria-keyshortcuts="Meta+B Control+B"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onDoubleClick={() => onSize({ collapsed: false, width: WIDTH.initial })}
      onKeyDown={key}
      onPointerEnter={(e) => e.pointerType !== "touch" && !e.buttons && showTip(() => `${pointerY.current}px`)}
      onPointerLeave={hideTip}
      onFocus={(e) => e.target.matches(":focus-visible") && showTip(() => "50%")}
      onBlur={hideTip}
      // Centred on the hairline. A finger gets a wider strip, over the sidebar's own margin.
      className={`absolute inset-y-0 -right-1 z-20 w-1.5 cursor-col-resize touch-none transition-colors outline-none select-none focus-visible:bg-kit-ink focus-visible:bg-clip-content focus-visible:px-0.5 pointer-coarse:before:absolute pointer-coarse:before:inset-y-0 pointer-coarse:before:-right-1.5 pointer-coarse:before:w-6 ${dragging ? "bg-kit-ink/20" : "hover:bg-kit-ink/10"}`}
    >
      <span ref={anchor} style={{ top: tipAt ?? 0 }} className="absolute right-0" />
      {tipAt !== null && (
        // Only ever drawn in the browser, so it can ask which keyboard this is.
        <span ref={tip} popover="manual" aria-hidden className={`${floating} pointer-events-none rounded-kit-sm border-0 bg-kit-black px-2.5 py-1.5 font-sans text-[13px] leading-[1.35] whitespace-nowrap text-[#fafafa]`}>
          Drag to resize <span className="ml-1 font-label text-[12px] text-[#fafafa]/75">{/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘B" : "Ctrl B"}</span>
        </span>
      )}
    </div>
  );
}
