# Real Signup/Login — Complete Setup Guide (Hinglish)

Aapke 3 requirements — sab **code me already hain** (maine verify kiya hai):

| Requirement | Code me kahan | Status |
|---|---|---|
| Signup ke baad **6-digit email OTP** se verification | `verifyEmailOtp` → Supabase `verifyOtp(type:'signup')`, confirm screen pe code field | ✅ ready |
| **Brevo** se emails (Gmail inbox me deliver) | `server.ts` → `sendEmail()` Brevo API branch | ✅ ready |
| **Firebase se real SMS OTP** (number par) | `phoneAuthService.ts` + `/api/auth/phone-session` (auto-fallback: Supabase Phone off ho toh Firebase use hota hai) | ✅ ready |
| **Direct Google login/signup** | `signInWithGoogle` → Supabase Google OAuth + "Continue with Google" button | ✅ ready |

Isliye bas **configuration** (values + dashboard clicks) chahiye — code touch nahi karna.

---

## PART 1 — Supabase (data + email + Google)

### 1.1 Database tables (1 min)
Supabase Dashboard → **SQL Editor** → New query → preview ka
`/dashboard_setup.sql` (ya `supabase/dashboard_setup.sql`) paste → **Run** → sab green.

### 1.2 URLs (Google login ke liye ZARORI)
**Authentication → URL Configuration**:
- **Site URL**: `https://aapki-site.vercel.app`
- **Redirect URLs**: `https://aapki-site.vercel.app` (aur `https://aapki-site.vercel.app/**`)

> Bina iske Google login aapki site par wapas nahi aayega.

### 1.3 Email + 6-digit OTP
**Authentication → Providers → Email**:
- **Enable Email**: ON
- **Confirm email**: ON (signup ke baad verification chahiye isliye)

**Authentication → Email Templates** (yahi aapka "OTP verification" hai):
- **"Confirm signup"** → Edit content → body me ye line add karo:
  `Your 6-digit confirmation code: {code}`
  (link bhi waise hi rehta hai — dono kaam karte hain: link click ya code type)
- **"magic link"** template me bhi `{code}` line add karo (email-OTP login ke liye)

### 1.4 Brevo se emails bhejne ke liye (deliverability)
Pehle Brevo me sending address **verify** hona chahiye (Brevo dashboard → Senders).
Phir Supabase me:
**Authentication → SMTP Settings**:
- SMTP Server: `smtp-relay.brevo.com`
- Port: `587`
- User: aapka Brevo account email
- Password: Brevo ka **SMTP key** (Brevo → SMTP & API → SMTP)
- From email / name: aapka verified sender

Ab saari auth emails (confirmation, login OTP, reset) aapke Brevo mailbox se
jengi — Gmail inbox me better deliverability.

### 1.5 Google provider
**Authentication → Providers → Google → Enable** + Client ID/Secret
(in PART 2 se aayenge) → Save.

---

## PART 2 — Google Cloud (Google button ke liye, 5 min)

