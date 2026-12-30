/** Remembers, per browser, that the app's sidebar is collapsed. It exists only while it is; open is the default. */
export const SIDEBAR_COOKIE = "meerko_sidebar";
export const COLLAPSED = "collapsed";

const ONE_YEAR_S = 60 * 60 * 24 * 365;

/** The `document.cookie` line that saves the choice. The server reads it in app/app/layout.tsx, so the page loads in the right state. */
export const sidebarCookie = (collapsed: boolean) => `${SIDEBAR_COOKIE}=${collapsed ? COLLAPSED : ""}; path=/app; max-age=${collapsed ? ONE_YEAR_S : 0}; samesite=lax`;
