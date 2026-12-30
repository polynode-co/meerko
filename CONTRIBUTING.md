# Contributing

Thanks for helping. Meerko is a pnpm + Turborepo monorepo; the [README](README.md) has the layout and the
[self-hosting guide](https://meerko.ai/docs/self-hosting) gets a local copy running.

## Where help is most useful

- **Integrations:** the plugins and skills under `integrations/`.
- **Docs:** pages under `apps/web/src/app/docs`, and the guides.
- **Translations** and **small UI fixes** in the dashboard.

Issues labelled [good first issue](https://github.com/polynode-co/meerko/labels/good%20first%20issue) are scoped for a
first pull request. For a new feature, open an issue first so we can agree on it before you write the code. Some
areas (sign-in and OAuth, mailbox credentials, sending, billing, enrichment providers, workflows and releases) have a
code owner in [.github/CODEOWNERS](.github/CODEOWNERS), whose review they need.

## Working on a change

- **Branches:** work from `dev`, open pull requests into `dev`. `main` is the released code and only moves forward from `dev`.
- **Checks:** run `pnpm typecheck` and `pnpm test`. Without a database, the database tests (`*.db.test.ts`) skip. To run
  them too, start the local Postgres and name it:

  ```sh
  pnpm db:up
  DATABASE_URL=postgres://meerko:meerko@127.0.0.1:54329/meerko pnpm test
  ```

  They create scratch databases on that server (`meerko_test_…`), apply the migrations there and drop them at the end,
  so your own data isn't touched; the user needs permission to create databases. For one file, run vitest in its package:
  `DATABASE_URL=… pnpm --filter @meerko/api exec vitest run src/website.db.test.ts`. Every pull request runs them all,
  and the check fails if one was skipped.
- **MCP tools and CLI commands:** the docs' reference is generated from them. After changing one, run `pnpm docs:reference`.
- **Docs:** they're pages under `apps/web/src/app/docs`. Claims about the product have to match the code.
- **Commits:** one change per commit, with a message that says what it does and why.

- **Surfaces:** the dashboard, MCP server, CLI and REST API do the same things through `/v1`. A change to one updates
  its row in `apps/api/src/surfaces/capabilities.ts`.

## Sign-off

Meerko uses the [Developer Certificate of Origin](https://developercertificate.org/): sign off every commit with
`git commit -s`, which adds a `Signed-off-by: Your Name <you@example.com>` line. It certifies you wrote the change, or
otherwise have the right to submit it under the project's licence.

## Contributor licence agreement

Before we merge your first pull request, we ask you to sign a contributor licence agreement, once:

- the [Individual agreement (ICLA.md)](ICLA.md) if you contribute for yourself;
- the [Entity agreement (CCLA.md)](CCLA.md) if you contribute for your employer or another organisation.

Both are based on FSFE's [Fiduciary License Agreement](https://fsfe.org/activities/fla/) (FLA), the model other
open-source projects such as Postiz use. You give Polynode an exclusive licence to your contribution and get a licence
back, so you can still use your own work however you like. In return, Polynode promises to license it only under
licences that are both Free Software and Open Source, and, if Meerko is ever also offered under other terms, to keep a
free and open-source version available. It lets one owner defend and relicense the code as a whole, while making sure
Meerko stays open.

**How to sign:** open your pull request. A bot comments with a link to the agreement and a sentence to copy; post that
sentence as a comment on the pull request:

> I have read the Meerko CLA and I hereby sign it

One signature covers every future pull request from the same GitHub account. The signature is stored in a private
repository, not in this one. For the entity agreement, someone who can sign for your organisation fills it in, with
the GitHub accounts that contribute for it, and sends it to the address in [CCLA.md](CCLA.md); once we've recorded
those accounts, the check passes for their pull requests.

The CLA and the sign-off do different things, and a contribution needs both: the sign-off says who wrote the change,
the CLA grants the rights to it.

## Licence

The project is [AGPL-3.0](LICENSE). The client packages `packages/sdk`, `packages/cli` and `packages/mcp`, and the
plugins under `integrations/` that carry an MIT licence file, are [MIT](packages/sdk/LICENSE). Under the CLA, your
contribution is licensed to the public under the licence of the code it changes.

Please follow the [code of conduct](CODE_OF_CONDUCT.md).
