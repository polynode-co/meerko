import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Page } from "@/components/app/ui";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeading } from "@/components/ui/heading";

/** The page of something that was deleted, or that an old link still points to: what happened, and the way back. */
export function Gone({ title, href, back, children }: { title: string; href: string; back: string; children: ReactNode }) {
  return (
    <Page>
      <PageHeading title={title} />
      <Card className="grid grid-cols-[minmax(0,1fr)] place-items-center *:max-w-full">
        <EmptyState
          title="Nothing to show here"
          actions={
            <ButtonLink href={href} variant="primary" icon={<ArrowLeft aria-hidden />} marked>
              {back}
            </ButtonLink>
          }
        >
          {children}
        </EmptyState>
      </Card>
    </Page>
  );
}
