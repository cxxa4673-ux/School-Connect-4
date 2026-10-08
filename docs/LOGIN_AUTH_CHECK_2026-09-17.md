# Login / Auth live check — 17 Sept 2026

Site: `https://school-connect-4-bvtv.vercel.app`
Scope: "Google se login nahi ho raha", "Gmail par OTP nahi aata", "number par OTP nahi aata".

> This is a point-in-time live check from **17 Sept 2026**. Its `prefer:"firebase"`
> result records the deployed code at that time, not the current source policy.
> The current code prefers the verified Supabase redirect and uses Firebase as
> backup; see the 2026-10-08 note at the end. The phone OTP notes below are
> separate and are unchanged by the Google sign-in update.

Sabse pehle **asli sawaal**: is site ke teen channels ka *owner-side* setup kya hai.
Server-side diagnosis live chalayi gayi (sirf public endpoints, koi key nahi churai
gayi) — neeche har line ka source hai.

---

## 1. Kya check kiya (live evidence)

| # | Check | Jagah | Result |
|---|---|---|---|
| 1 | App runtime config | `GET /api/public-config` | `ok:true`, Supabase URL + publishable key diye, Firebase ke sab 6 values diye, `auth.supabaseOnServer:true`, `smsAvailable:true`, `phoneOtpProvider` **missing** (env not set) |
| 2 | Google route diagnosis | `GET /api/auth/google-check` | `prefer:"firebase"`, **supabase route `configured:true, verdict:"ok"`**, **firebase route `configured:true, verdict:"ok"`**, `addRedirectUris:[]`, `addOrigins:[]` |
| 3 | Firebase authorized domains | `identitytoolkit getProjectConfig` | `school-connect-4-8e187.firebaseapp.com`, `…web.app`, **`school-connect-4-bvtv.vercel.app`** — teen domain allow hain |
| 4 | Supabase providers | `GET <project>/auth/v1/settings` | `google:true`, `email:true`, **`phone:false`**, `mailer_autoconfirm:false`, `sms_provider:"twilio"` |
| 5 | Supabase Google redirect | `GET <project>/auth/v1/authorize?provider=google` | Google ke sign-in page par pahunch gaya (client `393213791581-…apps.googleusercontent.com`, callback `https://igntipwjfzrcyvzikjql.supabase.co/auth/v1/callback`) — **koi `redirect_uri_mismatch` nahi** |

**Matlab:** Google ka pura route-config (Supabase + Firebase + domains) server se
verify hone par **OK** hai. Agar button phir bhi fail hota hai to woh
browser-side hai — popup block, third-party cookies, ya screen par dikhne wali
error — uske liye exact error text chahiye (neeche "Google" section).

---

## 2. Gmail par OTP hi nahi aata — root cause

Live site **Supabase mode** me chalti hai (public-config wahi key deta hai, aur
`channels` se pata chalta hai). Is mode me login ka email OTP seedha
`supabase.auth.signInWithOtp` se jaata tha — yani **Supabase ke apne mailer** se.

Supabase ka **default (built-in) mailer production ke liye nahi hai**:

- **~2 emails / hour per project** ka hard limit (signup + reset + magic link sab
  isi ek koti me).
- Bahut-si setup guides yahi document karti hain ki default service **sirf team
  members ke addresses** par deliver karti hai — random Gmail/user address par
  mail nahi jaata.
