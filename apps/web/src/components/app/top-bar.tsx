import { Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";

/** The workspace-wide actions. Each page's own primary button stays the only black one. On a phone they're in the sidebar's bar. */
export function TopBar() {
  return (
    <div className="hidden h-[52px] items-center justify-end gap-2 px-6 lg:flex">
      <ButtonLink href="/docs" variant="ghost" size="sm">
        Docs
      </ButtonLink>
      <ButtonLink href="/app/leads/find" variant="secondary" size="sm" icon={<Plus aria-hidden />}>
        Find leads
      </ButtonLink>
    </div>
  );
}
