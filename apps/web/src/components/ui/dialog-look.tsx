import type { ReactNode } from "react";

// A dialog's body and button band. Apart from ./dialog.tsx, a client file, so server components can use them too.

export const dialogBody = "flex flex-col gap-4 px-5 pt-0.5 pb-5 text-[15px] leading-[1.5] text-kit-muted";
export const dialogFoot = "flex flex-wrap items-center justify-end gap-2 border-t border-kit-line bg-kit-head px-5 py-3.5";

export function DialogBody({ children }: { children: ReactNode }) {
  return <div className={dialogBody}>{children}</div>;
}
/** The band with the dialog's buttons: the way out first (ghost), the action last. */
export function DialogFoot({ children }: { children: ReactNode }) {
  return <div className={dialogFoot}>{children}</div>;
}
