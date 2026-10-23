# Infrastructure — School-Connect

> Everything an operator needs: what to configure, where it runs, what breaks
> when a value is missing, and how to verify a deploy.
> Companion docs: `docs/ARCHITECTURE.md`, `docs/DEPLOY_CHECKLIST.md`,
> `.env.example` (the authoritative annotated list).

---

## 1. Where it can run

| Target | Build | Run | Notes |
| --- | --- | --- | --- |
| **Vercel** (current live setup) | `npm run build:vercel` | `api/index.mjs` serverless function | Client → `dist/`, server → `server-build/server.cjs`. Rewrites: `/api/(.*)` → the function, everything else → `index.html`. |
| **Docker** | `npm run build` | `node dist/server.cjs` | Multi-stage `node:22-alpine`, runs as unprivileged `node` user, listens on 3000. |
| **Plain host / VM** | `npm run build` | `npm start` | Set `NODE_ENV=production`. Never expose `npm run dev` to the internet. |

`SIGTERM` is handled (`src/server/gracefulShutdown.ts`), so rolling restarts do
not cut an in-flight request. Production Express compresses eligible responses
and caches Vite-fingerprinted `dist/assets/*` for one year; HTML and `sw.js`
revalidate, and `/api/*` remains `no-store`. Vercel serves static assets through
its own CDN/header configuration instead of this Express static handler.

### Serverless realities (Vercel)

Two env vars exist specifically because serverless runs many isolated instances:

- **`APP_SESSION_SECRET`** — signs the `scs1.…` app-session token. Without it,
  each instance signs with its own random key, so tokens minted by one instance
  are rejected by the next → **intermittent 401s on AI chat / uploads /
  parent-link** for logged-in users. Generate with `openssl rand -hex 48`.
- **`REDIS_URL`** (managed Redis TCP/TLS) — **required to release on Vercel**.
  OTP stores, rate limiters and the job queue are per-instance without it; a
  code issued by one function can be invisible to the one that verifies it.
  In-memory fallback remains valid only for single-process local development.
  Follow the release gate in `docs/DEPLOY_CHECKLIST.md` and verify connectivity
  and an OTP round trip, not just the presence of an environment variable.

---

## 2. Environment variables

`.env.example` is the source of truth (annotated, grouped). Summary of what is
**required vs optional**:

| Group | Keys | Required? | Missing → |
| --- | --- | --- | --- |
| Runtime | `NODE_ENV`, `PORT`, `CORS_ORIGIN`, `ALLOWED_ORIGIN`, `LOG_LEVEL` | Recommended | Opens CORS; unbounded logging |
| App URL | `VITE_APP_URL` | Recommended | Wrong links in share/PDF footers |
| Supabase (client) | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | **For real accounts** | Falls back to `local` mode (browser-only data) |
| Supabase (server) | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | **For scoring/OTP/reset** | Explicit `503` on test submit, password reset, OTP lookup |
| App session | `APP_SESSION_SECRET` | **Yes on multi-instance hosts** | Intermittent 401s |
| Shared state | `REDIS_URL` | **Required on Vercel** | Intermittent rejection of correct login/reset OTPs |
| Firebase | `VITE_FIREBASE_*`, `FIREBASE_PROJECT_ID`, `FIREBASE_PRIVATE_KEY`, `GOOGLE_OAUTH_CLIENT_ID` | For Google-fallback + phone auth | Google/phone routes report "not configured" |
| Email | `EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM_EMAIL`, `SMTP_*` | For email OTP | Falls back to Supabase mailer (see §3) |
| SMS | `TWILIO_*` or `TWOFACTOR_*`, `PHONE_OTP_PROVIDER` | For India mobile OTP | Mobile OTP channel unavailable |
| AI | `AI_PROVIDER_ORDER`, `GROQ_API_KEY`, `NVIDIA_API_KEY`, `GEMINI_API_KEY`, `FREEAI_API_KEY` | Optional | AI answers from recorded data + says so, never invents |
| Uploads | `UPLOAD_MAX_SIZE_MB`, `SUPABASE_STORAGE_BUCKET`, `STORAGE_PROVIDER`, `B2_*` | Optional | Supabase Storage by default; with `STORAGE_PROVIDER=b2` and any `B2_*` missing, `resolveStorageProvider()` returns null and uploads are refused |
| Demo school | `DEMO_ACCESS_EMAILS` | Optional | No env-granted demo; only platform admins and `demo_access_grants` rows can load it (and the dataset is built in the browser — no demo rows are written to the DB) |
| Observability | `SENTRY_DSN`, `VITE_SENTRY_DSN` | Optional | No error tracking |
| Dev-only | `DEV_TEST_EMAIL`, `DEV_TEST_PASSWORD`, dev-panel flags | **Never in prod** | Leave unset → feature self-disables |

