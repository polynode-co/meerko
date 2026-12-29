import css from "./site.module.css";

// The type and boxes the public pages share.

/** The page's width: 1152px of content, 20px margins on a phone. */
export const wrap = "mx-auto w-full max-w-[1232px] px-5 sm:px-10";
/** A white box with a hairline border. Add the padding. Another border colour, radius or width needs `!`: these come later in the stylesheet. */
export const card = "rounded-[12px] border border-(--line) bg-white";
/** The same box when the whole of it is a link. */
export const cardLink = `${card} transition hover:border-(--line-strong) hover:bg-(--surface-head)`;
/** Small mono label. */
export const label = `${css.mono} text-[12px] leading-5`;
export const mono = css.mono;
export const display = css.display;
/** A card's heading, 20px. */
export const h3 = `${css.display} text-[20px] leading-[1.3] tracking-[-0.6px] text-(--ink)`;
/** A link inside a sentence. */
export const link = "text-(--ink) underline decoration-(--accent-line) underline-offset-4 hover:decoration-(--ink)";
