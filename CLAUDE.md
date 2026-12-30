@AGENTS.md

# Meerko

Open-source GTM agent: pnpm + Turborepo monorepo (`apps/api` Hono API, `apps/web` Next.js site and
dashboard, `apps/worker`, `packages/{db,core,sdk,cli,mcp}`). Self-hosting runs from `docker-compose.selfhost.yml`.
Meerko Cloud's infrastructure and deploy runbook are kept privately by the maintainers, outside this repo.

## Branches and releases

| Branch | What it is |
|---|---|
| `dev` | Where work lands: every pull request goes into `dev` |
| `main` | Released code. Meerko Cloud deploys from it |

**Releases are manual**: nothing ships on its own. The `promote` workflow fast-forwards `main` to
`dev` only when a maintainer runs it by hand (Actions → promote, type `promote`), after the release
gate briefing (09:00, 15:00 and 21:00 Madrid time). It has no schedule, and `scripts/promote-gate.test.sh`
fails if one comes back. A promote ships everything on `dev`, so hold a risky PR unmerged until it's
ready. **Promote by fast-forward only**. **Never open a pull request from `dev` into `main`**: it
puts a merge commit on `main` that `dev` doesn't have, and every later fast-forward is rejected.
`verify.yml` fails such PRs. If `main` has diverged anyway: `git checkout dev && git merge origin/main
&& git push origin dev`, confirm `git rev-parse dev^{tree}` didn't change, then promote.

Migrations run on deploy: the API's build applies pending ones after the tests pass and before the new revision
takes traffic, so merging a PR with a migration needs no manual step, and the next promote migrates production. A
failed migration fails the deploy and the old revision keeps serving. Keep migrations idempotent and
backwards-compatible with the code still running (add columns with defaults, backfill in SQL); one that drops
something goes after the code that stops using it. The web app deploys separately, so it must not need a column the
API hasn't migrated yet.

## Making a change

1. `./scripts/new-worktree.sh feat/<thing>`: a new branch from `origin/dev` in
   `.claude/worktrees/`, with `.env` linked and dependencies installed from the pnpm store.
2. Work and commit there. Run `pnpm typecheck` and the tests for the packages you touched.
3. Push, open a PR into `dev` (`gh pr create --base dev`), and merge it once it's green. Sign off each commit
   (`git commit -s`, CONTRIBUTING.md).
4. `git worktree remove .claude/worktrees/<slug>` after the merge.

## Surface parity

The dashboard, the MCP server, the CLI and the public REST API do the same things. They're all clients of `/v1`:
logic goes in `packages/core` behind a `/v1` route, and each surface calls it through `@meerko/sdk` (the hosted MCP
in-process). No surface talks to the database or core directly, so there's no second engine to keep in sync.

- Every `/v1` route has an entry in `apps/api/src/v1/spec.ts` (request and response schemas, who may call it). The
  route validates with that schema, and `pnpm api:spec` builds `apps/web/public/openapi.json` and `/docs/api` from it.
- `apps/api/src/surfaces/capabilities.ts` says, for each capability, where each surface offers it, or why it doesn't
  (`deliberately_absent`), or that it hasn't caught up yet (`missing`). Adding a route, MCP tool, CLI command or web
  server action means updating its row in the same PR. A `missing` cell is a gap to close, not a place to park
  something.
- The gate: `pnpm typecheck` (includes `docs:reference --check` and `api:spec --check`) and
  `pnpm --filter @meerko/api test` (`spec.test.ts`, `capabilities.test.ts`). The API deploy runs both.

## Lifecycle emails

The emails PostHog Workflows send to Meerko Cloud's users (welcome, onboarding nudges, sending stopped, credits low)
live in `apps/api/src/lifecycle/`, and **git is the only writer of their copy**: `pnpm --filter @meerko/api
posthog-emails [--env dev|prd]` compares PostHog with git, `--apply` overwrites PostHog (an edit made in PostHog's editor
is lost), and the lifecycle test keeps `apps/api/posthog/email-templates.json` equal to the modules
(`UPDATE_LIFECYCLE_EMAILS=1 pnpm --filter @meerko/api exec vitest run src/lifecycle` regenerates it). The workflow graph
(trigger, waits) is built in PostHog, dev first, and its step ids go in each email's `targets`; each email's `trigger`
records it. Every Meerko email, these and the transactional ones, renders through one layout, core's
`packages/core/src/mail/email-layout.ts` (logo, headline, one button, the kit's colours); `shell.ts` adds what only the
lifecycle ones have: the banner, Iker's signature and the footer. The onboarding ones
pick the user's next step at send from person properties the API sets once (`sequence.ts`).
`pnpm --filter @meerko/api email-preview [dir]` renders every Meerko email in each state, with an `index.html` to look
through them; `email-banners` redraws the banners in `apps/web/public/email/heroes/`. Emails already sent load their
banner by name, so a redesign gets new file names and the old files stay. The API deploy's last step runs
`posthog-emails --apply --env prd`: it waits up to 5 minutes for the web app to serve every picture the emails use, and
if one is still missing it writes nothing and PostHog keeps its current emails (`email-pictures.ts`). That doesn't turn
the deploy red, so look in that step's log; the next API deploy tries again. Copy is
public-facing: it needs Iker's OK before a prd workflow is enabled. Transactional mail (sign-in links, the digest,
mailbox holds) stays in core's `SystemMailer`.

## This tree is shared

Several sessions share this checkout, one `.git` and one HEAD. If any session runs `git checkout`,
every other session's next commit lands on *that* branch.

- `.githooks/pre-commit` refuses commits on `dev` and `main` (`ALLOW_COMMIT_ON_TRUNK=1` overrides).
  It can't catch a peer switching to *their* feature branch: check `git branch --show-current`
  before each commit.
- Beyond a quick edit, work in a worktree (above), and leave this tree clean.
- `pnpm install` sets `core.hooksPath`, `merge.autoStash` and `rebase.autoStash` (the `prepare`
  script), so a pull re-applies local edits instead of aborting.
