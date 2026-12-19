# Syncing with upstream FreeLingo

OpenLingo is a fork of [FreeLingo](https://github.com/artcc/freelingo) and shares its Git history,
so upstream changes arrive as ordinary merges. Because the fork removed billing and renamed the
project, many upstream changes touch lines the fork also changed. This guide keeps merges safe.

## What runs automatically

`.github/workflows/upstream-sync.yml` runs every Monday (and on demand from the Actions tab):

- **No new commits:** nothing happens.
- **Clean merge:** it pushes an `upstream-sync/<sha>` branch, opens a pull request into `main`, and
  dispatches the PR checks on that branch. The PR body lists the upstream commits and the
  fork-guard result.
- **Conflicts:** it opens an issue named `Upstream sync conflict <sha>` with the conflicted files
  and the upstream commits. Resolve it locally (below).

It never merges into `main`. Upstream code is third-party code: review every sync PR.

One-time repository setting: Settings → Actions → General → **Allow GitHub Actions to create and
approve pull requests**.

If upstream changes anything under `.github/workflows/`, the automatic push fails, because
`GITHUB_TOKEN` cannot write workflow files. Merge that sync locally.

## Merging locally

```bash
git remote add upstream https://github.com/artcc/freelingo.git   # once
git fetch --no-tags upstream main
git switch -c upstream-sync/manual main
git merge --no-ff upstream/main
# resolve conflicts (rules below), then:
python3 scripts/fork-guard.py
./scripts/local.sh backend python -m pytest -q
./scripts/local.sh frontend npm run lint && ./scripts/local.sh frontend npx tsc --noEmit
./scripts/local.sh frontend npm run test:run
git push -u origin upstream-sync/manual   # then open a PR
```

## Conflict rules

- **Billing stays removed.** Drop upstream changes to removed code: Stripe, RevenueCat, freemium,
  trials, paywalls, pricing, Premium prompts, the assessment voice demo, and their tests, settings,
  and translation keys. If an upstream feature mixes useful work with gating, keep the feature
  and remove the gate.
- **Keep the OpenLingo name.** Resolve brand conflicts to `OpenLingo`/`openlingo`. Upstream
  attribution links (`github.com/artcc/freelingo`) stay as they are.
- **Translations (`messages/*.json`).** Take upstream's new and changed strings, then replace
  `FreeLingo` with `OpenLingo` in them. Do not restore removed billing keys.
- **Migrations.** Upstream revisions after `0066` will branch from `0066_marketing_email_consent`,
  next to the fork's `0067_remove_billing`. Change the first new upstream revision's
  `down_revision` to the fork's current head, keeping a single chain. Never edit a revision that
  has already been deployed; if one was, add a merge revision instead
  (`alembic merge heads`). Drop upstream revisions that only add billing schema.
- **`CHANGELOG.md`.** Keep the fork's entries. Upstream release notes do not belong here verbatim;
  summarize what the sync brings in the fork's unreleased section.
- **Licensing (`REUSE.toml`).** If the sync adds files, they are upstream code and need nothing.
  If you modify an upstream file for the first time while resolving, add it to the "modified" list.

## The fork guard

`scripts/fork-guard.py` runs in PR checks and fails when:

- billing code, configuration, or dependencies reappear;
- the FreeLingo name appears outside upstream attribution;
- Alembic migrations stop forming a single head.

Run it locally after every merge. When it flags an intentional use, adjust the allow-list in the
script rather than working around it.
