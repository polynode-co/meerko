/** Remembers, per browser, the width of the app's sidebar and whether it is collapsed. It exists only once either differs from the default. */
export const SIDEBAR_COOKIE = "meerko_sidebar";

/** The open sidebar's width in px, its hairline included. */
export const WIDTH = { initial: 240, min: 180, max: 420 };

/** `width` is the open sidebar's, kept while it is collapsed so it opens at the same width again. */
export interface SidebarSize {
  collapsed: boolean;
  width: number;
}

const COLLAPSED = "collapsed";
const ONE_YEAR_S = 60 * 60 * 24 * 365;

/** The cookie's value is `320`, `collapsed` or `collapsed.320`. Anything else, or a width out of range, counts as not set. */
export function readSidebarSize(value: string | undefined): SidebarSize {
  const [, open, collapsed, kept] = /^(?:(\d+)|(collapsed)(?:\.(\d+))?)$/.exec(value ?? "") ?? [];
  const width = Number(open ?? kept);
  return { collapsed: !!collapsed, width: width >= WIDTH.min && width <= WIDTH.max ? width : WIDTH.initial };
}

/** The `document.cookie` line that saves the size. The server reads it in app/app/layout.tsx, so the page loads at the right width. */
export function sidebarCookie({ collapsed, width }: SidebarSize) {
  const value = [collapsed && COLLAPSED, width !== WIDTH.initial && width].filter(Boolean).join(".");
  return `${SIDEBAR_COOKIE}=${value}; path=/app; max-age=${value ? ONE_YEAR_S : 0}; samesite=lax`;
}
