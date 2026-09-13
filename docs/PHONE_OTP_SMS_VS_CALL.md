# Mobile OTP: SMS aa raha hai ya CALL? (aur SMS ko preference kaise banayein)

Date: 2026-09-13 · Branch: `arena/01a098e8-school-connect-4`
Question this answers, verbatim: *"pehle OTP hi nahi jaata tha, ab changes ke baad **call par** OTP aa
raha hai. Preference SMS OTP ki chahiye — code me dikkat hai ya OTP provider me?"*

**Short answer: provider side. But the code decides which provider, and that part is now a
one-line setting.**

---

## 1. Verdict: is app ke code me "call" bhejne ka koi rasta hi nahi

Teen SMS paths hain, teeno ne SMS hi bhejna hai:

| Path | Kaun bhejta hai | Kya bhejta hai |
| --- | --- | --- |
| `server` | `src/server/smsSender.ts` → 2Factor | `GET https://2factor.in/API/V1/{key}/SMS/{10-digit}/{otp}` — **SMS endpoint** |
| `server` | `src/server/smsSender.ts` → Twilio | `POST /2010-04-01/Accounts/{sid}/Messages.json` — **SMS message** |
| `supabase` | Supabase ka Phone provider (Twilio/MessageBird sender) | **SMS** |
| `firebase` | **Google** (Firebase Phone Auth) | **SMS *ya* voice call *ya* reCAPTCHA — Google decide karta hai** |

Repo me ek bhi voice/call endpoint nahi hai: `grep -rn "voice\|Voice" server.ts src/` par sirf
TTS/call-feature ke hits aate hain, OTP flow ka kuch nahi. Isliye call par OTP aana ka matlab hai ki
code **Firebase/Google** path se ja raha hai — aur wahi ek path hai jiska channel app choose nahi
karta.

## 2. Kyun ho raha hai (AUR pehle bilkul kyun nahi ho raha tha)

Live deployment ka `GET /api/public-config` (2026-09-13) ye jawab deta hai:

```json
{ "firebase": { "apiKey": "AIza…", "projectId": "school-connect-4-8e187", … },
  "smsAvailable": true }
```

- `firebase` present → `activePhoneProvider()` **Firebase-first** rule ki wajah se hamesha
  `'firebase'` chunta hai (owner ki puri rule: "pehle Firebase, agar Firebase na ho tab Supabase").
- `smsAvailable: true` → server ka apna SMS sender (2Factor/Twilio) **configured aur healthy** hai,
  par default order me wo sirf *last-resort fallback* hai — jab tak koi aur channel loudly fail na
  ho, use koi use hi nahi karta.

Do din pehle `AUTH_CHANNEL_AUDIT` me jo block tha wo tha *`SMS unable to be sent until this region
enabled by the app developer`* — Firebase request hi reject kar raha tha, isliye **kuch nahi** aata
tha. Region policy (aur Blaze) on karne ke baad request accept hoti hai, Google code bhejta hai —
aur **Indian operators unregistered international SMS routes TRAI/DLT rules ki wajah se drop kar
dete hain**. Google us situation me automatic fallback use karta hai: invisible reCAPTCHA challenge,
ya ek **automated call jo digits padh kar sunati hai**. Yahi aap dekh rahe hain.

Iska matlab:

- ❌ Koi code bug nahi — code ne kabhi call maangne ki request nahi bheji.
- ❌ Aapka 2Factor/Twilio sender bhi galat nahi hai — wo use hi nahi ho raha tha.
- ⚠️ Firebase console me "prefer SMS" ka **koi toggle nahi** hai. SMS vs call Google ka apna
  decision hai, app ka nahi. (Aur haan — `auth/recaptcha-not-solved`, "Enter the 6-digit code" ke
  bajaye screen par challenge aana, bhi isi family ka hissa hai.)

## 3. Fix: ek env var — `PHONE_OTP_PROVIDER=sms`

