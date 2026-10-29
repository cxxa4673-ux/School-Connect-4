# Vercel deploy: commit identity (`Deployment was blocked`)

**Status:** active rule · **First hit:** 2026-10-29 · **Guard:** `npm run check:commit-identity`

## The symptom

A pull request is fully green — type-check, tests, build — and then:

```
Some checks were not successful
1 failing, 1 neutral, 1 skipped, 3 successful
- Vercel - Deployment was blocked        [Details]
```

The Vercel details page opens to "Deployment was blocked", and **there is no
build log**, because nothing was ever built. `main` keeps the merged code while
production keeps serving the previous deployment, so "it is merged but the site
did not change" is the report you get from users.

## The cause

Production deploys from GitHub `main` via Vercel's **Git integration** on a
**Hobby** account. Hobby includes a single developer seat, and Vercel decides
*who is deploying* by resolving the **commit author email** against the GitHub
account linked to the Vercel owner:

- commit author = an address on the owner's linked GitHub account → build runs;
- anything else (an agent identity, a bot, another teammate, an unlinked
  address) → `TEAM_ACCESS_REQUIRED`, deployment blocked.

Full message Vercel gives:

> The Deployment was blocked because the commit author does not have
> contributing access to the project on Vercel. Hobby teams do not support
> collaboration.

Only the **author** matters on the deploy gate. `GitHub <noreply@github.com>`
appears as the *committer* of pull-request merge commits and is fine.

On 2026-10-29 the fix commit for the BYOK/AI-key work was authored as
`Arena Agent <agent@arena.ai>`. Everything passed; the deploy was blocked.

## The rule

Every commit that will land on `main` must be authored by the repository owner:

| Field | Value |
| --- | --- |
| name | `cxxa4673-ux` |
| email | `321337344+cxxa4673-ux@users.noreply.github.com` |
| also accepted | `cxxa4673@gmail.com` (verified on the same GitHub account) |

Set it **before** the first commit of a branch:

```bash
git config user.name  "cxxa4673-ux"
git config user.email "321337344+cxxa4673-ux@users.noreply.github.com"
```

Do not commit as `Arena Agent`, `arena@example.com`, `Claude
<noreply@anthropic.com>`, copilot, or any other machine identity.

## Check it before you push

```bash
npm run check:commit-identity                        # origin/main..HEAD
node scripts/check-commit-identity.mjs --range a..b  # any range
node scripts/check-commit-identity.mjs --all         # history audit (advisory)
```

Exit `1` lists every commit in the range that would block the deploy, with the
exact `--reset-author` command to fix it. It is offline and reads only `git log`.

## Fixing a branch that already has the wrong identity

```bash
git rebase --exec 'git commit --amend --no-edit --reset-author' origin/main
git push --force-with-lease origin <your-branch>
```

Then merge as usual. **Never force-push `main`** and never "fix" it by pushing an
empty commit: the empty commit carries the same wrong author and is blocked too.

## If a merge already landed with a bad author

The merge commit on `main` was created by GitHub with the **merging** account as
its author, so the deploy after a merge normally succeeds even when the branch's
own commits were mis-authored. If a `main` commit really is mis-authored and the
deploy is blocked, the only safe remedy is a **new owner-authored commit** on top
(e.g. the next fix); do not rewrite `main` history.

## Related

- `CLAUDE.md` → "Deployment: commit identity decides whether Vercel builds"
- `scripts/check-commit-identity.mjs`
- `src/lib/__tests__/commitIdentityGate.test.ts` (the gate is itself tested)
