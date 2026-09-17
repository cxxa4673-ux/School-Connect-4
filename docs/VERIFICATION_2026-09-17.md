# Verification record — 2026-09-17

> **What this file is:** the result of commands that were actually executed on
> this machine, with raw output. Previous reports in this repo state "tsc clean ·
> 1153 passing · build PASS"; this is that claim re-run from a clean checkout, so
> the numbers below can be trusted as evidence rather than carried forward.

| | |
| --- | --- |
| Commit | `1ede34ec7d28df5f8c1621f22ebd931112bb59d5` |
| Branch | `arena/01a0ae96-school-connect-4` |
| Runtime | Node `v22.22.3`, npm `10.9.8`, Linux sandbox |
| Install | `npm install` → 496 packages, 14 s, no errors |
| Config | **No `.env` present** — every run below is the backend-less configuration |

---

## Results

| Gate | Command | Result |
| --- | --- | --- |
| Types | `npx tsc --noEmit` | **PASS** — 0 errors, 22 s |
| Tests | `npx vitest run` | **PASS — 107 files / 1153 tests**, 0 failures (457 s) |
| Build | `npm run build` | **PASS** — vite client + `dist/server.cjs` (374 KB), 12.6 s |
| Lockfile | `npm ci --dry-run` (what Vercel runs) | **PASS** — 589 packages resolved, lockfile in sync |
| Dev server | `npm run dev` | Boots on `0.0.0.0:3000` `[DEVELOPMENT]`, no crash |
| Prod server | `NODE_ENV=production node dist/server.cjs` | Boots on `0.0.0.0:3100` `[PRODUCTION]`, no crash |

### Endpoint smoke

```
GET  /api/health         200  {"status":"healthy","environment":"..."} + AI chain state
GET  /api/public-config  200  ok:true, channels reported honestly
GET  /                   200  SPA shell (7653 b dev / 7805 b prod)
GET  /landing.html       200  text/html, 101958 b
GET  /api/nonexistent    404  (no stack trace leaked)
```

### Security probes (all denied, both servers)

```
/.env 404   /server.ts 404   /src/App.tsx 404   /.git/config 404
/download 404   /download/file 404   --path-as-is /../../.env 404
```

### Startup warnings (expected without `.env`, printed on purpose)

- No AI provider key set → AI routes answer from recorded data and say so.
- `SUPABASE_SERVICE_ROLE_KEY` unset → test scoring, password reset and OTP
  account lookup return an explicit `503` instead of pretending to succeed.

Both are the honest-degradation behaviour described in
`docs/INFRASTRUCTURE.md` §2 — not defects.

---

## Correction to earlier notes

`HANDOFF.md` warns that **`npm ci` fails** because `package-lock.json` was out of
sync with `package.json` (`recharts@3.10.1`, `@reduxjs/toolkit`). That is no
longer true at this commit: `npm ci --dry-run` resolves cleanly and installs 589
packages. `vercel.json` uses `npm ci` as its `installCommand`, so this would have
been a hard deploy failure — it is currently **not** a blocker.

---

## What this run does NOT cover

- **No live backend.** With no `.env`, the app ran in `local` mode; Supabase
  paths (RLS policies, real RLS-gated reads/writes, storage buckets) were not
  exercised against a real project.
- **No outbound network to third parties.** Google/Supabase/Firebase/Twilio/
  Brevo/AI calls were not made. Auth-channel setup is therefore out of scope
  here — see `docs/LOGIN_AUTH_CHECK_2026-09-17.md` for that (the two open
  production issues are the email-OTP mailer and the phone-OTP channel).
- **No browser rendering pass.** Portal boot is covered by
  `roleClickThrough.test.tsx` (4 roles) inside the suite, not by a real browser.
- Gates were run at the commit above; this record does not vouch for later work.