Ab se phone-OTP channel ko pin kiya jaa sakta hai. `sms` ka matlab is app ka **`server`** channel:
server khud 6-digit code mint karta hai, **2Factor/Twilio se SMS bhejta hai**, aur
`/api/auth/verify-login-otp` par wahi code verify hota hai (pichhle session ka `verify-login-otp`
Supabase-session fix isi path par kaam aata hai).

**Vercel → Project → Settings → Environment Variables → Production + Preview:**

```
PHONE_OTP_PROVIDER=sms
SMS_PROVIDER=twofactor
TWOFACTOR_API_KEY=<2factor.in dashboard wali key>
```

**→ Deployments → Latest → Redeploy** (env change running function par apply nahi hota).

Values: `auto` (default / unset — Firebase-first), `sms` (= `server` = `twilio` = `twofactor` — sab
alias), `firebase`, `supabase`. Typo ya unknown value = *no pin*, kabhi "SMS band" nahi.

Pin **preference** hai, dead end nahi: pinned sender fail ho (balance khatam, key reject, non-+91
number) to app baaki channels try karta hai aur saare reasons log + diagnostics me rakhta hai, user
ko code mil jaata hai.

### Iska cost trade-off zaroor samajh lein

| | Firebase path (`auto`/`firebase`) | Server path (`sms`) |
| --- | --- | --- |
| Delivery | Google chunta hai: SMS **ya call** | **Hamesha SMS** |
| Cost | Spark plan par India/US ke liye 10k verifications/month free ( Blaze par ~₹3.5/OTP) | 2Factor ≈ ₹0.20/SMS, UPI recharge; Twilio dollar billing + card |
| Pehchaan | browser ka chip: `Firebase SMS · reCAPTCHA` (dev panel on ho) | chip: `Server SMS · OTP` |
| DLT | Google ka route aapke DLT registration se free hai — par isi liye SMS drop hota hai | **Production me DLT template approval zaroori** (2Factor dashboard → DLT; trial key apne number par test kar leti hai) |

Matlab: bade user-base me `sms` pin ka matlab per-login paisa hai. Chhote/medium scale par 2Factor
Twilio se sasta hai aur Indian delivery reliable hai.

## 4. Confirm kaise karein (2 minute)

1. `https://school-connect-4-bvtv.vercel.app/?dev=1&devkey=<AUTH_DIAGNOSTICS_KEY>` kholo → login
   doctor / `GET /api/auth/diagnostics`.
2. `sms` row ab **do** cheezein kehti hai: sender ka live verdict (2Factor key + balance, read-only
   `BAL/SMS` — koi SMS nahi jata) **aur** "phone form kaunsa channel use karega". Pin lagne par row
   `Phone form PINNED hai: server SMS sender …` dikhati hai; pin ke bina wahi row aapko exactly yahi
   samjhata hai ki call kyun aa rahi thi.
3. Real test: logout → number daalo → **Send code**.
   - SMS aaya → done.
   - Abhi bhi call aaye → app ab bhi Firebase par ja raha hai: env var galat project me laga hai, ya
     redeploy nahi hua. Dev panel me chip `Server SMS · OTP` dikhna chahiye.
4. Local check (optional): `npm run dev` → `PHONE_OTP_PROVIDER=sms` in `.env` → network tab me
   `POST /api/auth/send-login-otp` ka response `smsSent: true` + `delivered via the SMS sender
   (2Factor)`.

## 4b. Rescue vs pin — dono ka farak

