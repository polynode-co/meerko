"use client";

import { useEffect } from "react";
import { Page } from "@/components/app/ui";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

/** A page of the app that fails. The sidebar stays, so the person can go on somewhere else. */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // As in app/error.tsx: React counts it as handled, and this passes it on to PostHog.
    reportError(error);
  }, [error]);

  return (
    <Page>
      <Card>
        <EmptyState
          title={<span role="alert">This page couldn&apos;t load</span>}
          actions={
            <>
              <Button variant="primary" onClick={() => retry()}>
                Try again
              </Button>
              <ButtonLink href="/app">Go to the overview</ButtonLink>
            </>
          }
        >
          Something went wrong on our side. Try again, or come back in a few minutes.
        </EmptyState>
      </Card>
    </Page>
  );
}
