import type { Metadata } from "next";
import { AuthCentred } from "@/components/app/auth-shell";
import { EmailLinkConfirm } from "@/components/app/email-link-confirm";
import { StepHeading } from "@/components/ui/heading";

export const metadata: Metadata = { title: "Sign in — Meerko", robots: { index: false }, referrer: "no-referrer" };

/**
 * Where the emailed sign-in link lands. Signing in takes a click: mail scanners open every link in an email,
 * and a page that signed in on load would let them use up the one-time token first.
 */
export default async function EmailLinkPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { token } = await searchParams;
  return (
    <AuthCentred>
      <StepHeading
        title="Finish signing in"
        sub={
          token ? (
            "Continue to open your Meerko workspace in this browser."
          ) : (
            <>
              This link is missing its sign-in code.{" "}
              <a href="/login" className="font-medium text-kit-text underline underline-offset-4">
                Ask for a new one
              </a>
              .
            </>
          )
        }
      />
      {token && <EmailLinkConfirm token={token} />}
    </AuthCentred>
  );
}
