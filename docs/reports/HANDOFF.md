# Handoff — auth fixes + demo-data isolation

## Why this file exists

The work is **committed locally but NOT on GitHub**. This session's GitHub
connection is closed, so the commits could not be pushed.

Verified state at handoff:

```
branch   arena/01a0623b-school-connect-4
HEAD     dde92af  docs: record the scoped deleteCurrentUserData fix
         f92090e  Delete the departing user's own data, not the demo seed
         b34aed7  Reset syllabus progress for real users; keep the curriculum
         fa5f572  Stop demo/seed data leaking into real user sessions
base     bf7229e  Add files via upload
tree     clean
```

`origin/main` is at `41d7b4f` (the merge of PR #2). Checked directly:

```
git cat-file -e origin/main:src/lib/profileName.ts   -> NOT present
git cat-file -e origin/main:src/lib/userScope.ts     -> present, but WITHOUT DEMO_RECORD_IDS
git show origin/main:server.ts | grep -c check-verified -> 0
```

So a **new session cloned from GitHub will have PR #2's work but none of the
fixes below.** `docs/patches/all-fixes.patch` is what carries them across.

## What is in the patch

10 files, 4 of them new. No `.env`, no `package-lock.json`, no build output.

```
server.ts                                  + POST /api/auth/check-verified
src/lib/profileName.ts                     (new)  sign-up name resolution
src/lib/__tests__/profileName.test.ts      (new)  22 tests
src/lib/userScope.ts                       + DEMO_RECORD_IDS, stripDemoRecords
src/lib/__tests__/userScope.test.ts        (new)  17 tests
src/services/authService.ts                + checkEmailVerifiedOnServer, name repair
src/components/auth/AuthForm.tsx           + cross-device polling, auto sign-in
src/components/auth/LoginPage.tsx          + OAuth state machine, timeout, retry
src/context/AppContext.tsx                   demo-data isolation, hydration routing,
                                             scoped deleteCurrentUserData
FIXES.md                                     write-up
```

sha256 `3d5fcb95b6a70c25351937cf0becdb81aff110a6e1e5aa66001e2db800ac6481`

## The four things this fixes

1. **Cross-device email verification** — confirming the link on a phone now lets
   the laptop sign itself in. `POST /api/auth/check-verified` asks Supabase's
   admin API about the *account*, not the caller's session; the verify screen
   polls it every 5 s for 3 minutes and completes the login on its own.

2. **Google sign-in infinite spinner** — `isOAuthProcessing` was a one-way flag
   that nothing ever cleared. Now a real state machine: provider errors surface
   immediately, a 12 s timeout stops the spinner and offers **Retry Login**, and
   the URL is cleaned so a refresh cannot replay a single-use `?code=`.

3. **Sign-up name replaced by the Gmail name** — `src/lib/profileName.ts` ranks
   typed name → OAuth `full_name` → existing real name → email prefix, and
   `ensureProfile()` repairs a placeholder via a single-column UPDATE.

4. **Demo data leaking into real sessions** — a real user was shown, and on one
   path uploaded, the hardcoded demo dataset. Four holes closed: unconditional
   seeding in the `useState` initializers, write-through effects pushing the
   seeded state to Supabase before the isolation effect landed, four collections
   the isolation effect never reset, and shared localStorage keys that leaked
   data between accounts in both directions.

## How to apply it in a new session

```bash
cd <repo>

# 1. Dependencies. NOTE: `npm ci` FAILS in this repo — package-lock.json is out
#    of sync with package.json (recharts@3.10.1, @reduxjs/toolkit@2.12.0 and
#    others are missing from the lock file). Pre-existing, unrelated.
npm install --no-package-lock

# 2. Check, then apply.
git apply --check docs/patches/all-fixes.patch
git apply docs/patches/all-fixes.patch

# 3. Verify.
./node_modules/.bin/tsc --noEmit     # expect: no output
npx vitest run                       # expect: 72 tests, 5 files, all pass
npm run build                        # expect: vite build + esbuild server, no errors
npm run build                        # expect: PASS

# 4. Commit and push.
git add -A
git commit -m "Fix auth flows and stop demo data leaking into real user sessions"
git push -u origin <branch>
```

Already verified against a pristine `origin/main` (41d7b4f) worktree:
`git apply` clean, `tsc --noEmit` PASS, `vitest run` 72/72 PASS.

If it conflicts because `main` moved on:

```bash
git apply --3way docs/patches/all-fixes.patch
```

## What is stripped vs. reset vs. kept

* **Stripped entirely** — demo-owned rows: seeded tests, attempts, bookmarks,
  daily goals, marketplace listings, chat channels/messages, the demo
  institution, and per-student syllabus progress records. Matched by
  `DEMO_RECORD_IDS` (69 ids, dumped at runtime).
* **Reset, not deleted** — the syllabus. `INITIAL_SYLLABUS` mixes the JEE/NEET
  chapter/topic structure with the demo student's progress (`status:
  'Completed'` on 3 chapters, 21 topics `completed: true`). `resetSyllabusProgress()`
  keeps the curriculum and zeroes the state, so a new user starts at 0% instead
  of inheriting someone else's finished chapters — and the tracker is not empty.
  Storage moved to a per-user key (`syllabus_${id}`).
* **Kept as-is** — NCERT resources and the exam/class label lists. Verified, not
  assumed: `NCERTResource` declares no progress field at all, and
  `DEFAULT_EXAMS` / `DEFAULT_CLASSES` are plain string arrays.

## "Delete my data" was deleting the wrong person's data

`deleteCurrentUserData()` removed only the shared `sc_*` keys — which are the
**demo** session's keys. Everything a real user owns is namespaced by user id
(`sc_tests_<id>`, `sc_testAttempts_<id>`, `sc_questions_<id>`, `sc_bookmarks_<id>`,
`sc_dailyGoals_<id>`, `sc_syllabus_<id>`, `sc_studentSyllabusRecords_<id>`,
`sc_marketplaceItems_<id>`, `sc_channels_<id>`, `sc_chatMessages_<id>`) and none
of those were touched. It then restored `INITIAL_*` into memory — i.e. re-seeded
the demo student's progress, the exact data the caller asked to remove.

It now clears `SCOPED_COLLECTIONS` under `sc_<key>_<uid>` for a real user (under
the shared key for a demo session, since demo writes go there), plus
`sc_currentAttempt`, the onboarding flag and `sc_currentUser`, and tears down the
auth session through `signout()` so the wiped account cannot stay signed in
against an empty state. `signout()` owns the session key and also ends the
Supabase session — removing the key directly would have missed the latter.

## Configuration still needed on your side

Not code problems; the patch cannot fix these:

1. **`SUPABASE_SERVICE_ROLE_KEY` in `.env`** — absent now, so
   `/api/auth/check-verified` returns `503` and the cross-device watcher shows
   "Automatic detection is unavailable". The 6-digit code path still works.
2. **Supabase → Auth → URL Configuration → Redirect URLs** — allowlist the exact
   app origin. `signInWithGoogle()` sends `redirectTo: window.location.origin`.
3. **Supabase → Auth → Providers → Google** — enable with a valid Client ID and
   Secret.

Also pre-existing: `.env` is tracked by git despite `.gitignore:5` (tracked since
`bf7229e`, not introduced by this work) — `git rm --cached .env` to fix.

## Not verified anywhere

The real Google OAuth round-trip, the Supabase profile UPDATE, and the
browser-level first-paint / cross-account-leak behaviour. This sandbox has no
browser and no outbound network, and an OAuth hash fragment is never sent to a
server. Those were reasoned from code and covered by unit tests on the pure
helpers, not exercised in a real session.

---

## Handoff — 2026-09-08: audit #1–#34 complete, re-audited, docs synced

**Branch:** `arena/01a0815d-school-connect-4` (same branch as before; all work
today is committed AND pushed — nothing pending).

**What today did (vs earlier handoff):** earlier sessions built auth +
demo-isolation + test engine. Today: fixed all 34 audit items, ran the full
gate (`tsc` 0 errors · vitest **479/479** · `npm run build` PASS), smoke-tested
dev (`/api/health` 200, OTP round-trip mints `SC-STU-*` account), ran a fresh
audit (5 findings, all fixed: phantom negative marking, fake attachments,
fake phone, false PYQ claim, sidebar null-guard), and updated every doc file.

**Key files touched today:** `server.ts` (marking scheme), `src/types.ts`
(`Test.marksPerQuestion/negativeMarks`), `CBTTestEngine`, `DoubtChatSystem`,
`AppContext` (routing results, blind-link removal, auto-reply gating),
`Student/Teacher/Institution/Parent Dashboards`, `SyllabusTracker`,
`TestResultView`, `PYQExplorer`, `StudyHub`, `NCERTHub`, `FriendsView`,
`Sidebar`, `RoleSwitcherBottomSheet`, `StudyTimer`, `ProfileModal`, `AuthForm`.

**Next:** deploy preview → click-test role flows → Supabase-mode pass with
real keys (OTP/presence/submit paths are code-honest but live-unverified).
