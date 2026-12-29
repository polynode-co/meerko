import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KitSheet } from "./sheet";

export const metadata: Metadata = { title: "Kit", robots: { index: false, follow: false } };

/** Every component of components/ui with its states, to look at while building. `next dev` only: a build answers 404. */
export default function KitPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <KitSheet />;
}
