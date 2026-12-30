"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useEffect, useLayoutEffect, type ReactNode } from "react";
import { setPageWorkspace, type PageWorkspace as Workspace } from "./act";

const Around = createContext<string | null>(null);

/** Tells the page which workspace the sidebar around it shows. */
export const AroundWorkspace = ({ id, children }: { id: string; children: ReactNode }) => <Around value={id}>{children}</Around>;

/** Before the page in the tree, so its actions know the workspace even when something calls one as it appears. */
export function Stamp({ id, name }: Workspace) {
  useLayoutEffect(() => setPageWorkspace({ id, name }), [id, name]);
  return null;
}

/**
 * The workspace a page was drawn for: its actions only run there (act.ts). Moving between pages keeps the sidebar, so
 * when another tab has switched workspace in the meantime, this draws the sidebar again to match the page.
 */
export function PageWorkspace({ id, name, children }: Workspace & { children: ReactNode }) {
  const router = useRouter();
  const around = use(Around);
  useEffect(() => {
    if (around && around !== id) router.refresh();
  }, [around, id, router]);
  return (
    // The key: nothing typed for one workspace is left on screen in another.
    <div key={id} className="contents">
      <Stamp id={id} name={name} />
      {children}
    </div>
  );
}
