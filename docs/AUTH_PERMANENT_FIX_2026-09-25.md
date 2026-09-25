# Login OTP permanent fix — Gmail / number / Google (25 Sept 2026)

Aapki report, shabd-ba-shabd: *"OTP function kam nahi kar rahe — direct Google se,
Gmail se ya number se, koi bhi nahi. OTP aa hi nahi raha. Permanent fix karo."*

Ye doc batata hai: **kya code me permanently fix ho gaya**, **kya aapko ek baar
dashboard me karna hai**, aur **kaise verify karein** — teen channels ke liye alag-alag.

---

## 0. Ek line me sach

| Channel | Pehle kyun nahi aata tha | Ab code me kya hua |
|---|---|---|
| **Gmail (signup OTP)** | Supabase ka built-in mailer production ke liye nahi hai (~2 mail/hour, aksar sirf team ke addresses) **aur** default "Confirm signup" template me `{{ .Token }}` hi nahi hota — app 6-digit code maangti hai, mail me code hota hi nahi. Fix karne ke liye custom SMTP + 3 templates edit karna padta tha. | **Ab server khud code banata aur bhejta hai** (aapka `EMAIL_API_KEY` wala mailer), aur code ko server hi verify karke account confirm kar deta hai. Template/SMTP homework **optional** ho gaya. |
| **Number (SMS OTP)** | Live project me Supabase Phone provider OFF hai aur `PHONE_OTP_PROVIDER` set nahi → app **Firebase-first** chalti hai, aur Firebase me channel **Google** chunta hai (SMS / reCAPTCHA / **voice call**). India me DLT filtering se SMS drop → "OTP hi nahi aata" ya "call aa jata hai". | Code me pehle se: har channel fail hone par agla channel try hota hai, "SMS nahi aaya?" rescue button hai, aur dev panel batata hai kaun sa channel use hua. **Guaranteed SMS ke liye ek env var chahiye (neeche §2) — ye code se nahi ho sakta, sender aapka account hai.** |
| **Google** | Server-side route 2026-09-17 ko verify hua tha: **dono routes OK** (Supabase callback ✅, Firebase handler ✅, domains ✅). Jo bacha tha wo browser-side hai: popup block, third-party cookies, ya Supabase URL Configuration. | App dono routes try karti hai (Supabase → Firebase auto-fallback), aur galti hone par exact redirect URI copy-box ke saath dikhati hai. |
| **Purana URL** | `school-connect-4.vercel.app` ek **stale Vercel project** hai jiska koi backend nahi — wahan har OTP route 404 deta hai. Yehi 2026-09-12 ki "OTP band" incident thi. | Ab visitor ko screen par saaf likha dikhta hai: *"Ye login page purane address par khula hai…"* + asli link. (`DeploymentNotice`) |

---

## 1. Code me kya badla (ye permanent hai)

### 1.1 Signup confirmation ab Supabase templates par depend nahi karta

Do naye server routes (`server.ts`) + ek naya pure module (`src/server/signupOtp.ts`):

| Route | Kaam |
|---|---|
| `POST /api/auth/send-signup-otp` | 6-digit code banata hai, typed identity (naam/role/exam/class…) **code ke saath** park karta hai, `EMAIL_API_KEY` wale mailer se mail bhejta hai; provider fail ho to Supabase mailer fallback. Honest jawab: `deliveredVia: "provider" | "supabase"`, aur dev code **sirf** non-production + no-provider me. |
| `POST /api/auth/confirm-signup-otp` | Code verify karta hai (provider ne bheja ho to server store se, Supabase ne bheja ho to Supabase se), phir Supabase admin API se **email confirmed** mark karta hai, `user_metadata` me name/role/accountType/targetExam likhta hai, aur wahi single-use magic-link token deta hai jo baaki OTP logins dete hain. |

Client (`src/services/authService.ts`):
- `signup()` ab **apne mailer se bhi code mangata hai** (best-effort — fail ho to
  Supabase ka link-mail fallback bacha rehta hai; signup kabhi block nahi hota).
