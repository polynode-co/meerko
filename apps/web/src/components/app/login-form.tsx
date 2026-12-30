"use client";

import { ArrowRight, Gift, Mail, MailCheck, Ticket, TriangleAlert } from "lucide-react";
import { startTransition, useActionState, type FormEvent } from "react";
import { login } from "@/app/app/actions";
import { requestEmailLink } from "@/app/login/actions";
import { orLost } from "@/components/app/act";
import { AuthSplit } from "@/components/app/auth-shell";
import { SiteChip } from "@/components/app/site-badge";
import { BrandLogo } from "@/components/ui/brand";
import { Button, ButtonLink } from "@/components/ui/button";
import { TextInput } from "@/components/ui/field";
import { StepHeading } from "@/components/ui/heading";
import { Callout } from "@/components/ui/notice";
import { siteName } from "@/lib/site-hint";

const askForLink = orLost(requestEmailLink);
const signIn = orLost(login);

/** A form's `action` empties its fields after every answer, a refusal too. Sent this way, what was typed stays. */
const keepFields = (send: (data: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const data = new FormData(e.currentTarget);
  startTransition(() => send(data));
};

/** "Email me a link", then "check your inbox". The API sends the link (MEERKO_SMTP_URL). */
function EmailLinkForm({ primary, next, attribution }: { primary: boolean; next?: string | null; attribution: Record<string, string> }) {
  const [state, action, pending] = useActionState(askForLink, null);
  if (state && "sent" in state) {
    return (
      <div role="status">
        <Callout icon={MailCheck} title="Check your inbox">
          We sent a sign-in link to <span className="text-kit-text">{state.sent}</span>. It works once and expires in 15 minutes.
        </Callout>
      </div>
    );
  }
  return (
    <form action={action} onSubmit={keepFields(action)} className="flex flex-col gap-3">
      {next && <input type="hidden" name="next" value={next} />}
      {Object.entries(attribution).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <TextInput label="Email address" name="email" type="email" autoComplete="email" required placeholder="you@company.com" error={state && "error" in state ? state.error : undefined} />
      <Button type="submit" variant={primary ? "primary" : "outline"} marked={primary} full loading={pending} icon={<Mail aria-hidden />}>
        {pending ? "Sending…" : "Email me a sign-in link"}
      </Button>
    </form>
  );
}

/**
 * `googleUrl` and/or `emailLinks` set: "Continue with Google" and "Email me a sign-in link" (cloud, or self-hosting
 * with Google or SMTP configured). Neither: paste an API key.
 */
export function LoginForm({
  googleUrl,
  emailLinks = false,
  inviteOnly,
  notice,
  next,
  attribution = {},
  site = null,
}: {
  googleUrl: string | null;
  emailLinks?: boolean;
  inviteOnly: boolean;
  notice?: string;
  next?: string | null;
  attribution?: Record<string, string>;
  /** The website typed into the landing hero: the page greets them with its name and icon. */
  site?: string | null;
}) {
  const [state, action, pending] = useActionState(signIn, null);
  const error = state && !state.ok ? state.error : notice;
  const canSignIn = !!googleUrl || emailLinks;

  return (
    <AuthSplit
      footer={
        <>
          By continuing you agree to the <a href="/terms">Terms of service</a> and <a href="/privacy">Privacy policy</a>.
        </>
      }
    >
      {site && <SiteChip host={site} name={siteName(site)} />}
      <StepHeading
        label="Sign in"
        title={site ? "Find your first customers" : "Open your workspace"}
        sub={
          site ? (
            <>
              Sign in or create your free account. Then Meerko reads your site, and your AI finds 10
              companies that could buy from you, with the person to talk to at each.
            </>
          ) : googleUrl && emailLinks ? (
            "Continue with Google, or get a sign-in link by email."
          ) : googleUrl ? (
            "Sign in with the Google account Meerko knows you by."
          ) : emailLinks ? (
            "We'll email you a link to sign in. No password needed."
          ) : (
            <>
              Paste your Meerko API key. Create one with <span className="font-label text-[14px] text-kit-text">pnpm db:seed</span> on a self-hosted install.
            </>
          )
        }
      />

      {error && (
        <p role="alert" className="flex items-start gap-2 text-[14px] leading-5 font-medium text-kit-danger">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}

      {canSignIn ? (
        <>
          {googleUrl && (
            // A full navigation, not a client-side Link: the API redirects on to Google.
            <ButtonLink href={googleUrl} variant="primary" marked full icon={<BrandLogo brand="google" />}>
              Continue with Google
            </ButtonLink>
          )}
          {googleUrl && emailLinks && (
            <p className="flex items-center gap-3 font-label text-[12px] tracking-[0.8px] text-kit-muted uppercase before:h-px before:flex-1 before:bg-kit-line-strong before:content-[''] after:h-px after:flex-1 after:bg-kit-line-strong after:content-['']">
              or
            </p>
          )}
          {emailLinks && <EmailLinkForm primary={!googleUrl} next={next} attribution={attribution} />}
          {inviteOnly ? (
            <Callout icon={Ticket} title="Meerko Cloud is invite-only for now.">
              <a href="/docs/self-hosting" className="text-kit-text underline underline-offset-4">
                Not invited yet? Self-host Meerko for free →
              </a>
            </Callout>
          ) : (
            <p className="flex gap-2.5 text-[15px] leading-[1.55] text-kit-muted">
              <Gift aria-hidden className="mt-0.5 size-[17px] shrink-0 text-kit-accent-ink" />
              New to Meerko? Your first sign-in creates your workspace with 200 free credits.
            </p>
          )}
        </>
      ) : (
        <form action={action} onSubmit={keepFields(action)} className="flex flex-col gap-3">
          {next && <input type="hidden" name="next" value={next} />}
          <TextInput label="API key" name="key" type="password" autoComplete="off" required placeholder="mk_…" />
          <Button type="submit" variant="primary" marked full loading={pending} trailing={<ArrowRight aria-hidden />}>
            {pending ? "Checking…" : "Continue"}
          </Button>
        </form>
      )}
    </AuthSplit>
  );
}
