"use client";

import { X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { Button, IconButton } from "./button";
import { DialogBody, DialogFoot } from "./dialog-look";

export { DialogBody, DialogFoot } from "./dialog-look";

/**
 * Opens the browser's own modal dialog, which keeps the focus inside and gives it back on closing. Escape and a click
 * outside ask to close. It's rendered in place, so forms and the page's colours carry on inside it.
 */
function useModal(onClose: () => void, focusField: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useLayoutEffect(() => {
    const d = ref.current!;
    const cancel = (e: Event) => {
      // A file input's own "cancel" bubbles up to here.
      if (e.target !== d) return;
      e.preventDefault();
      close.current();
    };
    // Chrome closes on a second Escape whatever we answer, so the page hears about that too. The event comes late: when
    // React mounts twice in development, the first mount's arrives with the dialog open again.
    const closed = (e: Event) => e.target === d && !d.open && close.current();
    d.addEventListener("cancel", cancel);
    d.addEventListener("close", closed);
    if (!d.open) d.showModal();
    const field = focusField ? d.querySelector<HTMLElement>("[data-autofocus], input:not([type=hidden], :disabled), textarea:not(:disabled), select:not(:disabled)") : null;
    (field ?? d).focus();
    return () => {
      d.removeEventListener("cancel", cancel);
      d.removeEventListener("close", closed);
      d.close();
    };
  }, [focusField]);
  return ref;
}

const base = "fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 text-left font-sans text-kit-text outline-none backdrop:bg-black/30";

/**
 * A centred dialog. Render it only while it's open. `children` bring their own padding: use DialogBody and DialogFoot,
 * inside one form when it submits. The first field gets the focus, or the one marked `data-autofocus`.
 */
export function Dialog({ title, onClose, children, width = 480 }: { title: ReactNode; onClose: () => void; children: ReactNode; width?: number }) {
  const id = useId();
  const ref = useModal(onClose, true);
  return (
    <dialog ref={ref} aria-labelledby={id} tabIndex={-1} className={`${base} overflow-y-auto`}>
      <div className="flex min-h-full items-start justify-center p-4 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div style={{ maxWidth: width }} className="w-full overflow-hidden rounded-kit-xl border border-kit-line bg-white shadow-kit-dialog">
          <div className="flex items-start justify-between gap-4 px-5 pt-[18px] pb-3.5">
            <h2 id={id} className="min-w-0 font-head text-[20px] leading-[1.3] font-semibold tracking-[-0.4px] break-words">
              {title}
            </h2>
            <IconButton label="Close" icon={<X />} onClick={onClose} className="-my-0.5 -mr-1.5" />
          </div>
          {children}
        </div>
      </div>
    </dialog>
  );
}

/**
 * Asks before something that can't be taken back. `confirm` is the button's word, red unless `variant` says otherwise.
 * It closes on an answer, and only a yes calls `onConfirm`.
 */
export function ConfirmDialog({ title, confirm, variant = "danger", onConfirm, onClose, children }: { title: ReactNode; confirm: string; variant?: "danger" | "primary"; onConfirm: () => void; onClose: () => void; children?: ReactNode }) {
  return (
    <Dialog title={title} onClose={onClose} width={440}>
      {children && <DialogBody>{children}</DialogBody>}
      <DialogFoot>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant={variant}
          onClick={() => {
            onClose();
            onConfirm();
          }}
        >
          {confirm}
        </Button>
      </DialogFoot>
    </Dialog>
  );
}

/**
 * A menu from the left, for a phone. `children` fill it, starting with a Glow if it has one. It closes when the screen
 * gets as wide as `lg`, where the menu it stands in for is on the page.
 */
export function Drawer({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useModal(onClose, false);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)");
    const change = () => wide.matches && close.current();
    wide.addEventListener("change", change);
    return () => wide.removeEventListener("change", change);
  }, []);
  return (
    <dialog ref={ref} aria-label={label} tabIndex={-1} className={base}>
      <div className="h-full" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="relative isolate flex h-full w-[280px] max-w-[85vw] flex-col overflow-y-auto bg-white shadow-kit-drawer">{children}</div>
      </div>
    </dialog>
  );
}

/** A panel from the right, full width on a phone. `avatar` is up to two letters; `extra` sits under the subtitle (chips). */
export function SidePanel({ title, subtitle, avatar, extra, onClose, children, foot, width = 440 }: { title: ReactNode; subtitle?: ReactNode; avatar?: string; extra?: ReactNode; onClose: () => void; children: ReactNode; foot?: ReactNode; width?: number }) {
  const id = useId();
  const ref = useModal(onClose, false);
  return (
    <dialog ref={ref} aria-labelledby={id} tabIndex={-1} className={base}>
      <div className="flex h-full justify-end" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div style={{ maxWidth: width }} className="flex h-full w-full flex-col bg-white shadow-kit-panel sm:border-l sm:border-kit-line">
          <div className="flex items-start gap-3 border-b border-kit-line px-5 py-[18px]">
            {avatar && (
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-kit-accent-soft text-[14px] font-semibold text-kit-accent-ink">
                {avatar}
              </span>
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <h2 id={id} className="font-head text-[18px] leading-[1.3] font-semibold break-words">
                {title}
              </h2>
              {subtitle && <div className="text-[14px] break-words text-kit-muted">{subtitle}</div>}
              {extra && <div className="mt-1.5 flex flex-wrap items-center gap-2">{extra}</div>}
            </div>
            <IconButton label="Close" icon={<X />} onClick={onClose} className="-mr-1.5" />
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">{children}</div>
          {foot && <DialogFoot>{foot}</DialogFoot>}
        </div>
      </div>
    </dialog>
  );
}
