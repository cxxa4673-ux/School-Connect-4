# Production / Deploy Checklist

Target live site: **https://school-connect-4-bvtv.vercel.app**

> Ye guide is domain ke liye hai. Local `.env` production me kaam nahi karta —
> hosted site ko Vercel ke **Environment Variables** milne hain (they appear in the
> dashboard, not in the repo).

---

## 1. Vercel Environment Variables

Vercel Dashboard → **Project** → **Settings → Environment Variables** → add /
update these. For each value, select **Production** (Preview + Development
optional).

### Supabase (data + auth + Google)

```env
VITE_SUPABASE_URL=YOUR_SUPABASE_PROJECT_URL
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY

SUPABASE_URL=YOUR_SUPABASE_PROJECT_URL
SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
SUPABASE_STORAGE_BUCKET=uploads
SUPABASE_SUBSCRIBE=false
# Optional. Supabase's free plan has 1 GB of file storage; setting this makes
# the API answer "storage full" in words instead of the bucket answering
# 400 with nothing to act on. Leave it out on a paid bucket (= no ceiling).
STORAGE_BUCKET_LIMIT_MB=950

# Where the files live. Omit this line for Supabase Storage (default).
# STORAGE_PROVIDER=b2
# B2_REGION=us-west-004
# B2_BUCKET=school-connect-books
# B2_KEY_ID=your-application-key-id
# B2_APP_KEY=your-application-key
# B2_ENDPOINT=https://s3.us-west-004.backblazeb2.com   # optional, derived from region
```

> B2 full walk-through (bucket private, encryption choice, CORS, app key,
> redeploy, verify): **docs/B2_SETUP.md**. Env badalne ke baad **Redeploy**
> zaroori hai.
>
> **Database migrations:** saari pending migrations ek paste me —
> `supabase/RUN_PENDING_MIGRATIONS.sql`, phir
> `supabase/CHECK_PENDING_MIGRATIONS.sql`. Detail: **docs/MIGRATIONS_TO_RUN.md**.

> **Ye do lines sabse zaroori hain.** `VITE_SUPABASE_URL` aur
> `VITE_SUPABASE_ANON_KEY` build ke waqt bundle me bake hote hain. Agar Vercel me
> ye set nahi hain, to live site bina backend ke chalti hai: accounts sirf usi
> browser me rehte hain aur Supabase wala Google login off rehta hai (browser
> console me `[config] No Supabase project in this build` warning aayega).
>
> Inhe add karne ke baad **Redeploy** zaroor karein — sirf variable save karne se
> purana bundle nahi badalta.
>
> **Demo school (v2.1.6+):** koi public demo login ya `?demo=1` auto-login
> nahi hai. Demo sirf un accounts ko dikhta hai jo server se granted hain —
> `DEMO_ACCESS_EMAILS` (comma-separated) ∪ platform admin ∪
> `demo_access_grants` table. Load karne par poora school **browser me** banta
> hai (in memory: `src/lib/demoLocalStore.ts`; sirf session ticket
> `sc_demo_session`), Supabase me ek bhi row nahi likhi jaati; "Remove demo"
> store + ticket delete karta hai. Sidebar me entry:
> **Demo school → Load demo school**.
>
> ```env
> # Optional. In accounts ke liye demo school card + Load button dikhta hai.
> DEMO_ACCESS_EMAILS=you@example.com,test@example.com
> ```
>
> Server-side grant table chahiye to migration `20261023120000_demo_school.sql`
> run karo (warna `/api/demo/status` `migrationMissing: true` bolega); bina
> migration ke env list phir bhi kaam karti hai. Purane server-seeded demo ki
> rows hataane ke liye: `supabase/DELETE_DEMO_DATA.sql`
> (`npm run check:demo-purge` us file ko test karta hai).

### Firebase (real SMS OTP)