- Delivery ka koi guarantee nahi; spam me girna aam hai.
  ([sendlayer](https://sendlayer.com/blog/supabase-custom-smtp-and-email-configuration-guide/),
  [dreamlit](https://dreamlit.ai/blog/how-to-send-emails-supabase),
  [opsily](https://opsily.com/blog/how-to-set-up-custom-smtp-for-supabase))

Aur doosri badi cheez: code tabhi dikhta hai jab email template me
`{{ .Token }}` ho. Default "Confirm signup" / "Magic Link" template sirf
`{{ .ConfirmationURL }}` (link) bhejta hai — app 6-digit code maangti hai, email
me code hota hi nahi. ([Supabase docs](https://supabase.com/docs/guides/auth/auth-email-templates))

**Isliye "Gmail daalo → OTP nahi aata" by design tha.** Do cheezein chahiye:

1. **Supabase → Authentication → Emails → SMTP Settings**: Custom SMTP ON karo
   (Brevo/Resend SMTP creds + verified sender). Isse 2/hour + team-only limit hat
   jaati hai aur signup-confirmation, magic link, reset — sab real users tak
   pahunchte hain.
2. **Supabase → Authentication → Email Templates**: "Confirm signup", "Magic
   Link" aur "Reset Password" teeno me ek line daalo:
   `Your School-Connect code: {{ .Token }}`

### Code-side jo fix is branch me aaya hai

Ab login OTP **pehle deployment ke apne mailer** se jaata hai jab
`/api/public-config` batata hai ki woh configured hai (`channels.email: true`) —
server ka mailer already Brevo/Resend/SendGrid use karta hai aur uske peeche
Supabase fallback bhi hai. Mailer fail ho to doosra route automatically try hota
hai, aur **verification usi mailer par hoti hai jisne code bheja** (galat jagah
verify karne se sahi code bhi "invalid" dikhta tha).

Isliye Vercel par ye teen env vars bhi zaroor honi chahiye (warna server ke paas
bhi koi mailer nahi bachega):

```
EMAIL_PROVIDER=brevo          # ya resend / sendgrid
EMAIL_API_KEY=xkeysib-…
EMAIL_FROM_EMAIL=<verified sender address>
```

---

## 3. Number par OTP nahi aata — root cause

Live settings:

- **Supabase Phone provider = OFF** (`phone:false` — Twilio sender set hai par
  provider disabled hai), aur
- `PHONE_OTP_PROVIDER` **set nahi hai** → app ka default order **Firebase-first**
  chalta hai.

Firebase Phone Auth khud SMS nahi bhejta — woh Google ko kehta hai, aur **channel
Google chunta hai**: SMS, reCAPTCHA challenge, ya ek **automated call jo code
padh kar sunati hai**. India me operator/DLT filtering ke kaaran SMS route
common taur par band ho jaata hai — isliye "OTP hi nahi aata" ya "call aa jaata
hai". Ye is codebase ka known limitation hai (dekho
`docs/PHONE_OTP_SMS_VS_CALL.md` aur `src/services/phoneAuthService.ts`).

Deployment par server ka apna SMS sender **configured hai** (`smsAvailable:true`),
aur wahi ek channel hai jo *pakka SMS* bhejta hai. Isliye **Vercel → Environment
Variables** me:

```
PHONE_OTP_PROVIDER=sms
SMS_PROVIDER=twofactor        # India ke liye 2Factor (UPI recharge, DLT-friendly)
TWOFACTOR_API_KEY=…
# ya Twilio: SMS_PROVIDER=twilio + TWILIO_ACCOUNT_SID/AUTH_TOKEN/FROM
```

…aur **Redeploy**. Iske baad `/api/public-config` me
`"phoneOtpProvider":"server"` dikhega — matlab number par code server ke sender se
jaayega, call fallback ka chance hi nahi bachega.

UI me ek emergency button pehle se hai ("SMS nahi aaya? Server SMS se code
bhejo") — woh ek baar ke liye usi server sender se code bhejta hai.

---

## 4. Google button — kya karna hai

Server-side sab OK hai (table #2–#5). Browser me fail hone ke 4 asli kaaran
bache hain:

1. **Popup block** — browser ne popup roka. App khud redirect-flow par switch karti
   hai, lekin agar popup blocker + third-party cookies dono sakht hon (Safari /
   incognito) to redirect bhi fail ho sakta hai.
2. **Third-party cookies blocked** — Firebase popup handler cross-origin hai;
   Safari/Chrome-incognito me `auth/popup-closed-by-user` jaisa error aata hai
   (jabki user ne cancel nahi kiya).
3. **Supabase URL Configuration** — agar Supabase → Authentication → URL
   Configuration me Site URL live site nahi hai, to Google ke baad user
   `localhost` jaise purane URL par wapas bhej diya jaata hai ("kuch hota hi
   nahi"). Isko ek baar check karo: Site URL =
   `https://school-connect-4-bvtv.vercel.app`, Redirect URLs me
   `https://school-connect-4-bvtv.vercel.app/**`.
4. **Exact error text chahiye** — jo bhi laal message aata hai (ya browser
   console ka `auth/…` code) usse 1 minute me pata chal jaata hai ki kaun sa case
   hai.

Quick self-check (koi login ki zaroorat nahi):

```
https://school-connect-4-bvtv.vercel.app/api/auth/google-check?refresh=1
→ {"prefer":"firebase","routes":[{"route":"supabase",…,"verdict":"ok"},
                                  {"route":"firebase",…,"verdict":"ok"}]}
```

`verdict` jab bhi `mismatch` ho, usi response ke `addRedirectUris` me exact URL
hota hai jo Google Cloud Console → Credentials → Web OAuth client me add karna
hota hai.

---

## 5. Redeploy ke baad 60-second verification

1. `GET /api/public-config` kholo. Ab naya block dikhega:

   ```json
   "channels": { "email": true, "sms": true, "smsSender": "twofactor" },
   "phoneOtpProvider": "server"
   ```

   - `channels.email:false` → server ke paas mailer nahi (point 2 ka env var
     set karo), login OTP tab Supabase ke mailer par nirbhar rahega.
   - `channels.sms:false` → SMS sender keys missing.

2. Email OTP mangao → Network tab me `signInWithOtp` / `send-login-otp` ka
   response dekho:
   - `email rate limit exceeded` → SMTP set karna baaki hai (point 1).
   - `200` + mail nahi aaya → Spam folder dekho; template me `{{ .Token }}`
     add karna baaki hai.

3. Number daalo → agar 6-digit code SMS se aaya, `PHONE_OTP_PROVIDER=sms` kaam
   kar gaya.

4. Google button → agar phir bhi error, wahi laal text bhejo; uske hisaab se
   aage fix milega (`docs/GOOGLE_LOGIN_FIX.md`).

---

## 6. Is branch me code me kya badla

| File | Change |
|---|---|
| `server.ts` | `/api/public-config` me naya `channels` block: `{ email, sms, smsSender }` — sirf booleans + provider ka naam, koi key nahi |
| `src/lib/config.ts` | Runtime config naya `channels` parse karta hai; `isServerEmailAvailable()` expose hui |
| `src/services/authService.ts` | Email login-OTP routing: deployment ka apna mailer pehle (jab available), warna Supabase; fail hone par doosra route; **verification usi mailer par** jisne code bheja; galat code par doosre channel ka rate limit nahi jalta |
| `src/components/auth/AuthForm.tsx` | Email OTP screen par "Spam / Junk dekho" hint |
| `src/components/auth/AuthCard.tsx` | Confirm-code screen par spam + "Continue with Google" hint |
| `src/lib/__tests__/emailOtpDeliveryRouting.test.ts` | 10 naye tests: routing, fallback, verification-follows-delivery, wrong-code guard, TTL |

Purana behaviour jahan badla nahi: phone ka Firebase-first order (owner ka rule)
aur Supabase-mode signup confirmation (wo Supabase ke mailer par hi depend karta
hai — isliye Custom SMTP wala step mandatory hai). Google ka Firebase-first
route us waqt deployed tha; source policy ab neeche note ke mutabik Supabase-first hai.

---

## Current Google source policy — 2026-10-08

- Google preflight chooses the confirmed-good Supabase route first. If it is
  unavailable/rejected, Firebase is selected when it is configured and healthy.
- Both healthy: Supabase top-level redirect wins, regardless of a stale older
  `prefer:"firebase"` response. No report yet: use Supabase if configured.
- If Supabase fails before navigation or returns a configuration error after
  navigation, the same direct Google sign-in is completed through Firebase once.
  Known-broken routes are not retried; user cancellation is respected.
- These changes affect Google OAuth only. Phone Firebase/SMS OTP behavior above
  is unchanged, and OTP is not offered as a Google sign-in workaround.

Source changes in `src/server/googleLoginCheck.ts`,
`src/lib/googleCheckTypes.ts`, `src/lib/googleLoginCheck.ts` and
`src/services/authService.ts` are code-side protection; the deployed site still
needs a redeploy and valid Google/Supabase/Firebase provider settings.
