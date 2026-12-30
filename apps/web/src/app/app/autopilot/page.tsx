import { drawnFor } from "@/components/app/drawn-for";
import { NewRoutine, Routines } from "@/components/app/autopilot";
import { Page } from "@/components/app/ui";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeading } from "@/components/ui/heading";
import { AgentHint } from "@/components/ui/notice";
import { load } from "@/lib/meerko";

export default drawnFor(async function AutopilotPage() {
  const [routines, me] = await load((c) => Promise.all([c.listRoutines(), c.me()]));
  const hasReplies = routines.some((r) => r.when === "replies");
  const on = routines.filter((r) => r.status === "active");
  const next = on.filter((r) => r.nextDueAt).sort((a, b) => a.nextDueAt!.localeCompare(b.nextDueAt!))[0];
  const nextText =
    next &&
    new Date(next.nextDueAt!).toLocaleString("en-GB", {
      timeZone: next.cadence?.timezone ?? "UTC",
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }) + (next.cadence?.timezone ? "" : " UTC");

  return (
    <Page>
      <PageHeading
        title="Autopilot"
        meta={
          routines.length === 0
            ? "Routines your own AI runs: when replies arrive, or on a schedule."
            : [`${routines.length} ${routines.length === 1 ? "routine" : "routines"}`, `${on.length} on`, nextText && `next run ${nextText}`]
                .filter(Boolean)
                .join(" · ")
        }
        actions={<NewRoutine hasReplies={hasReplies} />}
      />
      {routines.length === 0 ? (
        <Card className="grid grid-cols-[minmax(0,1fr)] place-items-center *:max-w-full sm:min-h-[600px]">
          <EmptyState
            figure="/kit/switch.webp"
            title="No routines yet"
            actions={
              <div className="w-[640px] max-w-full">
                <AgentHint command="create a Meerko routine that drafts answers to my new replies">Your agent can set it up too.</AgentHint>
              </div>
            }
          >
            A brief your AI follows: answer new replies, or find ten leads every weekday morning.
          </EmptyState>
        </Card>
      ) : (
        <Routines routines={routines} canSetTrigger={!!me.user} hasReplies={hasReplies} />
      )}
    </Page>
  );
});