- `verifyEmailOtp()` **jis mailer ne code bheja usi se verify** karta hai, aur ek
  route mana karne par doosra bhi try karta hai — *"code aaya par invalid bola"*
  wala dead end khatam.
- `resendVerificationEmail()` wahi mail dobara bhejta hai jo user dekh raha hai.
- Confirm screen par ab sach likha aata hai: "code aa raha hai" vs "abhi bhej nahi
  paye — dobara bhejo dabaiye" (pehle sab ke liye ek hi line thi).

Guard rails (tests pin karte hain):
- metadata **whitelist + clamp** hota hai — client `role: 'admin'` bhej de to bhi
  student hi banta hai, aur 10 MB naam store nahi hota;
- code ek baar chalta hai, 20 min valid, 45s resend cooldown, 5 galat attempt;
- production me dev code **kabhi** return nahi hota (`shouldExposeDevOtp`).

### 1.2 Doosra signup darwaza bhi same mailer par (standalone card)

App me signup ke **do** form hain: default dark card (`AuthCard`) aur opt-in
standalone card (`?auth=standalone`, plus in-app re-auth modal). Dono ko same
server code flow par laaya gaya — `signUpWithEmail()` bhi ab
`/api/auth/send-signup-otp` se code mangata hai aur confirm screen par sach likhta
hai (`devOtp` → code screen par hai, `otpMail: 'none'` → dobara bhejne ka message,
warna "code raaste me hai"). 

Aur standalone card ka code-chip bhi ab **storage mode** par nahi, code aane par
dikhta hai — pehle `Supabase mode + mailer down` me server code de raha tha, screen
likh rahi thi "code neeche diya gaya hai", aur chip chhupi hui thi (user guess ke
alawa kuch nahi kar sakta tha). Pehle sirf pehla form theek hua tha, isliye
"ek jagah chalta hai, doosri jagah mail hi nahi aata" jaisa lag sakta tha.

### 1.3 Serverless cold start par bhi sahi code "invalid" nahi lagta

`REDIS_URL` ke bina code record ek instance ki memory me hota hai, aur Vercel
alag-alag instance par bhej sakta hai — matlab *verify* karne wali request us code
ko dhoondh hi nahi paati jo mint karne wali request ne banaya tha. Ab:

- record na mile to `confirm-signup-otp` seedha Supabase se poochta hai (jab
  Supabase ke mailer ne code bheja tha, wahi us code ka sach jaanta hai) — sahi
  code par "invalid or expired" wala jhooth nahi milta;
- device par park ki hui identity (`sc_pending_signup`) confirm request ke saath
  jaati hai, to record miss hone par bhi naam/role account par stamp ho jaate hain;
- `REDIS_URL` phir bhi **poora** fix hai (shared store + shared rate limits) — §2.4.

### 1.4 Reload ke baad code chalta rehta hai (SMS + email dono)

Asli phone par reload **normal** hai: visitor SMS padhne ke liye browser chhodta
hai, Android tab wapas le leta hai. Pehle us pal me flow sab bhool jaata tha —
form wapas number maangta tha, aur jo code haath me tha wo enter hi nahi ho sakta
tha ("No code is pending. Request one first.").

- `src/lib/phoneOtpPending.ts` — SMS challenge (number + jis channel ne bheja) ab
  sessionStorage me, 15 min ceiling. `verifySmsOtp` usse restore karta hai,
  `usePhoneOtp` (aur standalone card) usi se **code step** wapas dikhata hai.
  Firebase ka challenge reload ke baad wapas nahi ban sakta (SDK per-page hai) —
  wahan pehle jaisa honest "naya code mangao" hi rehta hai.
- Email login code ke liye `pendingEmailOtpChallenge()` — wahi record jo
  verification pehle se follow karta hai, ab step restore karne ke liye bhi.
- Cooldown reload par reset nahi hota (30s wahi chalta hai), to ek hi number par
  galti se do SMS nahi jaate.

### 1.5 Signup par type kiya hua role/naam zinda rehta hai