Login card par ek **"SMS nahi aaya? Server SMS se code bhejo"** button pehle se hai (main branch, PR
#59): wo *ek* resend ke liye `setPhoneOtpProviderPreference('server')` lagata hai, aur server bhi fail
ho jaaye to pin wapas `auto` par chhodd deta hai. Ye per-user, per-attempt ka kaam hai — student ko
Google ke channel par hi rehna padta hai, bas ek manual retry milta hai.

`PHONE_OTP_PROVIDER=sms` **deployment-wide** pin hai: har phone login shuru se server ke sender par
jaata hai, kisi ko button nahi dabana, aur call-fallback ka moka hi nahi bachta. Rescue button tab
apne aap chhup jaata hai (provider already `server`). `?dev=1` kholne par button ke neeche ek line
pin lagane ka exact env var bhi dikhati hai.

### ⚠️ Preview deployment par `smsAvailable: false` mila, production par `true` (2026-09-13)

PR #61 ke Vercel preview ko check karne par:

```
GET https://<preview>.vercel.app/api/public-config
→ { "firebase": { … }, "smsAvailable": false }        ← preview
GET https://school-connect-4-bvtv.vercel.app/api/public-config
→ { "firebase": { … }, "smsAvailable": true }         ← production
```

Matlab `TWOFACTOR_API_KEY` / `SMS_PROVIDER` Vercel me **sirf Production scope** me hain. Iska asar:
preview/branch deployments par `server` channel available hi nahi, to pin wahan silently ignore ho
jaata hai (bilkul designed behaviour — "pin is a preference") aur test **Firebase/call par chala jaata
hai**. So:

- `PHONE_OTP_PROVIDER=sms` add karte waqt **Production + Preview (+ Development)** teeno tick karein,
  aur `TWOFACTOR_API_KEY` / `SMS_PROVIDER` ko bhi Preview scope de dein — warna "preview par OTP
  call par aa gaya, PR ka fix kaam nahi kar raha" jaisa galat natija niklega — jo asl me Vercel ki
  scoping ki baat hai, code ki nahi.
- Preview par `smsAvailable: false` koi bug nahi hai: wo batata hai ki sender vars us scope me nahi.

## 5. Code me kya badla (is session me)

- **`src/lib/phoneOtpChannel.ts`** *(new)* — ek parser + ek store; `PHONE_OTP_PROVIDER` ka matlab
  client aur server ek jaise padhte hain.
- **`server.ts`** — `GET /api/public-config` ab pin bhi batata hai (naam hi, credential kabhi nahi),
  aur `/api/auth/diagnostics` ko `phoneOtpProvider` pass karta hai.
- **`src/services/phoneAuthService.ts`** — `resolvePhoneProvider()` pin honor karta hai (channel
  actually available ho tabhi), aur pinned `server` send fail hone par Firebase/Supabase par
  fallthrough karta hai.
- **`src/lib/usePhoneOtp.ts`, `src/components/auth/AuthForm.tsx`** — ab label/reCAPTCHA decision bhi
  `resolvePhoneProvider()` se aata hai, warna UI "Firebase SMS" kehta jab code 2Factor se ja raha hota.
- **`.env.example`** — `PHONE_OTP_PROVIDER` documented, with the reason.
- Tests: `phoneAuth.test.ts` (+6), `phoneOtpChannel.test.ts` (new, 6), `authDiagnostics.test.ts`
  (+2), `runtimeConfig.test.ts` (+1), `bugSweep.test.ts` (public-config pin pinned by an assertion).

## 6. Aur do raaste (agar Firebase hi rakhna ho)

`PHONE_OTP_PROVIDER=sms` ke bina SMS-only behaviour paane ke liye:

- **Supabase Phone**: `PHONE_OTP_PROVIDER=supabase` + Supabase Dashboard → Authentication → Providers
  → Phone → ON + apna **DLT-registered** sender (Twilio Messaging Service with an Indian DLT-approved
  sender, ya MessageBird/Route Mobile). Tab Supabase khud SMS bhejta hai, Google beech me nahi.
- **Firebase par hi rehna hai** to carrier/DLT level ka kaam hai, code ka nahi: project Blaze par,
  SMS region policy me India allow, **App Check** on, aur Google ko delivery-failure report bhejo
  (support ticket) — par call-fallback hamesha possible rahega, iski koi guarantee nahi hai.
