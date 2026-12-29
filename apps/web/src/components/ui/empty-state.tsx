import type { LucideIcon } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import { IconTile } from "./card";

/**
 * A page or a card with nothing in it yet: what will be here, and what to do about it. White, without a box of its own,
 * so it goes in a Card. With `icon` it's the small one; without, the large one with the drawing.
 */
export function EmptyState({ icon, title, children, actions, figure = "/kit/empty.webp" }: { icon?: LucideIcon; title: ReactNode; children?: ReactNode; actions?: ReactNode; figure?: string }) {
  const small = !!icon;
  return (
    <div className={`flex flex-col items-center text-center ${small ? "gap-2 px-6 py-7" : "gap-3.5 px-5 pt-8 pb-9 sm:px-10"}`}>
      {icon ? <IconTile icon={icon} /> : <Image src={figure} alt="" width={300} height={164} className="h-[164px] w-[300px] max-w-full object-contain" />}
      <p className={small ? "text-[15px] font-semibold text-kit-text" : "font-head text-[22px] leading-[1.25] font-semibold tracking-[-0.5px] text-kit-text"}>{title}</p>
      {children && <div className={`leading-[1.5] text-kit-muted ${small ? "max-w-xl text-[14px]" : "max-w-[440px] text-[15px]"}`}>{children}</div>}
      {actions && <div className="flex max-w-full flex-wrap items-center justify-center gap-2">{actions}</div>}
    </div>
  );
}
