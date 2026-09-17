# Login-channel audit — "OTP actually aa raha hai ya nahi?"

Date: 2026-09-06 · Branch: `arena/01a07806-school-connect-4` · Scope: full codebase audit of the three
login channels (Google, Email OTP, SMS OTP), plus everything found on the way.

Rule followed for this audit: **a channel is only called "working" when there is evidence** — a
provider response, a live probe, or a test. "The env var exists" is not evidence, and neither is
"the code says `ok: true`". Two of the three channels were claiming success without being able to
deliver; both are fixed below.

---

## 0. LIVE PRODUCTION VERDICT — measured, not guessed

PR #15 merged to `main` (commit `9536c1a`), Vercel deployed it, and the new endpoint was then called
against production at **2026-09-06 20:33 UTC**:

```
GET https://school-connect-4-bvtv.vercel.app/api/auth/diagnostics
```

```
summary: ✅ Google login: supabase
         ⛔ Email OTP (login / reset code): brevo
         ❌ Mobile OTP (SMS code): firebase
```

| Channel | Verdict | What the provider actually said |
| --- | --- | --- |
| **Google login** | ✅ **works** | Both routes accepted by Google: Supabase callback `https://igntipwjfzrcyvzikjql.supabase.co/auth/v1/callback` **and** Firebase handler `https://school-connect-4-8e187.firebaseapp.com/__/auth/handler`, OAuth client `393213791581-lcdrndrprrrtfecv75iq6kvet4q0r6gp.apps.googleusercontent.com`. The button prefers the Supabase route. Authorized domains already include `school-connect-4-bvtv.vercel.app`. |
| **Email OTP** | ⛔ **does NOT deliver** | `Brevo ne API key reject ki (HTTP 401)` — the `EMAIL_API_KEY` stored in Vercel is invalid/revoked. Every login-OTP and password-reset mail from this server is being refused by Brevo. |
| **SMS OTP** | ❌ **does NOT deliver** | `OPERATION_NOT_ALLOWED : SMS unable to be sent until this region enabled by the app developer` — the Phone provider is switched **on**, but Firebase's **SMS region policy** is blocking the region, so no code reaches any phone. |

Server-side facts reported by the same call: `isProd: true`, Supabase URL + anon key + **service role
key present** (so OTP login can match real accounts), `emailProvider: brevo`,
`emailFrom: cxxa4673@gmail.com`, `smtpConfigured: true` (harmless but useless here — see §2),
`twilioConfigured: false` (so SMS is the Firebase path, not the server path).

**Two fixes were needed to make that report trustworthy, and are in this PR:**

1. The live report said `appOrigin: "http://localhost:3000"` and advised adding `localhost:3000` to
   Firebase's authorized domains — because it took `ALLOWED_ORIGIN[0]`, which on this deployment is a
   loopback entry. It now uses the caller's Origin, then the public host the request arrived on
   (`trust proxy` is on), then a non-loopback configured origin, and never reports a loopback origin
   in production.
2. The SMS probe used a **US** test number (`+10000000000`). Firebase's region policy is per-region,
   so that answer says nothing about Indian users — and it labelled a region-policy block as "Phone
   provider OFF", sending the owner to a toggle that is already on. The probe now uses the app's own
   region (`SMS_DEFAULT_COUNTRY_CODE`, default `+91`) with an impossible national part, and the
   region-policy message is recognised as its own verdict with its own fix steps.

### What the owner must do (only these two things are blocking logins)

**Email — replace the Brevo key (5 minutes):**
1. Brevo → **SMTP & API → API Keys** → revoke the current key, create a new one with the *Send email*
   permission (`xkeysib-…`).
2. Vercel → **Settings → Environment Variables** → set `EMAIL_API_KEY` to the new key
   (`EMAIL_PROVIDER=brevo`, `EMAIL_FROM_EMAIL=cxxa4673@gmail.com` are already correct).
3. Vercel → **Deployments → Latest → Redeploy**.
4. Re-open `/api/auth/diagnostics` → the email row must read `✅ ok`.

**SMS — open the region in Firebase (5 minutes):**
1. Firebase Console → **Build → Authentication → Sign-in method** → confirm **Phone** is enabled (it is).
2. **Authentication → Settings → SMS region policy** → choose *Allow for specific regions only* →
   add **India (IN)** (plus any other country your students use) → **Save**.
3. Confirm the project is on **Blaze** (pay-as-you-go) — since 1 Sep 2024 Spark projects cannot send
   phone-auth SMS at all.
