import { Gone } from "@/components/app/gone";

export default function NotFound() {
  return (
    <Gone title="This table no longer exists" href="/app/leads" back="Go to Leads">
      It may have been deleted, or it belongs to another workspace.
    </Gone>
  );
}
