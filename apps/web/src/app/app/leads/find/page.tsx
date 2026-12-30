import { Coins } from "lucide-react";
import Link from "next/link";
import { drawnFor } from "@/components/app/drawn-for";
import { FindLeads } from "@/components/app/find-leads";
import { Page } from "@/components/app/ui";
import { PageHeading } from "@/components/ui/heading";
import { AgentHint } from "@/components/ui/notice";
import { load } from "@/lib/meerko";

export default drawnFor(async function FindLeadsPage() {
  const [tables, credits] = await load((c) => Promise.all([c.listTables(), c.getCredits()]));
  return (
    <Page>
      <PageHeading
        eyebrow={
          <>
            <Link href="/app/leads">Leads</Link> /
          </>
        }
        title="Find leads"
        meta={credits.enabled ? "Counting is free · 1 credit per lead added" : "Counting is free"}
        actions={
          // Below `lg` the balance is in the bar at the top.
          credits.enabled && (
            <span className="hidden h-10 items-center gap-2 rounded-kit border border-kit-line-strong bg-white px-3.5 text-[14px] text-kit-muted lg:inline-flex">
              <Coins aria-hidden className="size-4" />
              <span className="font-semibold text-kit-text">{(credits.balance ?? 0).toLocaleString("en")}</span>
              credits
            </span>
          )
        }
      />
      <FindLeads tables={tables.map((t) => ({ id: t.id, name: t.name }))} credits={credits.enabled ? credits.balance : null}>
        <AgentHint command="find 50 fintech CTOs in Spain">Or ask your agent.</AgentHint>
      </FindLeads>
    </Page>
  );
});
