import { DM_Mono, Fustat } from "next/font/google";

// The light site's display and label fonts. Body text is Inter, which the root layout loads.
const fustat = Fustat({ subsets: ["latin"], variable: "--font-fustat" });
const dmMono = DM_Mono({ subsets: ["latin"], variable: "--font-dm-mono", weight: ["400"] });

/** Put this class on the element that sets the fonts. */
export const siteFonts = `${fustat.variable} ${dmMono.variable}`;
