import type { ReactNode } from "react";
import { load } from "@/lib/meerko";
import { PageWorkspace } from "./page-workspace";

/** Wraps every page of the app: it remembers which workspace it was drawn for, so what it saves goes there. */
export const drawnFor = <P extends unknown[]>(Page: (...props: P) => Promise<ReactNode>) =>
  async function DrawnFor(...props: P) {
    const me = load((c) => c.me());
    me.catch(() => {});
    // The page first: when it sends the browser elsewhere (signing in, then back here), that's the redirect that counts.
    const children = await Page(...props);
    const { workspace } = await me;
    return (
      <PageWorkspace id={workspace.id} name={workspace.name}>
        {children}
      </PageWorkspace>
    );
  };
