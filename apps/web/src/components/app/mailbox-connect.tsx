"use client";

import { Mail, Plus } from "lucide-react";
import { startTransition, useActionState, useEffect, useState } from "react";
import { MAIL_PROVIDERS, type MailProviderId } from "@meerko/sdk/constants";
import { actions } from "@/components/app/act";
import { Button, focusRing } from "@/components/ui/button";
import { IconTile } from "@/components/ui/card";
import { Details } from "@/components/ui/details";
import { Dialog, DialogBody, DialogFoot } from "@/components/ui/dialog";
import { hintClass, Select, TextInput } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Toast } from "@/components/ui/toast";
import { site } from "@/lib/site";

const { connectGmail, connectMailbox, connectOutlook } = actions;

const link = `rounded-sm font-medium text-kit-text underline-offset-2 hover:underline ${focusRing}`;
const quietLink = `rounded-sm text-kit-muted underline-offset-2 hover:text-kit-text hover:underline ${focusRing}`;

/** Shorter tab names than MAIL_PROVIDERS' own. */
const TAB: Record<MailProviderId, string> = {
  gmail: "Gmail / Google Workspace",
  outlook: "Outlook / Microsoft 365",
  zoho: "Zoho",
  "zoho-eu": "Zoho EU",
  fastmail: "Fastmail",
  other: "Other",
};

/**
 * The Connect mailbox button and its dialog. Mailboxes connect over IMAP and SMTP with an app password: Gmail (no
 * Gmail API scopes), a preset provider, or any server. Google's consent page is offered too where the server has it on.
 */
export function MailboxConnect({ oauth, outlook, initialOpen, initialEmail }: { oauth: boolean; outlook: boolean; initialOpen: boolean; initialEmail?: string }) {
  const [open, setOpen] = useState(initialOpen);
  const [done, setDone] = useState<string>();

  return (
    <div className="w-full sm:w-auto">
      <Button variant="primary" marked full icon={<Plus />} onClick={() => (setOpen(true), setDone(undefined))}>
        Connect mailbox
      </Button>
      {done && (
        <Toast seconds={10} onClose={() => setDone(undefined)}>
          {done}
        </Toast>
      )}
      {open && (
        <ConnectForm
          oauth={oauth}
          outlook={outlook}
          initialEmail={initialEmail}
          onCancel={() => setOpen(false)}
          onDone={(message) => (setOpen(false), setDone(message))}
        />
      )}
    </div>
  );
}

const providerSteps: Record<Exclude<MailProviderId, "gmail" | "outlook">, React.ReactNode[]> = {
  zoho: [
    <>Turn on IMAP in Zoho Mail: Settings → Mail accounts → IMAP</>,
    <>With two-factor on, create an app password at accounts.zoho.com: Security → App passwords</>,
    <>Paste it below. Personal @zoho.com accounts: pick Other, with imap.zoho.com and smtp.zoho.com</>,
  ],
  "zoho-eu": [
    <>Turn on IMAP in Zoho Mail: Settings → Mail accounts → IMAP</>,
    <>With two-factor on, create an app password at accounts.zoho.eu: Security → App passwords</>,
    <>Paste it below. Personal accounts: pick Other, with imap.zoho.eu and smtp.zoho.eu</>,
  ],
  fastmail: [
    <>Create an app password in Fastmail&apos;s settings (Privacy &amp; Security) with IMAP and SMTP access</>,
    <>Your Fastmail plan needs to include IMAP and SMTP</>,
    <>Paste it below</>,
  ],
  other: [
    <>Find your email provider&apos;s settings for mail apps: search its help for &quot;mail app settings&quot;</>,
    <>Copy the names of its incoming and outgoing servers below</>,
    <>If your provider offers app passwords, create one and use it here instead of your own</>,
  ],
};