4. Enable **Firebase App Check** for Authentication (abuse protection); Firebase keeps region blocks in
   place on projects with no fraud protection configured.
5. Wait 2–5 minutes, re-open `/api/auth/diagnostics` → the SMS row must read `✅ ok`.

Until both are done the honest answer to *"OTP aa raha hai?"* is: **Google haan, Gmail nahi, SMS nahi.**

---

## 1. Google login — ✅ VERIFIED WORKING

**Evidence:** Google's own authorize endpoint was probed with this deployment's real OAuth client
(`393213791581-…apps.googleusercontent.com`) and the Firebase handler redirect URI
`https://school-connect-4-8e187.firebaseapp.com/__/auth/handler`. Google now answers with its
sign-in page (`/v3/signin/identifier`) instead of `Error 400: redirect_uri_mismatch`. The full popup
chain was then driven in the live app and reached the Google account chooser.

**What fixed it:** adding that handler URI to the OAuth client's *Authorized redirect URIs* in Google
Cloud Console (done by the owner). No redeploy was needed for the fix itself.

**What is now permanent:** `GET /api/auth/google-check` asks Google the same question server-side, and
`GET /api/auth/diagnostics` folds the answer into the channel panel — so if a URI is ever removed or a
new domain is added, the login page says so *before* a student hits a dead end.

---

## 2. Email OTP — ⛔ NOT DELIVERING (measured: Brevo answers HTTP 401)

> **Measured status (§0):** the code path is correct, but the `EMAIL_API_KEY` in Vercel is
> invalid/revoked, so Brevo refuses every send. Fix = new Brevo key → Vercel → Redeploy.

**What the code does (audited line by line):**

| Mail | Sent by | Needs |
| --- | --- | --- |
| Login OTP (`/api/auth/send-login-otp`) | this server, `sendEmail()` | `EMAIL_API_KEY` + a provider-verified `EMAIL_FROM_EMAIL` |
| Password-reset code (`/api/auth/forgot-password`) | this server, `sendEmail()` | same |
| Sign-up confirmation | **Supabase's own SMTP** (not this server) | Supabase Dashboard → Authentication → SMTP Settings |

`sendEmail()` implements exactly three transports: **brevo**, **resend**, **sendgrid**. It reads
`EMAIL_API_KEY`; with no key it returns `no-provider` and the endpoint answers an honest 503 —
it does **not** pretend.

**Bugs found here (both fixed):**

