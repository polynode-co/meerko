"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./button";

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

/** A button that opens a list of MenuItems. The arrow keys, Home and End move through them. `label` names an icon-only button. */
export function Menu({ trigger, label, variant = "outline", size = "md", align = "end", children }: { trigger: ReactNode; label?: string; variant?: ButtonVariant; size?: ButtonSize; align?: "start" | "end"; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useDismiss(open, () => setOpen(false), root, button);
  const items = () => [...(list.current?.querySelectorAll<HTMLElement>("[role^=menuitem]:not(:disabled)") ?? [])];
  useEffect(() => {
    const panel = list.current;
    if (!open || !panel) return;
    // Near the edge of a phone's screen, slide it back into view.
    const { left, right } = panel.getBoundingClientRect();
    const shift = Math.max(16 - left, 0) || Math.min(document.documentElement.clientWidth - 16 - right, 0);
    if (shift) panel.style.translate = `${shift}px 0`;
    items()[0]?.focus();
  }, [open]);
  const move = (e: KeyboardEvent) => {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (e.key === "Tab") return setOpen(false);
    if (to === undefined) return;
    e.preventDefault();
    all[(to + all.length) % all.length]?.focus();
  };
  return (
    <div ref={root} className="relative inline-flex">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" || open) return;
          e.preventDefault();
          setOpen(true);
        }}
        className={`${buttonClass(variant, size)} ${label ? `!px-0 ${size === "sm" ? "w-8" : "w-10"}` : ""}`}
      >
        {trigger}
      </button>
      {open && (
        <div
          ref={list}
          role="menu"
          aria-label={label}
          onKeyDown={move}
          onClick={(e) => (e.target as HTMLElement).closest("[role^=menuitem]") && setOpen(false)}
          className={`absolute top-full z-40 mt-1.5 w-60 max-w-[calc(100vw-32px)] ${align === "end" ? "right-0" : "left-0"} ${menuPanel}`}
        >
          {children}
        </div>
      )}
    </div>
  );
}

/** A line of a Menu: a link with `href`, else a button. `checked` (true or false) makes it a pick with a tick. */
export function MenuItem({ icon, checked, href, onClick, disabled, danger = false, children }: { icon?: ReactNode; checked?: boolean; href?: string; onClick?: () => void; disabled?: boolean; danger?: boolean; children: ReactNode }) {
  const look = `${menuRow} ${danger ? "text-kit-danger" : ""}`;
  const body = (
    <>
      {checked === undefined ? icon && <span className={danger ? "" : "text-kit-muted"}>{icon}</span> : checked ? <Check aria-hidden className="text-kit-success" /> : <span aria-hidden className="size-[15px] shrink-0" />}
      <span className="min-w-0 truncate">{children}</span>
    </>
  );
  const role = checked === undefined ? "menuitem" : "menuitemradio";
  return href ? (
    <Link href={href} role={role} aria-checked={checked} tabIndex={-1} className={look}>
      {body}
    </Link>
  ) : (
    <button type="button" role={role} aria-checked={checked} tabIndex={-1} disabled={disabled} onClick={onClick} className={look}>
      {body}
    </button>
  );
}

export function MenuDivider() {
  return <div role="separator" className="my-0.5 h-px bg-kit-line" />;
}