> ⛔ **The switch that is currently blocking SMS on this deployment:** Firebase Console →
> **Authentication → Settings → SMS region policy** → *Allow for specific regions only* → add
> **India (IN)** → Save. Without it Firebase answers
> `OPERATION_NOT_ALLOWED : SMS unable to be sent until this region enabled by the app developer`
> even though the Phone provider is enabled — no phone receives a code. The project must also be on
> **Blaze** (Spark cannot send phone-auth SMS since 1 Sep 2024), and **App Check** should be enabled
> for Authentication, because Firebase keeps region blocks on projects with no abuse protection.
> `GET /api/auth/diagnostics` re-checks this in your region without sending an SMS.

```env
VITE_FIREBASE_API_KEY=AIzaSyBwi0xTrF5ej5vsovuYwvjPtIgIt-uCL-8
VITE_FIREBASE_AUTH_DOMAIN=school-connect-4-8e187.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=school-connect-4-8e187
VITE_FIREBASE_STORAGE_BUCKET=school-connect-4-8e187.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=393213791581
VITE_FIREBASE_APP_ID=1:393213791581:web:ffac45414095a320792cb4
FIREBASE_PROJECT_ID=school-connect-4-8e187
```

### Brevo / email

```env
EMAIL_PROVIDER=brevo
EMAIL_API_KEY=xkeysib-…            # Brevo → SMTP & API → API Keys (paste the real key in Vercel, never in a doc)
EMAIL_FROM_EMAIL=cxxa4673@gmail.com
EMAIL_FROM_NAME=School-Connect

SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=b7f2b7001@smtp-brevo.com
SMTP_PASS=xsmtpsib-…               # Brevo → SMTP & API → SMTP (only for Supabase's SMTP settings)
```

> 🔴 **These two values were committed to this file in full** (found during the
> auth audit on 2026-09-06) and have been redacted here. Anyone with read access
> to the repo — or to its git history — could send mail as this account.
> **Rotate both now**: Brevo → SMTP & API → *API Keys* → revoke + regenerate the
> `xkeysib-…` key, and *SMTP* → regenerate the `xsmtpsib-…` password, then put the
> new values in **Vercel → Environment Variables** only. Secrets belong in env
> vars, never in markdown: `.env` is gitignored, this file is not.

> ⚠️ `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` do **not** make this server send
> mail — `sendEmail()` has no SMTP transport (no nodemailer dependency). They are
> only worth pasting into **Supabase Dashboard → Authentication → SMTP Settings**,
> which is what actually delivers signup-confirmation and password-reset mail.
> `GET /api/auth/diagnostics` reports this trap instead of letting the env var
> look like a working sender.

This is the **verified Brevo sender** already present in Brevo
(Sender → `School Connect / cxxa4673@gmail.com`, status **Verified**). Use the
exact same address in production.

**Freemail warning:** Brevo shows “Freemail domain is not recommended” for
`gmail.com`. That warning does not block sending; the verified sender works now.
It is a deliverability hint. Later, for better delivery, authenticate an owned
domain (e.g. `myschool.in`) in Brevo and update `EMAIL_FROM_EMAIL`.

Rules:

- ❌ **Do NOT use** `school-connect-4-bvtv.vercel.app` as the From domain. You
  do not own/control that domain's DNS, so Brevo cannot authenticate it and it
  has no real mailbox to verify.
- ❌ **Do NOT use** `b7f2b7001@smtp-brevo.com` as From. That is your **SMTP
  login**, not a sender address.
- ✅ **Quick start**: use the verified Brevo sender `cxxa4673@gmail.com`.
- ✅ **Best option later**: authenticate an owned domain and use
  `EMAIL_FROM_EMAIL=no-reply@yourdomain.com`.

### Branded subdomain (optional)

Brevo may suggest a branded subdomain like `mail.school-connect-4-bvtv.vercel.app`
or `em.school-connect-4-bvtv.vercel.app`. **Skip this.** That is a Vercel domain;
you do not control its DNS, so Brevo records cannot verify there. A branded
subdomain only works on a domain you own, e.g. `mail.yourdomain.com`.

### Server origin / CORS (do not skip)

```env
ALLOWED_ORIGIN=https://school-connect-4-bvtv.vercel.app
CORS_ORIGIN=https://school-connect-4-bvtv.vercel.app
```

Without this, the API will reject requests coming from the live domain.

Optional, only if the browser has to reach another host (self-hosted Supabase on
your own domain, a second API domain, a school portal calling this API):