1. [https://console.cloud.google.com/apis/credentials](https://console.cloud.google.com/apis/credentials)
   — project select/banao
2. **Create Credentials → OAuth client ID**
   - Application type: **Web application**
   - **Authorized JavaScript origins**: `https://aapki-site.vercel.app`
   - **Authorized redirect URI**:
     `https://igntipwjfzrcyvzikjql.supabase.co/auth/v1/callback`
3. **Create** → jo **Client ID** + **Client Secret** mile usse PART 1.5 me paste karo

Ab "Continue with Google" real Google sign-in karega (naya user = auto account,
pehli baar student role ke saath).

---

## PART 3 — Firebase (real SMS OTP, 5 min)

1. [https://console.firebase.google.com](https://console.firebase.google.com) → **Add project**
2. **Build → Authentication → Sign-in method → Phone → Enable**
3. **Authentication → Settings → Authorized domains** → apna Vercel domain add
   karo (`aapki-site.vercel.app`) — *bina iske Firebase "origin not authorized"
   error deta hai*
4. **Project settings (⚙️) → General → Your apps → Web app (`</>`)** → register →
   karo (neeche Vercel list me)

Code auto-detect karta hai: Supabase Phone (Twilio) off hai aur Firebase
configured hai → **OTP Firebase se hi jayega** (reCAPTCHA bot-check ke saath).

> ⚠️ **Firebase wale raste par "SMS aayega" ka waada nahi hai.** Firebase delivery Google ko de
> deta hai, aur **channel Google chunta hai**: SMS, ya reCAPTCHA challenge, ya ek **automated call
> jo code padh kar sunati hai**. Indian operators unregistered international SMS routes (TRAI/DLT)
> filter kar dete hain, isliye "OTP call par aa raha hai, SMS par nahi" is path ka normal outcome
> hai — Firebase console me iska koi toggle nahi.
>
> **SMS chahiye (recommended):** Firebase ko chhodo, server ka apna sender use karo —
> Vercel me `PHONE_OTP_PROVIDER=sms` set karo (`SMS_PROVIDER=twofactor` + `TWOFACTOR_API_KEY` ke
> saath) aur Redeploy. Poora explanation + verify steps: **`docs/PHONE_OTP_SMS_VS_CALL.md`**.

---

## PART 4 — Vercel: saari env values (ek jagah)

Vercel Dashboard → project → **Settings → Environment Variables** → Production
(ye same Preview + Development me bhi):

```
# --- Supabase (data + auth + Google) ---
VITE_SUPABASE_URL=https://igntipwjfzrcyvzikjql.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...          # anon/public key
SUPABASE_URL=https://igntipwjfzrcyvzikjql.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...   # DASHBOARD → API KEYS (secret)
SUPABASE_STORAGE_BUCKET=uploads

# --- Brevo (emails) ---
EMAIL_PROVIDER=brevo
EMAIL_API_KEY=xkeysib-...               # Brevo → SMTP & API → API Keys (v3, "Send email" permission)
EMAIL_FROM_EMAIL=aapka-verified-sender
EMAIL_FROM_NAME=School-Connect

# --- Phone OTP channel ---
# auto (default) = Firebase-first, jahan Google SMS/call khud chunta hai.
# 'sms' = server ka apna sender (2Factor/Twilio) — guaranteed SMS.
PHONE_OTP_PROVIDER=sms

# --- Firebase (SMS) ---
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...-firebaseapp.com
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
FIREBASE_PROJECT_ID=...                 # same as VITE_FIREBASE_PROJECT_ID

# --- Recommended (Vercel serverless OTP consistency) ---
REDIS_URL=redis://...                   # Upstash free tier — bina iske serverless
                                        # me kabhi-kabhi "correct code" reject
                                        # ho sakta hai (multiple instances)
```

Phir **Deployments → latest → Redeploy**.

> ⚠️ `SUPABASE_SERVICE_ROLE_KEY` chat/commit me kabhi mat daalna — sirf Vercel
> ke env me (ya .env jo ab git se bahar hai).

---

## PART 5 — Test karo (yahi users ka experience hai)

1. **Email OTP signup**: Gmail + password se Create Account → aapke Gmail me
   Brevo wali email → **6-digit code** → Confirm & continue → dashboard ✅
2. **Email se sign-in**: Sign In tab → same Gmail + password → dashboard ✅
3. **SMS OTP**: naya number → Send code → **asli SMS** aayega (Firebase) → code
   → dashboard ✅ (pehli baar account auto-create)
4. **Google**: Continue with Google → Google popup → account chuno → dashboard ✅
5. **Forgot password**: Sign In → Forgot password → Brevo me reset code → naya
   password → sign-in ✅

---

## Kya-kya kab kaam karta hai

- **Is preview me** (sandbox): email + password, email OTP, Google (PART 1-2
  ke baad) turant test honge. **SMS ka final verify + forgot-password server
  Vercel deploy ke baad** full chalenge (sandbox se Google/Supabase tak network
  server-side nahi hai; browser side sab theek hai).
- Role: email/phone se naya account = student. Google se bhi pehli baar student.

---

## Status note — 2026-09-08

Untouched today — no signup/login flow changes. Auth round-trip re-verified
working on the dev server (see `docs/AUTH_CHANNEL_AUDIT.md` addendum).