Confirm route ka local branch profile banate waqt **student** hard-code kar deta
tha, naam email se guess karta tha, aur `SC-STU-…` ID deta tha — chaahe visitor ne
teacher/parent/institution chuna ho (aur saath me park ki hui identity bhi thi).
Ab `resolveLoginUser` ko optional identity patch milta hai: role/naam/exam/class/
subject waghairah typed values se, ID prefix role ke hisaab se (SC-TCH / SC-PAR /
SC-INS / SC-STU) — aur **existing** account kabhi rename/re-role nahi hota.

### 1.6 Teen signup surfaces, ek hi sach

App me signup ke teen darwaze hain: `auth/AuthCard` (default dark card),
`auth/AuthForm` (in-app re-auth modal) aur `AuthForm` (standalone card,
`?auth=standalone`). Teeno ab devOtp / `otpMail: 'none'` / "code raaste me hai"
wahi sach bolte hain, aur teeno ka code-chip code ke aane par dikhta hai. Server
ka message bhi ab "bhej nahi paaye" nahi kehta jab wahi response code screen par
de raha ho.

### 1.4 Purane address ka notice

`src/components/auth/DeploymentNotice.tsx` — sirf tab dikhta hai jab boot probe ko
app ke config endpoint se **404** mila ho (matlab is host par backend hi nahi).
Network hiccup par nahi. Visitor ko exactly wahi batata hai jo sach hai, aur real
deployment ka link deta hai (jab wo already us par na ho).

---

## 2. Aapko ek baar karna hai (yahan code kuch nahi kar sakta)

### 2.1 Email — ek valid provider key (5 min, sabse zaroori)

Server ka mailer `EMAIL_API_KEY` se chalta hai. Live deployment ka Brevo key
**HTTP 401** de raha tha (revoked/expired) — isliye login/reset codes Supabase ke
rate-limited mailer par jaate the.

1. Brevo → **SMTP & API → API Keys** → purani key revoke → nayi key (`xkeysib-…`,
   *Send email* permission).
2. Vercel → **Settings → Environment Variables** → `EMAIL_API_KEY` = nayi key
   (`EMAIL_PROVIDER=brevo`, `EMAIL_FROM_EMAIL=<verified sender>` pehle se sahi hain).
3. **Redeploy**.
4. Verify: `?dev=1&devkey=…` → login doctor → email row `✅ ok` hona chahiye.

> Resend/SendGrid bhi chalte hain: `EMAIL_PROVIDER=resend|sendgrid` + usi naam ka key.
> Bina kisi key ke bhi **signup code** Supabase mailer se jaata hai (fallback), lekin
> wahi 2/hour limit lagti hai — isliye key lagana recommended hai.

### 2.2 SMS — ya to server ka sender, ya Firebase ka region + Blaze

**Option A (recommended, India: pakka SMS, ~₹0.20/SMS, koi card nahi):**

```
PHONE_OTP_PROVIDER=sms
SMS_PROVIDER=twofactor
TWOFACTOR_API_KEY=<2factor.in dashboard key>
SMS_DEFAULT_COUNTRY_CODE=+91
```

→ Redeploy. Iske baad `/api/public-config` me `"phoneOtpProvider":"server"` dikhega,
aur har phone login **server ke sender se SMS** jaayega (call fallback ka chance hi
nahi bachta).

**Option B (Firebase hi rakhna hai):** Firebase Console → Authentication → Sign-in
method → Phone ON, **Settings → SMS region policy → India allow**, aur project
**Blaze** par ho (Spark par phone SMS band hai). Phir bhi delivery Google chunta hai
(SMS *ya* call) — agar SMS chahiye to Option A.

### 2.3 Google — sirf browser-side cheezein bachi hain

Server-side sab verified hai. Agar button phir bhi fail kare:

1. popup block / third-party cookies (Safari, incognito) — app redirect flow par
   switch kar jaati hai, phir bhi block ho to browser settings;
2. Supabase → **Authentication → URL Configuration**: Site URL =
   `https://school-connect-4-bvtv.vercel.app`, Redirect URLs me
   `https://school-connect-4-bvtv.vercel.app/**`;
3. live check: `https://school-connect-4-bvtv.vercel.app/api/auth/google-check?refresh=1`
   → `verdict: "ok"` hona chahiye.