function Steps({ children }: { children: React.ReactNode[] }) {
  return (
    <ol className="flex flex-col gap-2">
      {children.map((step, i) => (
        <li key={i} className="flex items-start gap-2.5 text-[14px] leading-[22px]">
          <span aria-hidden className="grid size-[22px] shrink-0 place-items-center rounded-full border border-kit-line-strong font-label text-[12px] leading-none">
            {i + 1}
          </span>
          <span className="min-w-0">{step}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Mounted fresh each time it opens, so a past result doesn't linger. The onboarding (app/onboarding) opens it on a
 * provider's tab, with `oauth` and `outlook` off: it offers Google's and Microsoft's sign-in as options of its own.
 */
export function ConnectForm({
  oauth,
  outlook,
  initialEmail,
  outlookIsBehind = false,
  initialProvider = "gmail",
  onCancel,
  onDone,
}: {
  oauth: boolean;
  outlook: boolean;
  initialEmail?: string;
  /** Outlook is an option on the page this opened over, not a tab here. */
  outlookIsBehind?: boolean;
  initialProvider?: MailProviderId;
  onCancel: () => void;
  onDone: (message?: string) => void;
}) {
  const [result, connect, connecting] = useActionState(connectMailbox, null);
  const [alias, setAlias] = useState(false);
  const [provider, setProvider] = useState<MailProviderId>(initialProvider);
  const gmail = provider === "gmail";
  const [outlookError, setOutlookError] = useState<string>();
  // Submitted by hand (below) so React doesn't reset the form after a refusal: the provider and address stay.
  const [values, setValues] = useState({ email: initialEmail ?? "", name: "", login: "", imap_host: "", smtp_host: "", smtp_port: "465" });
  const bind = (key: keyof typeof values) => ({ name: key, value: values[key], onChange: (e: { target: { value: string } }) => setValues({ ...values, [key]: e.target.value }) });
  useEffect(() => {
    if (result?.ok) onDone(result.message);
  }, [result, onDone]);

  const providers = (Object.keys(MAIL_PROVIDERS) as MailProviderId[]).filter((id) => id !== "outlook" || outlook);

  return (
    <Dialog title="Connect a mailbox" onClose={onCancel} width={720}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(() => connect(data));
        }}
      >
        <input type="hidden" name="provider" value={provider} />
        <DialogBody>
          <div role="tablist" aria-label="Email provider" className="-mx-5 flex gap-0.5 overflow-x-auto px-5 [scrollbar-width:none]">
            {providers.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={provider === id}
                onClick={() => setProvider(id)}
                className={`h-8 shrink-0 rounded-kit-sm px-3 text-[14px] whitespace-nowrap transition-colors focus-visible:!outline-offset-[-2px] ${focusRing} ${provider === id ? "bg-kit-soft font-semibold text-kit-text" : "text-kit-muted hover:text-kit-text"}`}
              >
                {TAB[id]}
              </button>
            ))}
          </div>

          {provider === "outlook" ? (
            <>
              <div className="flex items-center gap-3.5 rounded-kit-lg border border-kit-line px-4 py-3.5">
                <IconTile icon={Mail} />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[14px] leading-[1.45] font-medium text-kit-text">Sign in with Microsoft and approve Meerko</span>
                  <span className={hintClass}>permissions: send as you · read mail to spot replies</span>
                </span>
              </div>
              <p className={hintClass}>no password to copy · your IT admin may need to approve Meerko first</p>
              {outlookError && <Notice tone="error">{outlookError}</Notice>}
            </>
          ) : (
            <>
              <Steps>
                {gmail
                  ? [
                      <>
                        Turn on{" "}
                        <a href="https://myaccount.google.com/signinoptions/twosv" target="_blank" rel="noreferrer" className={link}>
                          2-Step Verification ↗
                        </a>{" "}
                        (app passwords only appear once it&apos;s on)
                      </>,
                      <>
                        Open{" "}
                        <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer" className={link}>
                          App passwords ↗
                        </a>
                      </>,
                      <>Name it &quot;Meerko&quot;, click Create</>,
                      <>Copy the 16-letter password (spaces don&apos;t matter)</>,
                      <>Paste it below. Google emails you a security alert: that&apos;s expected</>,
                    ]
                  : [
                      ...providerSteps[provider],
                      ...(provider !== "other"
                        ? []
                        : outlook
                          ? [<>Outlook and Microsoft 365 sign in with Microsoft instead: pick Outlook above</>]
                          : outlookIsBehind
                            ? [<>Outlook and Microsoft 365 sign in with Microsoft instead: press Cancel, then pick Outlook</>]
                            : []),
                    ]}
              </Steps>

              <div className="grid gap-x-3 gap-y-3.5 sm:grid-cols-2">
                <TextInput label="Address to send from" {...bind("email")} type="email" required placeholder="you@company.com" />
                <TextInput
                  label={gmail ? "App password" : "Password or app password"}
                  name="password"
                  type="password"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={gmail ? "abcd efgh ijkl mnop" : ""}
                />
                {provider === "other" && (
                  <>
                    <TextInput label="Incoming server (IMAP)" {...bind("imap_host")} required placeholder="imap.example.com" />
                    <div className="flex gap-2">
                      <TextInput label="Outgoing server (SMTP)" {...bind("smtp_host")} required placeholder="smtp.example.com" wrapClassName="flex-1" />
                      <Select label="Port" {...bind("smtp_port")} wrapClassName="!w-[92px] shrink-0">
                        <option value="465">465</option>
                        <option value="587">587</option>
                      </Select>
                    </div>
                  </>
                )}
                <TextInput label="Sender name (optional)" {...bind("name")} maxLength={100} placeholder="Your name" />
                {alias ? (
                  <TextInput label={gmail ? "Google account you sign in with" : "User name, if it isn't the address"} {...bind("login")} placeholder={gmail ? "you@main-domain.com" : ""} autoFocus />
                ) : (
                  <button type="button" onClick={() => setAlias(true)} className={`self-end justify-self-start text-left text-[14px] sm:mb-2.5 ${quietLink}`}>
                    {gmail ? "Alias of another Google account?" : "Sign in with a different user name?"}
                  </button>
                )}
              </div>

              {provider === "other" && (
                <Details>
                  <p>IMAP has to be turned on at your provider. Meerko only uses encrypted connections (TLS): IMAP on port 993, SMTP on port 465 or 587.</p>
                </Details>
              )}

              {result && !result.ok && <Notice tone="error">{result.error}</Notice>}

              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-kit-line pt-3 text-[13px] leading-[1.45]">
                <span>{gmail ? "checked with Gmail, then stored encrypted" : "checked with your mail server, then stored encrypted"}</span>
                {gmail && (
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <a href="/docs/mailboxes#no-app-password" target="_blank" className={link}>
                      No App passwords page? →
                    </a>
                    <a href={`mailto:${site.contactEmail}`} className={quietLink}>
                      Email us
                    </a>
                  </span>
                )}
              </div>
            </>
          )}
        </DialogBody>

        <DialogFoot>
          {provider === "outlook" ? (
            <>
              <Button variant="ghost" onClick={onCancel}>
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={connecting}
                onClick={() =>
                  startTransition(async () => {
                    const res = await connectOutlook();
                    if (res && !res.ok) setOutlookError(res.error);
                  })
                }
              >
                Sign in with Microsoft
              </Button>
            </>
          ) : (
            <>
              {oauth && gmail && (
                <Button variant="ghost" onClick={() => startTransition(() => connectGmail())} className="mr-auto">
                  Use Google&apos;s consent page instead
                </Button>
              )}
              <Button variant="ghost" onClick={onCancel}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={connecting}>
                {connecting ? (gmail ? "Checking with Gmail…" : "Checking with your mail server…") : "Connect"}
              </Button>
            </>
          )}
        </DialogFoot>
      </form>
    </Dialog>
  );
}
