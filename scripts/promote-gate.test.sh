#!/usr/bin/env bash
# Checks the promote gate: .github/workflows/promote.yml ships to production only when a
# maintainer runs it by hand and types "promote". Nothing else may start it, so a release never
# goes out on its own (the 20:00 schedule was removed on 2026-11-23).
set -euo pipefail
cd "$(dirname "$0")/.."
WORKFLOW=.github/workflows/promote.yml
fail=0
ok()  { echo "ok   $1"; }
bad() { echo "FAIL $1"; fail=1; }

# The workflow's code, without comments and blank lines. Read it with <<<"$CODE", never through a
# pipe: `grep -q` stops at the first match, the writer then dies of SIGPIPE, and pipefail reports
# the match as a failure.
CODE=$(sed -e 's/^[[:space:]]*#.*$//' -e '/^[[:space:]]*$/d' "$WORKFLOW")

# The triggers: the keys nested one level under the top-level `on:`.
TRIGGERS=$(awk '
  /^on:/ { inside = 1; next }
  inside && /^[^[:space:]]/ { inside = 0 }
  inside && /^  [^[:space:]]/ { sub(/:.*/, ""); gsub(/[[:space:]]/, ""); print }
' <<<"$CODE" | sort | tr '\n' ' ')

if [ "$TRIGGERS" = "workflow_dispatch " ]; then
  ok "the only trigger is workflow_dispatch"
else
  bad "triggers are '$TRIGGERS', want only workflow_dispatch"
fi

if grep -qE '^[[:space:]]*(schedule:|-?[[:space:]]*cron:)' <<<"$CODE"; then
  bad "the workflow has a schedule; production ships by hand only"
else
  ok "no schedule or cron"
fi

if grep -qE '^[[:space:]]+confirm:' <<<"$CODE" \
  && grep -qF "if: inputs.confirm != 'promote'" <<<"$CODE"; then
  ok "the run is refused unless confirm is 'promote'"
else
  bad "the confirm input, or the step that refuses a run without it, is missing"
fi

# The confirmation is the first step, before anything is checked out or pushed.
FIRST_STEP=$(awk '/^    steps:/ { getline; print; exit }' <<<"$CODE")
if [[ "$FIRST_STEP" == *"Check the confirmation"* ]]; then
  ok "the confirmation is checked first"
else
  bad "the first step is '$FIRST_STEP', want the confirmation check"
fi

exit $fail
