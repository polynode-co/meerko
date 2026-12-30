import { actionCall } from "@/lib/action-call";
import { inboxStamp, readInbox, viewOf } from "@/lib/inbox-views";
import { meerko } from "@/lib/meerko";

/**
 * What an open Inbox asks to know if there's anything new, only in the workspace it was drawn for. A failure is only
 * a status: the page keeps what it shows.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  return actionCall.run({ workspace: q.get("workspace") ?? "" }, async () => {
    try {
      const stamp = inboxStamp(await readInbox(await meerko(), viewOf(q.get("view"))));
      return Response.json({ stamp }, { headers: { "cache-control": "no-store" } });
    } catch {
      return new Response(null, { status: 503 });
    }
  });
}
