import { Mail, type LucideIcon } from "lucide-react";
import { ArticleShell, SideMenu } from "./article-shell";
import { LogoTile } from "./marketing";
import { PageTop } from "./page-top";
import { H2 } from "./prose";
import { LEGAL_ENTITY } from "./legal";
import { card, h3, link } from "./type";

// The legal pages: /privacy and /terms.

const legalNav: [label: string, href: string][] = [
  ["Privacy policy", "/privacy"],
  ["Terms of service", "/terms"],
  ["Sub-processors", "/privacy#sharing"],
  ["Cookies", "/privacy#cookies"],
];

export function Section({ n, id, title, children }: { n: number; id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-[18px]">
      <H2 id={id}>
        {n}. {title}
      </H2>
      {children}
    </section>
  );
}

export function ContactCard({ title, email }: { title: string; email: string }) {
  return (
    <div className={`${card} flex items-start gap-4 p-[17px]`}>
      <LogoTile>
        <Mail aria-hidden className="size-4" />
      </LogoTile>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-[15px] leading-6 font-semibold text-(--ink)">{title}</p>
        <p className="text-[14px] leading-[22px] text-(--text-muted)">
          <a href={`mailto:${email}`} className={link}>
            {email}
          </a>{" "}
          · {LEGAL_ENTITY.name}, {LEGAL_ENTITY.address}
        </p>
      </div>
    </div>
  );
}

export interface LegalShellProps {
  title: string;
  path: string;
  /** When this page's text last changed. Each page has its own date. */
  updated: string;
  toc: [id: string, label: string][];
  summary: [icon: LucideIcon, title: string, body: string][];
  children: React.ReactNode;
}

/** The legal menu and this page's sections on the left; the short version, then the document, on the right. */
export function LegalShell({ title, path, updated, toc, summary, children }: LegalShellProps) {
  return (
    <ArticleShell
      layout="legal"
      menu={<SideMenu label="Legal" groups={[{ title: "Legal", items: legalNav.map(([label, href]) => ({ label, href, current: href === path })) }]} />}
      toc={toc.map(([id, label], i): [string, string] => [id, `${i + 1}. ${label}`])}
      top={
        <PageTop label="Legal" title={title}>
          <p className="-mt-1 flex flex-col text-[13px] leading-[22px] text-(--text-muted) sm:flex-row sm:gap-x-5">
            <span>Last updated {updated}</span>
            <span>Covers Meerko Cloud, not self-hosted installs</span>
          </p>
        </PageTop>
      }
    >
      <div className={`${card} flex flex-col gap-5 px-5 py-6 sm:px-7`}>
        <p className={h3}>The short version</p>
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {summary.map(([Icon, t, body]) => (
            <div key={t} className="flex gap-3">
              <LogoTile>
                <Icon aria-hidden className="size-4" />
              </LogoTile>
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-[15px] leading-[21px] font-semibold text-(--ink)">{t}</p>
                <p className="text-[14px] leading-[22px] text-(--text-muted)">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      {children}
    </ArticleShell>
  );
}
