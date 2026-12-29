import { ChevronDown } from "lucide-react";
import { MenuScroll } from "./menu-scroll";
import { SitePage } from "./page";
import css from "./site.module.css";
import { Toc } from "./toc";
import { card } from "./type";

export interface MenuGroup {
  title: string;
  items: { label: string; href: string; current?: boolean }[];
}

/** The links beside an article, in groups. */
export function SideMenu({ label, groups }: { label: string; groups: MenuGroup[] }) {
  return (
    <nav aria-label={label} className="flex flex-col gap-7">
      {groups.map((g) => (
        <div key={g.title}>
          <p className="mb-2 px-2.5 text-[13px] leading-5 font-semibold text-(--ink)">{g.title}</p>
          <ul className="flex flex-col gap-0.5">
            {g.items.map((i) => (
              <li key={i.href + i.label}>
                <a
                  href={i.href}
                  aria-current={i.current ? "page" : undefined}
                  className={`block rounded-[6px] px-2.5 py-[7px] text-[14px] leading-5 transition ${i.current ? "bg-(--accent-soft) font-semibold text-(--ink)" : "text-(--text-muted) hover:text-(--ink)"}`}
                >
                  {i.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

const sticky = "sticky top-[90px] flex max-h-[calc(100dvh-90px)] flex-col";

/**
 * An article with its side menu and "On this page". Three columns from 1280px; the menu and the article from 1024px;
 * below that the menu folds into a "`menuLabel`" bar under the title, or goes if there's no `menuLabel`.
 * `layout="legal"` puts "On this page" under the menu and widens the article.
 */
export function ArticleShell({
  top,
  menu,
  menuLabel,
  search,
  toc = [],
  aside,
  layout = "docs",
  children,
}: {
  /** The PageTop. */
  top: React.ReactNode;
  menu: React.ReactNode;
  menuLabel?: string;
  /** Stays put over the menu while it scrolls. */
  search?: React.ReactNode;
  toc?: [id: string, label: string][];
  /** Under "On this page". */
  aside?: React.ReactNode;
  layout?: "docs" | "legal";
  children: React.ReactNode;
}) {
  const legal = layout === "legal";
  return (
    <SitePage glow="article">
      <div
        className={`mx-auto grid w-full px-5 pb-16 sm:px-10 lg:pb-24 ${
          legal
            ? "max-w-[1232px] lg:grid-cols-[264px_minmax(0,760px)] lg:gap-x-[68px]"
            : "max-w-[1440px] lg:grid-cols-[248px_minmax(0,1fr)] lg:gap-x-12 lg:pl-8 xl:grid-cols-[248px_minmax(0,1fr)_224px] xl:gap-x-16"
        }`}
      >
        <aside className="hidden lg:block">
          <div className={sticky}>
            {search && <div className="relative z-10 pt-12">{search}</div>}
            <MenuScroll className={`${css.scroll} flex min-h-0 flex-col gap-8 overflow-y-auto pb-10 ${search ? "pt-7" : "pt-12"}`}>
              {menu}
              {legal && toc.length > 0 && <Toc items={toc} />}
            </MenuScroll>
          </div>
        </aside>

        <article className={`mx-auto flex w-full min-w-0 flex-col gap-5 pt-24 text-[17px] leading-7 lg:pt-[138px] ${legal ? "" : "max-w-[700px]"}`}>
          {top}
          {menuLabel && (
            <details className={`${card} group lg:hidden`}>
              <summary className="flex min-h-[50px] list-none items-center justify-between gap-3 px-[15px] text-[15px] font-medium text-(--ink) [&::-webkit-details-marker]:hidden">
                {menuLabel}
                <ChevronDown aria-hidden className="size-4 text-(--text-muted) transition group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <div className="flex flex-col gap-6 border-t border-(--line) p-[15px]">
                {search}
                {menu}
              </div>
            </details>
          )}
          {children}
        </article>

        {!legal && (
          <aside className="hidden xl:block">
            <div className={`${sticky} ${css.scroll} gap-6 overflow-y-auto pt-12 pb-10`}>
              {toc.length > 0 && <Toc items={toc} />}
              {aside}
            </div>
          </aside>
        )}
      </div>
    </SitePage>
  );
}
