// The site's icons, all files in public/. The SVG is the one browsers use; /favicon.ico (16, 32 and 48 px) and the
// PNGs are for clients that don't read SVG or only ask for /favicon.ico (link previews, connector directories, iOS).
// The raster ones are made from docs/design/meerko-icon-512.png and committed.
export const SITE_ICONS = {
  icon: [
    { url: "/meerko-icon.svg", type: "image/svg+xml" },
    { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
    { url: "/icon.png", type: "image/png", sizes: "512x512" },
  ],
  apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
};