```env
# Extra origins the browser may call. Full origins, comma-separated.
# A https:// entry automatically also allows its wss:// twin (Supabase realtime).
ALLOWED_CONNECT_ORIGINS=https://db.yourschool.in
```

### Preview / embed dikh raha hai par khaali box (\"refused to connect\")

Do alag cheezein hain — pehle ye pata karo kaunsi hai:

1. **Vercel deployment protection.** Preview URL Vercel ka login maangta hai.
   Wo page Vercel ka hai, is app ka nahi, aur wo khud framing refuse karta hai
   (`X-Frame-Options: DENY`) — iframe me \"refused to connect\" dikhta hai.
   Fix: Vercel → Project → **Settings → Deployment Protection** →
   \"Vercel Authentication\" ko Preview ke liye off karo, ya link us browser me
   kholo jo pehle se Vercel me signed-in hai. App ise code se change nahi kar
   sakta.

2. **App ki apni framing policy.** Production server
   `X-Frame-Options: SAMEORIGIN` + `frame-ancestors 'self'` bhejta hai, yaani
   sirf same-origin page hi ise frame kar sakta hai. Vercel previews
   (`VERCEL_ENV=preview`) automatically allowed hote hain (`*.vercel.app` +
   `*.e2b.app`). Koi aur embed host ho to:

   ```env
   # Full origins only, comma-separated. `*` / paths / quotes ignore ho jaate hain.
   ALLOWED_FRAME_ANCESTORS=https://portal.yourschool.in, https://*.arena.ai
   ```

   Isse `X-Frame-Options` hat jaata hai (wo list express nahi kar sakta) aur boot
   par `[Security] framing: configured …` log hota hai. Default se kuch nahi
   badalta: bina config ke production same-origin-only hi rehta hai.

**Vercel par pehle ye check karo:** `https://<domain>/api/health` kholo. Usme
`build.commit` + `build.branch` likha hota hai — yahi batata hai kaunsa commit
live hai. `build.commit: null` = ye deployment Vercel ka nahi hai (local/Docker).
Isi response me `security.framing` bhi hota hai (`default` / `configured` /
`preview` / `development`).

> ⚠️ `vercel.json` ke `headers` me **kabhi** `X-Frame-Options` ya
> `frame-ancestors` mat daalo. Wahan ke headers har deployment (preview samet)
> par lagte hain aur static HTML kabhi Express se guzarta nahi, isliye wo
> hamesha ke liye previews block kar dega — wahi "refused to connect" jo yahan
> fix hua hai. Static HTML ke liye sirf `nosniff` / `Referrer-Policy` /
> `Permissions-Policy` set hain.

### AI (study tools / doubt chat)

```env
# Text chat uses this order; image uploads automatically use Groq → Gemini → free.ai → NVIDIA.
AI_PROVIDER_ORDER=groq,nvidia,gemini,freeai
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.7-flash
NVIDIA_API_KEY=
# Recommended: current safe text-chat model is discovered from NVIDIA's live catalogue.
NVIDIA_MODEL=auto
NVIDIA_AUTO_MODEL=true
# NVIDIA_VISION_MODEL=  # optional and explicit; auto text models never receive images
FREEAI_API_KEY=
```

Add whichever key you have here. A provider whose key is set but whose name is
missing from `AI_PROVIDER_ORDER` is not called; `/api/ai/status` reports it in
`configuredButExcluded`. Without a valid in-chain key, AI tools honestly report
that no provider is configured.

### REQUIRED on Vercel: shared Redis for stateful OTP (release blocker)

- [ ] Set a **server-only** `REDIS_URL` in Vercel → Settings → Environment
  Variables → **Production** (and Preview if testing OTP there). Use a managed
  Redis **TCP** connection string (prefer `rediss://` for TLS), not a REST API
  URL. Never put the credential in a `VITE_` variable, Git, or a screenshot.
- [ ] Redeploy after setting it. Confirm the function boots with
  `[cache] Redis store enabled` and does not log a connection/auth error. The
  diagnostics `server.redis: true` only confirms the variable is present, not
  that Redis is reachable.