1. **`SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` were a trap.** `.env.example` and
   `docs/DEPLOY_CHECKLIST.md` documented them as the email setup, but nothing in the repo opens an SMTP
   connection (nodemailer isn't even a dependency). Setting them delivered *nothing* while looking
   configured. → `.env.example` now says so in plain words, and `/api/auth/diagnostics` returns
   `⛔ rejected` with the exact fix when it sees `SMTP_HOST` set without an API key.
2. **Stale docblock** on `sendEmail()` claimed `postmark` and `smtp` were supported. They are not —
   both silently fall through to the Resend API. Corrected.

**How this was established:** the audit sandbox has no outbound internet, so nothing here was guessed
— the merged endpoint ran on Vercel (which does have egress) and reported:

```
https://school-connect-4-bvtv.vercel.app/api/auth/diagnostics
```

- `⛔ rejected … HTTP 401` → **this is the current state**: the key is wrong/revoked. Make a new one.
- `⛔ rejected … verified senders me nahi hai` → the key works but `EMAIL_FROM_EMAIL` isn't verified in
  Brevo. The #1 cause of "key sahi hai, mail nahi aaya"; the response names the senders Brevo does have.
- `✅ Email OTP … brevo` → key valid **and** the From address is a verified Brevo sender. Mail will arrive.
- `❌ missing-config` → `EMAIL_API_KEY` isn't set on Vercel at all.

**Exact steps to make email OTP work (Brevo free tier):**

1. Brevo → **SMTP & API → API Keys** → create a key with the *Send email* permission (`xkeysib-…`).
2. Brevo → **Senders, Domains & Dedicated IPs** → make sure `EMAIL_FROM_EMAIL` is a **verified sender**
   (`cxxa4673@gmail.com` is already verified per `docs/DEPLOY_CHECKLIST.md`).
3. Vercel → **Environment Variables**: `EMAIL_PROVIDER=brevo`, `EMAIL_API_KEY=xkeysib-…`,
   `EMAIL_FROM_EMAIL=cxxa4673@gmail.com`, `EMAIL_FROM_NAME=School-Connect`.
4. Supabase Dashboard → **Authentication → SMTP Settings**: same Brevo SMTP credentials (this is what
   delivers sign-up confirmation mail — a valid `EMAIL_API_KEY` does **not** cover it).
5. Vercel → **Deployments → Latest → Redeploy** (env changes do not apply to a running function).
6. Re-open `/api/auth/diagnostics` and confirm `✅`.

> 🔴 **SECURITY — act on this.** The real Brevo `EMAIL_API_KEY` (`xkeysib-e06ed1a4…`) and `SMTP_PASS`
> (`xsmtpsib-e06ed1a4…`) were **committed in `docs/DEPLOY_CHECKLIST.md`** and are therefore in this
> repo's git history. They have been redacted from the file, but redaction does not un-leak them:
> **revoke and regenerate both in Brevo now**, then put the new values only in Vercel / Supabase.
> Anyone with repo access could otherwise send mail as this account (phishing with your sender).

---

## 3. SMS OTP — ⛔ NOT DELIVERING (measured: Firebase SMS region policy blocks it)

> **Measured status (§0):** the Phone provider is ON, but Firebase's **SMS region policy** has not
> allowed the region, so no device receives a code. Fix = Authentication → Settings → SMS region
> policy → allow India (+ Blaze plan, + App Check). The separate server-side Twilio path was also
> structurally broken and is fixed below.

There are **three** independent SMS paths in this app, and the audit checked each:

| Path | Who texts the phone | Status found |
| --- | --- | --- |
| Firebase Phone auth (browser) | Firebase, directly to the device | Code is correct (`src/services/phoneAuthService.ts`, invisible reCAPTCHA → ID token → `/api/auth/phone-session`). Needs Phone provider **enabled** + **Blaze** plan in Firebase Console. |
| Supabase Phone auth (browser) | Supabase's SMS sender | Correct; needs Providers → Phone **on** plus a Twilio/MessageBird sender configured in the dashboard. |
| Server OTP (`/api/auth/send-login-otp`, `channel=phone`) | **this server** | **BROKEN — see below. Fixed.** |

**The bug (confirmed by reading every line of `server.ts`):** `smsProviderConfigured()` returned true
when `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM` were non-empty — and that was the
*entire* SMS implementation. There was no Twilio request anywhere in the repository. So with those
three vars set, the endpoint answered:

> `ok: true` … "A 6-digit code was sent to 98765… via the configured SMS sender."

while sending nothing. The UI moved to the code-entry screen and the user waited for a code that no
one had sent. (Without the vars the endpoint was already honest — that half had been fixed earlier.)

**The fix:**

- **`src/server/smsSender.ts` (new)** — a real Twilio sender: `POST /2010-04-01/Accounts/{sid}/Messages.json`
  with Basic auth, the number normalised to E.164, and Twilio's own error message (`[21211] The 'To'
  number is not a valid mobile number`) surfaced instead of silence. Plus `verifyTwilioCredentials()`,
  a **read-only** live check (account status, account type, and whether `TWILIO_FROM` is an SMS-capable
  number owned by that account) that proves SMS *can* be sent without sending one.
- **`server.ts`** — the phone branch now awaits that send and only says "sent" when `smsResult.ok`.
  A failed send is a 503 with the reason in production, never `ok: true`.
- **`/api/auth/diagnostics`** — the SMS row now reports the live Twilio verdict, including the trial-account
  trap ("SMS sirf verified numbers par jayega").

**Second SMS bug found and fixed — the "invalid code" mystery:** the pending-code store was keyed on
whatever digits the request happened to carry. `/api/auth/send-login-otp` cleaned the number with
`replace(/[^0-9+]/g,'')`, so a code requested as `9876543210` was stored under that key — while the
login form pre-fills a country code, so verification arrived as `+919876543210` and missed. The user
was told "invalid or expired code" for a code that had been delivered correctly. Both endpoints now go
through one shared normaliser (`src/lib/phoneE164.ts`, the same rule the browser uses).

**Verified locally, end to end** (`tsx server.ts`, real HTTP calls):

```
POST /api/auth/send-login-otp {"identifier":"9876500002","channel":"phone"}   → code issued
POST /api/auth/verify-login-otp {"identifier":"+91 98765 00002","otp":"354450"} → ok:true, login successful
POST /api/auth/send-login-otp (TWILIO_* set, send fails)
   → {"ok":false,"error":"The SMS provider was configured but the send failed (Could not reach
      Twilio.), so no code was delivered to +919876511111."}     ← previously: ok:true "code was sent"
```

**Exact steps to make SMS OTP work:**

- *Recommended (free-ish, no server secrets):* Firebase Console → **Build → Authentication → Sign-in
  method → Phone → Enable**, on a **Blaze** (pay-as-you-go) project — Spark cannot do phone auth at all.
  **Then the step everyone misses:** **Authentication → Settings → SMS region policy** → *Allow for
  specific regions only* → add **India (IN)**. Production currently fails exactly here (see §0): the
  provider is on, the region is not allowed, so no phone ever receives a code. Also keep
  **Authorized domains** containing your Vercel domain, and the six `VITE_FIREBASE_*` values in Vercel.
  `/api/auth/diagnostics` probes Firebase in *your* region with an impossible number and an invalid
  reCAPTCHA token, so it reports `❌ Phone provider OFF` or `⛔ SMS region policy block` **without
  texting anyone**.
- *Or server-side Twilio:* a Twilio account with an **SMS-capable** number, then `TWILIO_ACCOUNT_SID`,
  `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`, `SMS_DEFAULT_COUNTRY_CODE=+91` in Vercel. Trial accounts only text
  numbers verified under **Phone Numbers → Verified Caller IDs** — the diagnostics row says so explicitly.
- *Or Supabase:* Dashboard → **Authentication → Providers → Phone → Enable** + an SMS sender.

---

## 4. Everything else the audit turned up

| # | Finding | Severity | Status |
| --- | --- | --- | --- |
| 1 | `TWILIO_*` set → server claimed "code sent" with no Twilio code in the repo | **High** (silent auth failure) | Fixed — real sender + honest errors |
| 2 | OTP store key mismatch (`9876543210` vs `+919876543210`) → "invalid code" for delivered codes | **High** | Fixed — one shared E.164 normaliser |
| 3 | Real Brevo API key + SMTP password committed in `docs/DEPLOY_CHECKLIST.md` | **High** (credential leak) | Redacted; **owner must rotate both** |
| 4 | `SMTP_*` documented as an email transport that does not exist | Medium (config trap) | Fixed docs + diagnostics now flag it |
| 5 | `sendEmail()` docblock claimed `postmark` / `smtp` support | Low (misleading) | Fixed |
| 6 | Diagnostics reported `appOrigin: http://localhost:3000` in production (took `ALLOWED_ORIGIN[0]`) and told the owner to whitelist localhost in Firebase | Medium (wrong advice) | Fixed — Origin → request host → non-loopback configured origin |
| 7 | SMS probe used a US number and called a region-policy block "Phone provider OFF" | Medium (misdiagnosis) | Fixed — probes the app's own region, separate verdict + fix steps for SMS region policy |
| 8 | `docs/reports/BUG_REPORT.md` items (devOtp leak in prod, `verify-login-otp` minting new accounts, double OTP mail) | — | Re-verified as **already fixed** in current code; the file is stale reference material |

---

## 5. How to check any of this yourself, from anywhere

```
GET https://<your-deployment>/api/auth/diagnostics
```

- Returns one row per channel (`google`, `email`, `sms`) with `verdict` / `works` / `detail` / `fix`,
  a `summary` array, what the **server** has configured, and what the **browser bundle** reported
  (`local` vs `supabase` mode — in local mode accounts live only in that browser).
- **Sends no email and no SMS.** Brevo/Resend/SendGrid are queried through their read-only account
  endpoints; Firebase is probed with an invalid token; Twilio is checked with GETs; Google is asked
  which redirect URIs it accepts.
- **Leaks no secrets** — provider names, booleans and HTTP statuses only (asserted by test).
- Rate-limited (30 / 15 min per IP), cached 60 s per client shape, `?refresh=1` to force.
- The login page renders the same data as a panel that opens itself only when something is broken.

Tests covering all of it: `src/lib/__tests__/authDiagnostics.test.ts` (24),
`src/lib/__tests__/smsSender.test.ts` (14), `src/lib/__tests__/googleLoginDoctor.test.tsx` (9),
`src/lib/__tests__/bugSweep.test.ts` (guards the honesty of the OTP endpoints). Full suite: **431 passing**.

---

## Re-verified 2026-09-08 (branch `arena/01a0815d-school-connect-4`)

OTP channel re-tested live on the dev server today: `send-login-otp`
(`{identifier, channel}`) → honest no-provider message + `devOtp`, then
`verify-login-otp` (`{identifier, otp, channel}`) → `ok:true`, real account
minted (`SC-STU-*`). Client/server field contracts match (`identifier`/`otp`,
not `email`/`code`). Baseline conclusion from 2026-09-06 stands: channels are
honest about failures; nothing silently fakes delivery.