`GET /api/public-config` reports the runtime subset (Supabase URL/key, Firebase
values, which auth channels are live) without exposing any secret.

---

## 3. Auth channels: setup that users actually notice

| Symptom | Root cause | Fix |
| --- | --- | --- |
| Email code never arrives | Login used **Supabase's built-in mailer**: ~2 mails/hour/project, delivered reliably only to team addresses | Set `EMAIL_PROVIDER` + `EMAIL_API_KEY` (+ verified sender) so the server sends it; see `docs/BREVO_FREE_DOMAIN_SETUP.md` |
| A link arrives instead of a 6-digit code | Supabase email template contains only `{{ .ConfirmationURL }}` | Template must include `{{ .Token }}` — the app asks for a code |
| Mobile OTP lands as a **voice call** | Firebase Phone Auth picks SMS *or* voice; India operators filter SMS | Pin `PHONE_OTP_PROVIDER=sms` so the server's own sender (Twilio / 2Factor) texts it — see `docs/PHONE_OTP_SMS_VS_CALL.md` |
| Google spinner forever / `redirect_uri_mismatch` | Bundle built without Supabase vars, or the redirect origin is not allow-listed | Verify with `GET /api/auth/google-check`; add origin in Google/Supabase/Firebase consoles — see `docs/GOOGLE_LOGIN_FIX.md` |
| Test submit returns 503 | `SUPABASE_SERVICE_ROLE_KEY` unset (scoring is server-side by design) | Set it on the server only — never in a `VITE_` var |

---

## 4. Database

- SQL lives in `supabase/migrations/`, numbered and append-only. Apply in order;
  later migrations assume earlier ones.
- Migrations `003`–`029` are hardening: RLS tightening, column-level grants
  (`004`), anon-hole closure (`005`), soft delete (`009`), indexes (`011`),
  audit log (`008`), staff scoping (`021`), chat delivery guard (`023`).
- Audits to run when the schema and the client drift:
  `npm run check:schema` (schema-drift) and `npm run check:chat`.

---

## 5. Deploy checklist

1. **Env first, then build.** `VITE_*` values are baked at build time —
   setting them after a deploy changes nothing until a rebuild/redeploy.
2. Set `NODE_ENV=production`, `APP_SESSION_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`
   (server-side only), `ALLOWED_ORIGIN`/`CORS_ORIGIN` to the real domain.
3. **Vercel release gate:** set server-only `REDIS_URL` in Production, redeploy,
   confirm Redis connects, and complete a login/reset OTP round trip across
   function invocations. **Do not ship without it.** See `docs/DEPLOY_CHECKLIST.md`.
4. Use **separate** Supabase projects, AI keys and Sentry DSNs for dev and prod.
   If a dev key leaks, production users are unaffected.
5. Deploy the **production build** — never `npm run dev` behind a public host.
   (`/download*` routes are dev-only and return 404 unless explicitly enabled.)

---

## 6. Post-deploy verification (copy-paste)

```bash
BASE=https://<your-domain>

curl -s $BASE/api/health                 # {"status":"healthy",...} + AI chain state
curl -s $BASE/api/public-config          # what the browser will actually use
curl -s $BASE/api/auth/google-check      # Google route verdict (supabase|firebase)
curl -s $BASE/api/auth/diagnostics       # channel-by-channel auth setup

# secrets and source must never be reachable:
for p in /.env /server.ts /.git/config /src/App.tsx; do
  printf "%-14s %s\n" "$p" "$(curl -s -o /dev/null -w '%{http_code}' $BASE$p)"
done   # expect 404 for all four
```

Then sign in once per role (student / teacher / parent / institution) — the
suite `src/lib/__tests__/roleClickThrough.test.tsx` covers exactly this contract
locally for all four.

---

## 7. Live status (last audited 2026-09-17)

`docs/LOGIN_AUTH_CHECK_2026-09-17.md` records the production check of
`school-connect-4-bvtv.vercel.app`: Google's route config verified OK on both
providers, while **email OTP (built-in Supabase mailer) and mobile OTP
(`PHONE_OTP_PROVIDER` unset, Supabase reports `phone:false`)** were the open
blockers — both are configuration, not code. Code-level health on that date is
recorded in `docs/VERIFICATION_2026-09-17.md`.