- [ ] Exercise a server-backed login/reset OTP across separate Vercel function
  invocations: request a code and redeem it on a subsequent request. Do not
  mark this item complete based only on an environment-variable screenshot.

**Do not release Vercel without a working `REDIS_URL`.** Without a shared store,
login/reset OTPs minted on one serverless instance are invisible to another,
so a correct code can be rejected intermittently. A single long-running local
server can use its in-memory fallback; that does **not** validate a Vercel deploy.

### Required for stable login sessions on serverless

```env
APP_SESSION_SECRET=<one long random value: openssl rand -hex 48>
```

Without this, each Vercel instance signs login (app-session) tokens with its
own random key, so a token minted by one instance is rejected by the next —
logged-in users get **intermittent 401s** ("Ye kaam karne ke liye sign in
zaroori hai") on AI chat/uploads even with all three AI keys configured. The
server now warns at cold start while it is unset. Set it for **Production +
Preview + Development**, **Redeploy**, then sign in fresh once (old tokens were
signed by the old key).

### Dev-only credentials (never set these in production)

```env
DEV_TEST_EMAIL=
DEV_TEST_PASSWORD=
```

Leave these empty unless you are doing local testing.

---

## 2. Supabase dashboard (needed for real login/Google)

1. Open your Supabase project → **Authentication → URL Configuration**:
   - **Site URL**: `https://school-connect-4-bvtv.vercel.app`
   - **Redirect URLs**:
     - `https://school-connect-4-bvtv.vercel.app`
     - `https://school-connect-4-bvtv.vercel.app/**`

2. **Authentication → Providers → Email**:
   - `Enable Email`: ON
   - `Confirm email`: ON (if you want email verification)

3. **Authentication → Providers → Google**:
   - `Enable Google`: ON

   > **Fallback:** agar Supabase me Google off ya galat configure hai, to app
   > apne aap Firebase Google par shift ho jati hai (agar `VITE_FIREBASE_*` set
   > hain). Ye teen jagah hota hai: click se pehle provider probe, click par
   > error/URL missing, aur redirect wapas aane par `?error=…`. User ko sirf
   > "Finishing Google Sign-In" spinner dikhta hai. Cancel karne par kabhi retry
   > nahi hota.
   - Add your Google OAuth **Client ID** and **Client Secret** from Google Cloud
     Console.

4. Verify the Supabase project URL + anon key from
   **Project Settings → API** and paste them into Vercel step 1.

---

## 3. Google Cloud OAuth (for the Google button)

> ⚠️ **Dono routes ke redirect URIs add karo.** "Continue with Google" ya to
> Supabase se jata hai ya Firebase se — ye is baat par depend karta hai ki is
> build me Supabase configured hai ya nahi. Sirf ek URL add karke dobara
> `Error 400: redirect_uri_mismatch` aayega. Pura verified write-up:
> [`GOOGLE_LOGIN_FIX.md`](./GOOGLE_LOGIN_FIX.md).

1. [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials)
2. **Create credentials → OAuth client ID → Web application** (ya existing client kholo)
3. **Authorized JavaScript origins**:
   ```
   https://school-connect-4-bvtv.vercel.app
   https://school-connect-4-8e187.firebaseapp.com
   http://localhost:3000
   ```
4. **Authorized redirect URIs** (dono, ek-ek karke `+ ADD URI`):
   ```
   https://<YOUR_PROJECT_REF>.supabase.co/auth/v1/callback
   https://school-connect-4-8e187.firebaseapp.com/__/auth/handler
   ```
   (`<YOUR_PROJECT_REF>` = the subdomain in your `VITE_SUPABASE_URL`, e.g.
   `https://abcdefgh.supabase.co` → `abcdefgh`. Doosra URL Firebase popup/redirect
   flow ka handler hai — iske bina Firebase route hamesha block rahega.)
5. Paste the Client ID/Secret into Supabase Google provider.
6. **SAVE → 5 minute wait** (Google ko propagate hone me time lagta hai).
7. Copy the Client ID into Vercel as `GOOGLE_OAUTH_CLIENT_ID` — isse
   `/api/auth/google-check` Firebase route ko bhi live verify kar pata hai.
8. Verify: `https://school-connect-4-bvtv.vercel.app/api/auth/google-check`
   (ya login card par **"Google login check karo"**) → dono routes `verdict: "ok"`
   aur `addRedirectUris: []` dikhna chahiye.

---

## 4. Firebase dashboard

Firebase now doubles as Google login fallback when Supabase is not configured
(see PR: “Allow Google sign-in via Firebase when Supabase is not configured”).

1. Open [Firebase Console](https://console.firebase.google.com) → project
   `school-connect-4-8e187`
2. **Build → Authentication → Sign-in method** → enable **Google** and **Phone**
3. **Authentication → Settings → Authorized domains** → add:
   ```
   school-connect-4-bvtv.vercel.app
   ```
4. Make sure the web-app config in step 1 is the same values you placed in
   Vercel. If you change `VITE_FIREBASE_*`, redeploy after.
5. **Google provider → "Web SDK configuration"**: agar yahan apna Client
   ID/Secret paste kiya hai, to wahi client popup me use hota hai — aur usme
   `https://school-connect-4-8e187.firebaseapp.com/__/auth/handler` redirect URI
   hona ZAROORI hai (section 3, step 4). Ye missing hona hi `Error 400:
   redirect_uri_mismatch` ka sabse common reason hai.

---

## 5. Deploy / redeploy

- After saving Environment Variables and dashboard settings, go to
  **Deployments → Latest → Redeploy**.
- Make sure changes are pushed to the branch Vercel tracks (currently `main`,
  released as a tag — see `docs/VERSIONING.md`).
- Wait for the production build to finish, then open
  `https://school-connect-4-bvtv.vercel.app`.

---

## 6. Final test

**First, the machine check (30 seconds, no guessing):** open

```
https://school-connect-4-bvtv.vercel.app/api/auth/diagnostics
```

It asks the real providers whether each login channel can deliver — Brevo's own
API for email, Twilio/Firebase/Supabase for SMS, Google for the redirect URI.
**It sends no email and no SMS**, so it is safe to run any number of times
(rate-limited to 30 requests / 15 min, answers cached 60 s; add `?refresh=1` to
force a re-check). Reading `summary`:

| Verdict | Meaning |
| --- | --- |
| `✅ ok` | That channel can really deliver right now. |
| `❌ missing-config` | The env var / dashboard switch is absent — nothing can be sent. |
| `⛔ rejected` | Configured, but the provider refused it (bad key, unverified sender, phone provider off, trial limits). The `fix` array says exactly what to change. |
| `❔ unknown` | The server could not reach the provider to ask. Not a pass — re-check. |

Then the human checks:

1. Email sign-up → check Gmail for the Brevo verification / OTP email.
2. Mobile OTP → check SMS through Firebase (needs the **SMS region policy** step above).
3. Continue with Google → Google consent screen opens and returns to the site.
4. Sign in with email/password from an existing account.

If a channel is broken, the login page also opens its own diagnosis panel
(`GoogleLoginDoctor`) with the same verdicts and copy-pasteable fix steps.

---

## Security note

- `SUPABASE_SERVICE_ROLE_KEY`, `EMAIL_API_KEY`, `SMTP_PASS`, `GEMINI_API_KEY`
  are **server-only**. Keep them in Vercel Environment Variables — never in
  client code or the GitHub repo.
- The `VITE_*` values are public browser config. This is expected.
- Rotate/regenerate keys that have ever been shared in chat before going live, so
  only you (and your deploy environment) control them.

---

## Status — 2026-09-08 (branch `arena/01a0815d-school-connect-4`) — historical, see `docs/VERIFICATION_2026-09-17.md` and the v2.1.6 run

- `tsc --noEmit`: 0 errors · `npx vitest run`: 479/479 (39 files) ·
  `npm run build` (vite + esbuild `dist/server.cjs`): PASS.
- Dev smoke: `/api/health` 200, `/` 200, OTP round-trip OK.
- All 34 audit items + 5 fresh-audit findings fixed and pushed; docs synced.
- Still needs a live-keys pass (Supabase OTP/presence/server-submit) before
  go-live; Vercel needs `server-build/server.cjs` via `build:vercel`.
