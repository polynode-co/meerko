import Image from "next/image";
import { Dot, Ticks } from "../ui/marks";
import css from "./home.module.css";

// The small repeated pieces of the home page: section heads, badges and buttons. The corner ticks, the rule and the
// cube pattern are the kit's.
export { Cubes } from "../ui/glow";
export { Dot, Rule, Ticks } from "../ui/marks";

/**
 * Lucía M., the made-up lead in the page's example emails. The portrait is generated and shows no real person. The pale
 * circle holds its place while it loads; `className` sets the size.
 */
export function LuciaPhoto({ className }: { className: string }) {
  return (
    <span aria-hidden className={`shrink-0 overflow-hidden rounded-full bg-(--accent-soft) ${className}`}>
      <Image src="/landing/demo-lucia.webp" alt="" width={132} height={132} unoptimized loading="eager" className="size-full object-cover" />
    </span>
  );
}

export const h2 = "text-[30px] leading-[1.17] tracking-[-1.6px] [word-spacing:2px] text-[#111] sm:text-[36px] sm:tracking-[-2.1px]";
export const sub = `${css.inter} text-[16px] leading-[1.63] tracking-[-0.4px] text-black/60`;
export const body = "text-[17px] leading-[1.18] tracking-[-0.1px]";
export const h3 = "text-[24px] leading-[1.25] tracking-[-0.7px]";
/** Every section's outer box: a rule on top, 24px between its blocks. */
export const section = "flex flex-col items-center gap-6 px-5 py-16 sm:px-10 lg:py-[100px]";

/** A section's heading in its bracketed box. */
export function Head({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <div className="w-full max-w-[1400px] lg:px-20">
      <div className="relative flex flex-col gap-3 p-5">
        <Ticks />
        <div className="flex items-start gap-3 [&>span]:mt-[12px] sm:[&>span]:mt-[15px]">
          <Dot />
          <h2 id={id} className={h2}>
            {title}
          </h2>
        </div>
        <p className={sub}>{children}</p>
      </div>
    </div>
  );
}

/** "1/4" or "01" on the accent's tint. */
export function Badge({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex h-[38px] w-fit items-center gap-2.5 rounded-[10px] bg-(--accent-soft) pr-3.5 pl-2.5 text-[17px] tracking-[-0.1px] text-(--accent-ink) [&_svg]:size-5 [&_svg]:text-(--accent-line)">
      {icon}
      {children}
    </span>
  );
}

/** "PRO", "REPLIES": a small label between two ticks. */
export function Tag({ children, as: As = "span" }: { children: React.ReactNode; as?: "span" | "h3" }) {
  return (
    <As className="relative inline-flex h-11 w-fit items-center gap-2.5 py-3 pr-3.5 pl-2.5 text-[17px] leading-[1.18] tracking-[-0.1px] uppercase">
      <Ticks pair />
      <Dot size={10} />
      {children}
    </As>
  );
}

export const blackButton =
  "inline-flex h-[46px] items-center justify-center rounded-[12px] bg-[#141414] pr-[23px] pl-4 text-[14px] leading-[1.57] tracking-[-0.1px] whitespace-nowrap text-[#fafafa] transition hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-line)";