### 2.4 Recommended: `REDIS_URL` (serverless OTP store)

Vercel par kai instances chalte hain. `REDIS_URL` (Upstash free tier) ke bina ek
instance ka banaya code doosre instance par "invalid" lag sakta hai — kabhi-kabhi,
jo debug karna sabse mushkil bug hai. Set karke redeploy.

Ab bina `REDIS_URL` bhi Supabase-delivered code bach jaata hai (§1.3), lekin
**apne mailer** (`EMAIL_API_KEY`) wala code cross-instance verify nahi ho sakta —
aur rate limits bhi per-instance rehte hain. Isliye: email key ke saath-saath
`REDIS_URL` bhi lagayein, dono milkar "kabhi chalta hai, kabhi nahi" ko poora
khatam karte hain.

---

## 3. Verify kaise karein (2 minute, bina user ko pareshan kiye)

1. Live site par `?dev=1&devkey=<AUTH_DIAGNOSTICS_KEY>` kholiye → **Login diagnosis**
   panel: email / SMS / Google teeno ka live verdict provider se aata hai.
2. **Signup test:** naya email + password → Create Account → screen par likha aana
   chahiye "A 6-digit code is on its way…" → mail me code (spam bhi dekhein) →
   code daaliye → dashboard. Is poore flow me Supabase template ki koi bhoomika nahi.
3. **Number test:** number daaliye → "Send one-time code" → SMS. Na aaye to
   *"SMS nahi aaya? Server SMS se code bhejo"* dabaiye (Option A lagne ke baad ye
   button pehle se server se bhejta hai).
4. **Purana URL test:** `https://school-connect-4.vercel.app/` kholiye → login card
   par amber notice dikhna chahiye jo asli link deta hai.

---

## 4. Isi fix ke tests

- `src/server/__tests__/signupOtp.test.ts` — normalisation, role whitelist, cooldown,
  mail body escaping, visitor copy (26 tests)
- `src/lib/__tests__/signupCodeRouting.test.ts` — signup → server code, verify routing,
  fallbacks, resend routing (11 tests)
- `src/lib/__tests__/deploymentNotice.test.tsx` — notice sirf backend-missing par,
  sahi link, koi dev leak nahi (5 tests)

- `src/lib/__tests__/phoneOtpPending.test.tsx` — reload-safe SMS challenge (9 tests)
- `src/lib/__tests__/emailOtpReload.test.tsx` — email step restore (7 tests)
- `src/server/__tests__/signupIdentity.test.ts` — typed identity + route wiring (6 tests)

Auth-focused run (12 files, 149 tests): **148 pass / 1 fail** — wahi ek
`devTextHidden` sweep, jiske 4 offenders teen alag files me hain jo is branch me
chhui hi nahi gayi.

Poora suite: **1757 pass / 5 fail** (161 files, 1762 tests). Sabhi 5 pehle se the
aur auth se bahar hain — 3 × `studyRepositoryView` (bundled content), 1 ×
`authPersistence` (NCERT theory content), 1 × wahi sweep. Is branch se koi naya
failure nahi aaya, aur pichhli baar ka ek flake (`studyStore`) is baar pass hua.

Purane pins jo isi behaviour ko pakde rakhte hain:
`emailOtpDeliveryRouting.test.ts`, `duplicateSignup.test.ts`, `pendingIdentity.test.ts`,
`apiResponseBody.test.ts`, `devTextHidden.test.tsx`.

---

## 5. Ye fix kya NAHI karta (honest list)

- **SMS bhejne ke liye sender account chahiye.** Bina 2Factor/Twilio key ya Firebase
  region+billing ke, koi bhi code SMS nahi bhej sakta — na ye app, na koi aur.
- **Invalid provider key ko code se theek nahi kiya ja sakta.** Server aapko exact
  reason deta hai (`/api/auth/diagnostics`), lekin nayi key aapko dashboard se
  lagani padegi.
- **Google popup browser settings se block ho to app jadoo nahi kar sakti** — redirect
  flow fallback hai, lekin strict blocking (Safari/incognito + third-party cookies off)
  me user ko ek line batani padti hai.
