import { Gone } from "@/components/app/gone";

export default function NotFound() {
  return (
    <Gone title="This sequence no longer exists" href="/app/sequences" back="Go to Sequences">
      It may have been deleted, or it belongs to another workspace.
    </Gone>
  );
}
