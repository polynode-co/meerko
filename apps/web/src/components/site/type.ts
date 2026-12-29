// The type and boxes the public pages share.

/** The page's width: 1152px of content, 20px margins on a phone. */
export const wrap = "mx-auto w-full max-w-[1232px] px-5 sm:px-10";
/** A white box with a hairline border. Add the padding. Another border colour, radius or width needs `!`: these come later in the stylesheet. */
export const card = "rounded-[12px] border border-(--line) bg-white";
/** The same box when the whole of it is a link. */
export const cardLink = `${card} transition hover:border-(--line-strong) hover:bg-(--surface-head)`;
/** Small mono label. */
export const label = "font-label text-[12px] leading-5";
export const display = "font-head";
/** A card's heading, 20px. */
export const h3 = `${display} text-[20px] leading-[1.3] tracking-[-0.6px] text-(--ink)`;
/** Inline code, words that stand out, and lists, in an article's text. */
export const code = "rounded-[4px] bg-(--surface-2) px-1 py-0.5 font-mono text-[0.88em] break-words text-(--ink)";
export const strong = "font-semibold text-(--ink)";
export const bullets = "flex list-[square] flex-col gap-2.5 pl-[18px] marker:text-(--accent-line)";
export const numbers = "flex list-decimal flex-col gap-2.5 pl-6 marker:font-medium marker:text-(--accent-ink)";
/** Around buttons: on the narrowest screens a long label takes two lines, instead of pushing the page wider. */
export const narrowButtons = "max-[359px]:[&_a]:h-auto max-[359px]:[&_a]:min-h-10 max-[359px]:[&_a]:shrink max-[359px]:[&_a]:py-2 max-[359px]:[&_a]:whitespace-normal";
/** A link inside a sentence. */
export const link = "text-(--ink) underline decoration-(--accent-line) underline-offset-4 hover:decoration-(--ink)";
