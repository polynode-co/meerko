"use client";

import posthog from "posthog-js";
import type { ComponentProps } from "react";
import { ButtonLink } from "@/components/ui/button";

/** Sends `page_cta_clicked` with the page and where on it the link is. */
function captureCta(page: string, position: string) {
  if (posthog.__loaded) posthog.capture("page_cta_clicked", { page, position });
}

/** A button that counts its clicks, by page and position ("top", "end"…). */
export function CtaButton({ page, position, ...rest }: { page: string; position: string } & ComponentProps<typeof ButtonLink>) {
  return <ButtonLink {...rest} onClick={() => captureCta(page, position)} />;
}

/** The same for a link in a sentence. */
export function CtaLink({ page, position, ...rest }: { page: string; position: string } & ComponentProps<"a">) {
  return <a {...rest} onClick={() => captureCta(page, position)} />;
}
