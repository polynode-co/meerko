import { describe, expect, it } from "vitest";
import { digestMail } from "../digest.ts";
import { mailboxHoldMail } from "../sending/mailbox-hold.ts";
import { signInLinkMail, type SystemMail } from "./system-mail.ts";

const appUrl = "https://app.example";
const unsubscribeUrl = "https://api.example/digest/unsubscribe?t=a&b=c";
const reply = { from: "ana@lead.example", subject: "<b>Re</b>: hi & bye", intent: "not_now", sentAt: new Date(0) };
const mails: Record<string, { mail: SystemMail; button: string; broken: boolean }> = {
  "sign-in link": { mail: signInLinkMail("a@b.example", `${appUrl}/login/email?token=x&y=z`), button: `${appUrl}/login/email?token=x&amp;y=z`, broken: false },
  digest: { mail: digestMail({ to: "a@b.example", workspaceName: "Acme", waiting: 7, newCount: 1, replies: [reply], appUrl, unsubscribeUrl }), button: `${appUrl}/app/inbox`, broken: false },
  "paused mailbox": {
    mail: mailboxHoldMail({ to: "a@b.example", mailbox: "me@acme.example", workspaceName: "Acme", reason: "bounces", detail: "6 hard bounces", appUrl }),
    button: `${appUrl}/app/settings#mailboxes`,
    broken: true,
  },
};

describe.each(Object.entries(mails))("the %s email", (_name, { mail, button, broken }) => {
  it("has the shared look: logo with its name as text, one headline, one button", () => {
    expect(mail.html).toContain(`<img src="${appUrl}/email/meerko-mark.png" alt=""`);
    expect(mail.html).toContain(">meerko</a>");
    expect(mail.html.match(/<h1/g)).toHaveLength(1);
    expect(mail.html.match(/class="button"/g)).toHaveLength(1);
    expect(mail.html).toContain(`<a href="${button}" class="button"`);
  });

  it("uses red only when something is broken", () => {
    expect(mail.html.includes("#b91c1c")).toBe(broken);
  });

  it("loads nothing and links nowhere outside its own install", () => {
    for (const [, url] of mail.html.matchAll(/(?:src|href)="([^"]+)"/g)) expect(url).toMatch(/^https:\/\/(app|api)\.example\//);
  });
});

it("escapes what people wrote, and lists the rest as a count", () => {
  const { html } = mails.digest!.mail;
  expect(html).toContain("&lt;b&gt;Re&lt;/b&gt;: hi &amp; bye");
  expect(html).toContain("(not now)");
  expect(html).toContain("and 6 more");
  expect(html).toContain(`href="https://api.example/digest/unsubscribe?t=a&amp;b=c"`);
});

it("names the page where a paused mailbox and the digest are changed today, and links to its section", () => {
  const held = [{ email: "me@acme.example", detail: "6 hard bounces" }];
  const digest = digestMail({ to: "a@b.example", workspaceName: "Acme", waiting: 1, newCount: 1, replies: [reply], held, appUrl, unsubscribeUrl });
  for (const body of [digest.html, digest.text]) expect(body).toContain("Resume it in Connections once it's fixed.");
  expect(digest.html).toMatch(/turn them back on in <a href="https:\/\/app\.example\/app\/settings#notifications"[^>]*>Connections<\/a>/);
  const paused = mails["paused mailbox"]!.mail;
  expect(paused.html).toContain("Resume it in Connections → Mailboxes");
  expect(paused.text).toContain(`Resume it in Connections → Mailboxes: ${appUrl}/app/settings#mailboxes`);
});

it("tells a person what to do about spam refusals, without tool names", () => {
  const mail = mailboxHoldMail({ to: "a@b.example", mailbox: "me@acme.example", workspaceName: "Acme", reason: "rejections", detail: "3 emails refused", appUrl });
  for (const body of [mail.html, mail.text]) {
    expect(body).toContain("Check its domain's SPF, DKIM and DMARC (ask your AI to check them), lower its daily limit");
    expect(body).not.toMatch(/list_mailboxes|check_domains/);
  }
});

it("shows the logo as text only when the install doesn't know its address", () => {
  const { html } = mailboxHoldMail({ to: "a@b.example", mailbox: "me@acme.example", workspaceName: "Acme", reason: "bounces", detail: "6 hard bounces" });
  expect(html).not.toContain("<img");
  expect(html).toContain(">meerko</td>");
});
