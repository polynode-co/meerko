// Email Meerko itself sends (sign-in links), as opposed to the outreach users send from their own mailboxes.
// Any SMTP server works: MEERKO_SMTP_URL (smtp://user:pass@host:587, or smtps:// for port 465) and
// MEERKO_MAIL_FROM. Unset means Meerko sends no email of its own, and sign-in links aren't offered.
import nodemailer from "nodemailer";
import { emailBlock, emailBrand, emailDocument, emailHelp } from "./email-layout.ts";

export interface SystemMail {
  /** Extra headers, e.g. List-Unsubscribe. */
  headers?: Record<string, string>;
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface SystemMailer {
  send(mail: SystemMail): Promise<void>;
}

/** An SMTP mailer from a connection URL, or null when either setting is missing. */
export function smtpMailer(url: string | undefined, from: string | undefined): SystemMailer | null {
  if (!url || !from) return null;
  // Greet the server with the sender's domain: inside a container the hostname is often "localhost", and
  // some relays (Google Workspace's smtp-relay.gmail.com) refuse that greeting with "421 Try again later".
  const transport = nodemailer.createTransport({ url, name: heloName(from) });
  return {
    async send(mail) {
      await transport.sendMail({ from, ...mail });
    },
  };
}

/** The domain of a sender like "Meerko <noreply@meerko.ai>", or undefined to keep nodemailer's default. */
export function heloName(from: string) {
  return from.match(/@([a-z0-9.-]+\.[a-z]{2,})>?\s*$/i)?.[1]?.toLowerCase();
}

/** The sign-in link email: plain text first (it's what most spam filters and screen readers read). */
export function signInLinkMail(to: string, link: string): SystemMail {
  const text = [
    "Here's your link to sign in to Meerko:",
    "",
    link,
    "",
    "It works once and expires in 15 minutes.",
    "If you didn't ask for it, ignore this email: nobody can sign in without the link.",
  ].join("\n");
  const html = emailDocument({
    // The link is the web app's own (/login/email), so the logo comes from there too.
    ...emailBrand(link),
    headline: "Sign in to Meerko",
    body:
      emailBlock({ p: "Use the button below. It works once and expires in 15 minutes." }) +
      emailBlock({ button: "Sign in", href: link }) +
      emailHelp("If you didn't ask for it, ignore this email: nobody can sign in without the link."),
  });
  return { to, subject: "Your Meerko sign-in link", text, html };
}
