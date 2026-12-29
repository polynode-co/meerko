import type { ReactNode } from "react";

// Corner marks and the rule with a plus: the kit's drawing-board details.

const corners = {
  tl: "top-0 left-0 border-t border-l",
  tr: "top-0 right-0 border-t border-r",
  bl: "bottom-0 left-0 border-b border-l",
  br: "right-0 bottom-0 border-r border-b",
};

/** Corner ticks for a `relative` box. `pair` draws only the top left and bottom right ones. */
export function Ticks({ pair = false, className = "border-kit-mark" }: { pair?: boolean; className?: string }) {
  return (pair ? (["tl", "br"] as const) : (["tl", "tr", "bl", "br"] as const)).map((c) => (
    <span key={c} aria-hidden className={`pointer-events-none absolute z-[1] size-[7px] ${corners[c]} ${className}`} />
  ));
}

/** Corner marks around something, with room for them. `block` fills the width, for a heading or a full-width button. */
export function Marked({ children, block = false, className = "px-1.5 py-[7px]" }: { children: ReactNode; block?: boolean; className?: string }) {
  return (
    <div className={`relative max-w-full ${block ? "w-full" : "w-fit"} ${className}`}>
      <Ticks />
      {children}
    </div>
  );
}

/** The hairline that opens a section, with a small plus in the middle. */
export function Rule() {
  return (
    <div aria-hidden className="relative h-px w-full bg-[#eaeaea]/65">
      <span className="absolute top-[-4px] left-1/2 h-[9px] w-px bg-[#1e1e1e]" />
      <span className="absolute top-0 left-1/2 h-px w-[9px] -translate-x-1/2 bg-[#1e1e1e]" />
    </div>
  );
}

/** The small black ring in front of a label. */
export function Dot({ size = 12 }: { size?: 10 | 12 }) {
  return <span aria-hidden className={`shrink-0 rounded-full border-black bg-white ${size === 12 ? "size-3 border-4" : "size-2.5 border-[3px]"}`} />;
}
