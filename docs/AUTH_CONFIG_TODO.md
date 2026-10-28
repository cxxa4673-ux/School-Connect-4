# Supabase Auth config — operator-only steps (updated 2026-10-28)

Round 4 classification: **ye optional hardening steps hain, bugs nahi.** Inhe
enable karne ke liye third-party credentials (aur CAPTCHA ke liye frontend code)
chahiye. Maine deliberately enable NAHI kiya — bina credential ke CAPTCHA/phone
ON karne se signup/OTP **toot jayega** (worse than leaving them off).

## Current state (verified live 2026-10-28)

| Setting | Value | Note |
|---|---|---|
| `external_email_enabled` | `true` | working (SMTP configured) |
| `external_google_enabled` | `true` | working |
| `external_phone_enabled` | `false` | no SMS provider credentials |
| `sms_provider` / all `sms_*` keys | `null` | no Twilio / MessageBird / Vonage / Textlocal |
| `security_captcha_enabled` | `false` | no hCaptcha/Turnstile secret |
| `refresh_token_rotation_enabled` | `true` | already active (legacy field) |
| `security_refresh_token_rotation_enabled` | `null` | new alias; platform ignored the PATCH, legacy field is the effective one |
| `hook_custom_access_token_enabled` | `false` | function is now a safe identity (migration `20261027143010`) |
| Project secrets | only `SUPABASE_*` keys | no SMS / CAPTCHA credentials exist |

Rate limits are active: `rate_limit_email_sent=30`, `rate_limit_sms_sent=30`,
`rate_limit_otp=30`, `rate_limit_verify=30`, `rate_limit_token_refresh=150`.

## Step 1 — Phone OTP (optional)

Supabase ka apna SMS channel chahiye to:

1. Dashboard → **Authentication → Providers → Phone** → enable.
2. **SMS provider**: Twilio / MessageBird / Vonage / Textlocal — account SID +
   auth token + sender/messaging service ID. India ke liye DLT-registered sender
   ID zaroori hai.
3. Real number se test karo, tab production me enable karo.

**Recommended alternative (aaj yahi chal raha hai):** `PHONE_OTP_PROVIDER=sms`
rakho (`.env.example` me hai). Tab OTP hamara server `TWOFACTOR_API_KEY` /
`SMS_PROVIDER` se bhejta hai, Firebase fallback ke saath.
`src/services/phoneAuthService.ts` `phone_provider_not_enabled` error pehchaan
kar doosre channel par chala jata hai — isliye phone login **kaam kar raha hai**
despite the provider being off.

## Step 2 — CAPTCHA (optional; needs FRONTEND CODE, not just config)

> ⚠️ **Sirf Dashboard me CAPTCHA enable mat karna.** Supabase har protected auth
> call me `options.captchaToken` maangta hai; aaj client me koi hCaptcha/Turnstile
> widget ya token nahi hai (`#recaptcha-container` sirf Firebase phone auth ke
> liye hai — wo alag cheez hai). Token ke bina enable karne se **signup, OTP aur
> password reset 100% fail** honge.

Sequence:

1. hCaptcha / Cloudflare Turnstile par site key + secret banao.
2. Site key ko frontend env me daalo; `src/components/auth/AuthForm.tsx` aur
   `PhoneOtpForm.tsx` me widget render karo aur har `supabase.auth.*` call
   (`signUp`, `signInWithOtp`, `signInWithPassword`, `resetPasswordForEmail`,
   `resend`) ke `options` me `captchaToken` pass karo. Iske tests bhi add karo.
3. Tab Dashboard → **Authentication → Bot and Abuse Protection** me enable
   karo, provider chuno, **secret** daalo. Secret kabhi repo me na daalo.
4. Signup + OTP end-to-end test karke rollout karo.

Jab tak Step 2 nahi hota, `security_captcha_enabled=false` **sahi** hai.

## Also worth cleaning (operator decision — maine jaan-bujhkar nahi kiya)

`uri_allow_list` me `...-scoll-connect-4.vercel.app` (typo: `scoll`) ke 4 stale
entries hain. Hatana security ke liye achha hai, par agar koi purana preview
deployment usi hostname par OAuth redirect karta hai to Google login toot
sakta hai. Pehle confirm karo ki koi redirect us domain par nahi jaata, phir
4 entries hata do. Isliye maine allow-list ko nahi chheda.

## What code/DB already fixed (rounds 2–4)

- `security_refresh_token_rotation_enabled=true` set karne ki koshish ki;
  platform ne legacy `refresh_token_rotation_enabled=true` hi effective rakha
  (koi regression nahi — dono ka matlab rotation ON hai).
- Dead tables/columns, paid-plan storage, thin FKs, account-delete cascade,
  empty-paper guards — migrations `20261027143010`, `20261027173512`,
  `20261028135412` + code changes me fix.
- `20261028143602` ne signed-out public test start ka service-role RPC path
  theek kiya (aur `check:demo-purge` / `check:pending-batch` / additive ratchet
  jaise toote hue gates). Is branch ko deploy karna zaroori hai.
- Round 4 me `empty_paper_rejections` trace subsystem delete kiya gaya; ab
  empty-paper protection code me hai (`installBank` preflight + `emptyPaper`
  client gate). Is branch ko deploy karna zaroori hai.
