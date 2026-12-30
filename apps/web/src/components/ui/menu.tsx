"use client";

import { ArrowUpRight, Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./button";
import { capsLabel } from "./card";
import { floating, useFloating, type Align, type Side } from "./floating";
import { Tooltip } from "./tooltip";

/** Closes something opened from `root` on a click outside it, or on Escape, which also gives `trigger` the focus back. */
export function useDismiss(open: boolean, close: () => void, root: RefObject<HTMLElement | null>, trigger?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => !root.current?.contains(e.target as Node) && close();
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      close();
      trigger?.current?.focus();
    };
    document.addEventListener("mousedown", out);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", out);
      document.removeEventListener("keydown", escape);
    };
  });
}

export const menuPanel = "flex flex-col gap-0.5 rounded-kit-lg border border-kit-line bg-white p-1.5 text-kit-text shadow-kit-menu";
export const menuRow =
  "flex min-h-[38px] w-full items-center gap-2.5 rounded-kit-sm px-3 py-1.5 text-left text-[14px] leading-[1.3] transition-colors hover:bg-kit-soft focus-visible:bg-kit-soft focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-kit-ink disabled:opacity-50 [&_svg]:size-[15px] [&_svg]:shrink-0";

/**
 * A button that opens a list of MenuItems, above everything on the page. Enter, Space and the down arrow open it, the
 * arrow keys, Home and End move through it, Escape and Tab close it. `label` names an icon-only button. `look` replaces
 * the kit button's look with classes of your own, and `tip` shows a Tooltip while the menu is closed.
 */
export function Menu({
  trigger,
  label,
  menuLabel = label,
  variant = "outline",
  size = "md",
  look,
  tip,
  title,
  busy,
  side = "bottom",
  align = "end",
  width = "w-60",
  children,
}: {
  trigger: ReactNode;
  label?: string;
  /** What a screen reader calls the list, when it isn't the button's own name. */
  menuLabel?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  look?: string;
  tip?: ReactNode;
  title?: string;
  busy?: boolean;
  side?: Side;
  align?: Align;
  width?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Which end the focus starts at: the up arrow opens the list at its last item.
  const from = useRef<"first" | "last">("first");
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useDismiss(open, () => setOpen(false), root, button);
  // To the side it clears the edge of the rail its button is in.
  useFloating(open, button, list, { side, align, gap: side === "right" ? 20 : 6 });
  const items = () => [...(list.current?.querySelectorAll<HTMLElement>("[role^=menuitem]:not(:disabled)") ?? [])];
  useEffect(() => {
    if (open) items().at(from.current === "last" ? -1 : 0)?.focus();
  }, [open]);
  const close = () => {
    button.current?.focus();
    setOpen(false);
  };
  const move = (e: KeyboardEvent) => {
    // The button has the focus again before the browser moves it on.
    if (e.key === "Tab") return close();
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === " " && all[at] instanceof HTMLAnchorElement) {
      e.preventDefault();
      return all[at].click();
    }
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    all[(to + all.length) % all.length]?.focus();
  };
  return (
    <div ref={root} className={look ? "relative" : "relative inline-flex"}>
      <Tooltip label={open ? undefined : tip}>
        <button
          ref={button}
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={label}
          aria-busy={busy || undefined}
          title={look ? title : label}
          onClick={() => {
            from.current = "first";
            setOpen((o) => !o);
          }}
          onKeyDown={(e) => {
            if ((e.key !== "ArrowDown" && e.key !== "ArrowUp") || open) return;
            e.preventDefault();
            from.current = e.key === "ArrowUp" ? "last" : "first";
            setOpen(true);
          }}
          className={look ?? `${buttonClass(variant, size)} ${label ? `!px-0 ${size === "sm" ? "w-8" : "w-10"}` : ""}`}
        >
          {trigger}
        </button>
      </Tooltip>
      {open && (
        <div
          ref={list}
          popover="manual"
          role="menu"
          aria-label={menuLabel}
          onKeyDown={move}
          onClick={(e) => (e.target as HTMLElement).closest("[role^=menuitem]") && close()}
          className={`${floating} ${width} max-w-[calc(100vw-32px)] overflow-y-auto font-sans *:shrink-0 ${menuPanel}`}
        >
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * A line of a Menu: a link with `href`, else a button. `checked` (true or false) makes it a pick with a tick, which
 * goes last when there's an `icon` too. `newTab` opens the link beside the app, and says so with an arrow.
 */
export function MenuItem({ icon, checked, href, onClick, disabled, danger = false, title, newTab, children }: { icon?: ReactNode; checked?: boolean; href?: string; onClick?: () => void; disabled?: boolean; danger?: boolean; title?: string; newTab?: boolean; children: ReactNode }) {
  const look = `${menuRow} ${danger ? "text-kit-danger" : ""}`;
  const tick = checked ? <Check aria-hidden className="text-kit-success" /> : <span aria-hidden className="size-[15px] shrink-0" />;
  const body = (
    <>
      {icon ? <span className={danger ? "" : "text-kit-muted"}>{icon}</span> : checked !== undefined && tick}
      <span className={`min-w-0 truncate ${newTab || (icon && checked !== undefined) ? "flex-1" : ""} ${icon && checked ? "font-semibold" : ""}`}>{children}</span>
      {icon && checked !== undefined && tick}
      {newTab && (
        <>
          <span className="sr-only">(opens in a new tab)</span>
          <ArrowUpRight aria-hidden className="!size-3.5 text-kit-dim" />
        </>
      )}
    </>
  );
  const role = checked === undefined ? "menuitem" : "menuitemradio";
  if (href && newTab)
    return (
      <a href={href} target="_blank" rel="noopener" role={role} tabIndex={-1} title={title} onClick={onClick} className={look}>
        {body}
      </a>
    );
  return href ? (
    <Link href={href} role={role} aria-checked={checked} tabIndex={-1} title={title} onClick={onClick} className={look}>
      {body}
    </Link>
  ) : (
    <button type="button" role={role} aria-checked={checked} tabIndex={-1} disabled={disabled} title={title} onClick={onClick} className={look}>
      {body}
    </button>
  );
}

/** A few lines of a Menu under one name. */
export function MenuGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-0.5">
      <span aria-hidden className={`px-3 pt-1.5 pb-1 ${capsLabel}`}>
        {label}
      </span>
      {children}
    </div>
  );
}

export function MenuDivider() {
  return <div role="separator" className="my-0.5 h-px bg-kit-line" />;
}
