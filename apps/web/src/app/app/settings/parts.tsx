import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { monoLabel } from "@/components/app/ui";
import { buttonClass } from "@/components/ui/button";
import { dialogBody, dialogFoot } from "@/components/ui/dialog-look";
import { SectionHeading } from "@/components/ui/heading";

/**
 * Pieces shared by the Connections and Settings pages and their cards ("WS3 · Connections" f5ab4v and its modals in
 * meerko.pen). Candidates for components/app/ui.tsx once the WS3 rebuild settles. Interactive pieces are in ./dialog.tsx.
 */

/** The page's sections as in-page links: a column beside them on desktop, a scrolling row above them on a phone. */
export function SectionNav({ label, items }: { label: string; items: [id: string, name: string, icon: LucideIcon, count?: number][] }) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0">
      <ul className="flex gap-1 lg:sticky lg:top-6 lg:flex-col lg:gap-0.5">
        {items.map(([id, name, Icon, count]) => (
          <li key={id}>
            <a
              href={`#${id}`}
              className="flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-[13px] whitespace-nowrap text-lk-muted transition hover:bg-lk-frame hover:text-lk-fg"
            >
              <Icon className="size-[15px] shrink-0" />
              <span className="flex-1">{name}</span>
              {!!count && <span className="font-mono text-[10.5px] text-lk-dim">{count}</span>}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** A section of the Connections page: a title with a short mono note, actions on the right, its card(s) below. */
export function SectionHead({ title, note, children }: { title: ReactNode; note?: ReactNode; children?: ReactNode }) {
  return (
    <SectionHeading title={title} note={note} className="mb-2.5">
      {children}
    </SectionHeading>
  );
}

/** Mono caps table heading band, for the card tables on this page. */
export const headBand = `hidden border-b border-lk-line bg-ws-head px-4 py-2.5 ${monoLabel} md:flex md:items-center md:gap-4`;
/** A compact card row. */
export const row = "flex min-h-[52px] flex-wrap items-center gap-x-4 gap-y-2 border-b border-lk-line px-4 py-2.5 last:border-0";
/** A one-line outcome under a card's rows. */
export const outcome = (ok: boolean) => `border-t border-lk-line px-4 py-2.5 text-[13px] ${ok ? "text-ws-green" : "text-ws-red"}`;

/** The kit's red button, for the confirming click in a destructive modal. */
export const dangerSolid = buttonClass("danger");

/** The body and the footer band of a Modal (DialogBody and DialogFoot in ui/dialog). */
export const modalBody = dialogBody;
export const modalFoot = dialogFoot;

