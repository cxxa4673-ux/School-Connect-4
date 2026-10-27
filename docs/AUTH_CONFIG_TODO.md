# Supabase Auth config — operator-only steps (2026-10-27)

`docs/DB_AUDIT_2026-10-27.md` round 2 ke item 4 me do gaps the jo **code se fix
nahi ho sakte**: inhe enable karne ke liye third-party credentials chahiye.
Maine deliberately enable NAHI kiya — bina credential ke CAPTCHA/phone ON karne
se signup/OTP **toot jayega** (worse than leaving them off).

## Current state (verified live)

| Setting | Value | Note |
|---|---|---|
| `external_email_enabled` | `true` | working (SMTP configured) |
| `external_google_enabled` | `true` | working |
| `external_phone_enabled` | `false` | no SMS provider credentials |
| `sms_provider` / all `sms_*` keys | null | — |
| `security_captcha_enabled` | `false` | no hCaptcha/Turnstile secret |
| `refresh_token_rotation_enabled` | `true` | already active (legacy field) |
| `security_refresh_token_rotation_enabled` | `null` | new alias; platform ignored the PATCH, legacy field is the effective one |
| `hook_custom_access_token_enabled` | `false` | function now a safe identity (migration `20261027143010`) |

## Step 1 — Phone OTP (only if you want Supabase's own SMS channel)

1. Supabase Dashboard → **Authentication → Providers → Phone** → enable.
2. **Authentication → Providers → Phone → SMS provider**: Twilio / MessageBird /
   Vonage / Textlocal — account SID + auth token + sender/messaging service ID.
   India ke liye DLT-registered sender ID zaroori hai.
3. Test with a real number before enabling in production.

**Agar ye nahi chahiye** (recommended): `PHONE_OTP_PROVIDER=sms` rakho (`.env.example`
me already hai). Tab OTP hamara server `TWOFACTOR_API_KEY` / `SMS_PROVIDER` se
bhejta hai, aur Firebase fallback bhi hai. `src/services/phoneAuthService.ts`
`phone_provider_not_enabled` error ko pehchaan kar doosre channel par chala jata
hai — isliye aaj phone login **kaam kar raha hai** despite the provider being off.

## Step 2 — CAPTCHA (only if you want bot protection on signup/OTP)

1. hCaptcha (or Cloudflare Turnstile) par site key + secret banao.
2. Supabase Dashboard → **Authentication → Bot and Abuse Protection** →
   enable CAPTCHA, provider chuno, **secret** daalo.
3. Site key ko frontend env (`VITE_...`) me daalo aur `AuthForm` /
   `PhoneOtpForm` me captcha token attach karo. **Secret kabhi repo me na daalo.**

> Jab tak Step 2 nahi hota, `security_captcha_enabled=false` sahi hai. Rate limits
> already active hain: `rate_limit_email_sent=30`, `rate_limit_otp=30`,
> `rate_limit_verify=30`, `rate_limit_token_refresh=150`.

## Also worth cleaning (optional)

`uri_allow_list` me `...-scoll-connect-4.vercel.app` (typo: `scoll`) ke 4 entries
hain aur `...-school-connect-4...` ke 4. Agar purana typo wala deployment ab nahi
hai to 4 stale entries hata do — par pehle confirm karo ki koi preview URL us
domain par redirect nahi ho raha.

## What was done from code/DB instead (round 3)

- `security_refresh_token_rotation_enabled=true` set karne ki koshish ki; platform
  ne legacy `refresh_token_rotation_enabled=true` hi effective rakha (koi regression
  nahi — dono ka matlab rotation ON hai).
- Baaki sab gaps (dead tables/columns, thin FKs, paid-plan storage) migration
  `20261027173512` + code changes me fix ho gaye.
