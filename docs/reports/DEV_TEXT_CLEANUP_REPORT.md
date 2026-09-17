# Dev / Demo / Diagnostic Text Cleanup — Poori List (127 findings)

**Date:** 2026-09-11 · **Branch:** `arena/01a091f5-school-connect-4`
**Result:** 834/834 tests pass (75 files) · `tsc --noEmit` clean · `npm run build` clean

---

## 0. Sawal: login page par wo sab kyu dikh raha tha?

Wo **product UI nahi** tha — wo **deployment-debugging panel** tha, jo galti se har
visitor ke liye render ho raha tha. Do cheezein mili:

1. `GoogleLoginDoctor` component login card ke andar mount tha. Wo
   `GET /api/auth/diagnostics` call karke server ka poora verdict screen par
   print kar deta tha — provider ke naam, **tumhara Brevo sender email
   (`cxxa4673@gmail.com`)**, OAuth client id, Supabase callback URL, Firebase
   handler URL, "Raw verdict", "Re-check".
2. Usi tarah ka deployment-guidance text app ke **23 aur jagah** bikhra hua tha
   (demo-mode leftovers, `.env` ke naam, Google Cloud Console ke steps,
   vendor names).

Ye sab **delete nahi kiya** — **ek dev gate ke peeche band kiya** hai, taaki
tumhe debugging ki taakat mile rahe aur user ko kuch na dikhe:

| Kaun | Kya dikhta hai |
|---|---|
| Normal visitor | Sirf product copy. Panel render hi nahi hota, `/api/auth/diagnostics` call hi nahi hoti. |
| Tum (deployer) | Poora panel, bilkul pehle jaisa — `?dev=1` se. |

**Panel wapas kholne ka tareeka:**
```
https://<tumhara-domain>/?dev=1&devkey=<AUTH_DIAGNOSTICS_KEY>
```
`?dev=0` se band. Key `.env` me `AUTH_DIAGNOSTICS_KEY` me set karo
(`openssl rand -hex 24`). Key khali chhodi to production me endpoint hamesha
404 dega.

---

## 1. LOGIN PAGE — screenshot wala poora panel (25 items)

| # | File:line (pehle) | Kya dikh raha tha | Ab |
|---|---|---|---|
| 1 | `auth/GoogleLoginDoctor.tsx` (poora file) | "Login check karo (Google / Email / SMS)", "Login diagnosis", "Re-check", teeno channel verdicts, `(firebase)` / `(brevo)` provider tags, "kaam kar raha hai", "BLOCKED — config provider ne reject ki" | Component `null` return karta hai jab dev gate band ho; fetch bhi nahi hoti |
| 2 | `auth/GoogleLoginDoctor.tsx:246-250` | "Google routes (detail)", "Supabase OAuth route — Google accept kar raha hai", "Firebase popup route" | dev gate |
| 3 | `auth/GoogleLoginDoctor.tsx:251-253` | `https://igntipwjfzrcyvzikjql.supabase.co/auth/v1/callback` + copy button | dev gate |
| 4 | `auth/GoogleLoginDoctor.tsx:254` | `https://school-connect-4-8e187.firebaseapp.com/__/auth/handler` | dev gate |
| 5 | `auth/GoogleLoginDoctor.tsx:256` | `OAuth client: 393213791581-lcdrndrprrrtfecv75iq6kvet4q0r6gp.apps.googleusercontent.com` | dev gate |
| 6 | `auth/GoogleLoginDoctor.tsx:243-262` | "Google Cloud Console → Credentials → OAuth client → Authorized redirect URIs me add karo:", "SAVE → 5 minute wait…", "Open Google Cloud Console" link | dev gate |
| 7 | `auth/GoogleLoginDoctor.tsx:272-279` | "Is browser ka build: **Supabase mode** — accounts database me bante hain." / "LOCAL mode (Supabase connect nahi) … `/api/public-config` … `SUPABASE_URL` + `SUPABASE_ANON_KEY` daal kar Redeploy karo." | dev gate |
| 8 | `auth/GoogleLoginDoctor.tsx:282-284` | "Raw verdict: `/api/auth/diagnostics` · checked 12:30:35 pm" | dev gate |
| 9 | `auth/GoogleLoginDoctor.tsx:229-233` | "Server se verdict nahi mil paya (endpoint unavailable…). Deployment purani ho sakti hai — latest build deploy karo." | dev gate |
| 10 | `auth/GoogleLoginDoctor.tsx:286-289` | "Check chal raha hai… (server Google, email provider aur Firebase Phone se pooch raha hai)" | dev gate |
| 11 | `auth/AuthCard.tsx:313` | `<GoogleLoginDoctor />` Google button ke neeche mount | `<DevOnly>` me |
| 12 | `auth/AuthCard.tsx:296-302` | "Google login uses **Firebase in this deployment**… enable Google under Firebase Authentication → Sign-in method and add this domain in **Authorized domains**." | `<DevOnly>` |
| 13 | `auth/AuthCard.tsx:303-309` | "Google login turns on once this deployment is connected to **Supabase or Firebase** (set **VITE_SUPABASE_URL** and **VITE_SUPABASE_ANON_KEY**…)" | `<DevOnly>` |
| 14 | `auth/AuthCard.tsx:334` | Heading "Error 400: **redirect_uri_mismatch**" + raw error | User ko: "Google sign-in could not be completed" + sanitized text |
| 15 | `auth/AuthCard.tsx:339-356` | "In URLs ko Google Cloud me add karo:", redirect-URI copy rows, "Supabase OAuth callback", console link | `<DevOnly>` |
| 16 | `auth/AuthCard.tsx:357-364` | "Quick check: **Supabase Dashboard → Authentication → Providers → Google** me Client ID/Secret sahi hai? **Authorized JavaScript origins**…" | `<DevOnly>` |
| 17 | `auth/AuthCard.tsx:667-675` | "**Demo inbox** — no real email is sent here. Your code:" + `aria-label="Fill in the demo code …"` | User ko: "No email could be delivered in this session. Your code:" |
| 18 | `auth/LoginPage.tsx:274-278` | "Error 400: redirect_uri_mismatch kya hai?" + "Google Cloud Console me OAuth client me Supabase ka callback URL add nahi hai…" | `<DevOnly>` |
| 19 | `auth/LoginPage.tsx:286-307` | "Step 1 — Ye URLs copy karo:" + dono redirect URIs + "Google Cloud Console → Credentials → tumhara Web OAuth client → 'Authorized redirect URIs' me paste karo" | `<DevOnly>` |
| 20 | `auth/LoginPage.tsx:310` | `<GoogleLoginDoctor />` (live verdict) | `<DevOnly>` |
| 21 | `auth/LoginPage.tsx:313-340` | "🔧 Thik kaise kare (2 minute):" — 6-step console walkthrough + Authorized JavaScript origins copy rows | `<DevOnly>` |
| 22 | `auth/LoginPage.tsx:343-351` | "Supabase me bhi check karo:" + **hardcoded link jisme tumhara project ref tha** (`supabase.com/dashboard/project/igntipwjfzrcyvzikjql/…`) | `<DevOnly>` |
| 23 | `auth/LoginPage.tsx:355-362` | "Temporary workaround: … Firebase backup se Google try kar sakte ho" | `<DevOnly>` (user ko alag saaf box) |
| 24 | `auth/LoginPage.tsx:411` | Button "🔄 **Firebase** se Google try karo (backup)" | User ko: "🔄 Try Google again (alternate route)" |
| 25 | `auth/LoginPage.tsx:265-267` | Heading "Google Redirect Error (**Fix Required**)" | User ko: "Google sign-in did not complete" |

### Login page ke OTP / SMS hisse

| # | File:line | Kya | Ab |
|---|---|---|---|
| 26 | `auth/PhoneOtpForm.tsx:104-111` | Chip: "**Supabase SMS**" / "**Firebase SMS · reCAPTCHA**" / "**Demo SMS** · local inbox" / "No SMS provider" | User ko: "Secure SMS verification" |
| 27 | `auth/PhoneOtpForm.tsx:146-160` | "**Demo inbox** — no real SMS is sent here. Your code:" | User ko: "No SMS could be delivered in this session. Your code:" |
| 28 | `auth/PhoneOtpForm.tsx:336-346` | "This is a **configuration gap on this deployment**… Fix it in `.env` (see `.env.example`), then restart `npm run dev` — **Vite only reads env vars at startup**." | User ko: "Mobile OTP is not available… Please sign in with your email and password instead." |
| 29 | `auth/PhoneOtpForm.tsx:231-235, 297-301` | Raw `{otp.error}` (isme Firebase console steps + `VITE_FIREBASE_API_KEY` aate the) | `displayError(otp.error, SMS_UNAVAILABLE)` |
| 30 | `auth/PhoneOtpForm.tsx:311` | `{otp.message}` → "**Demo SMS** — no real text is sent here…" | sanitized |
| 31 | `auth/AuthForm.tsx:792` | "A 6-digit code, sent by **Supabase / Firebase** — no password to reset" | User ko: "A 6-digit code, sent to your mobile number — no password needed" |
| 32 | `auth/AuthForm.tsx:620-631` | "**Demo inbox** — no real email is sent here." | gated wording |
| 33 | `auth/AuthForm.tsx:1148-1165` | "**Sandbox Dev OTP Helper** / Verification Code / Auto-fill" | gated wording |
| 34 | `auth/AuthForm.tsx` 6 jagah | Raw `{error}` | `displayError(error)` |
| 35 | `auth/AuthForm.tsx` 5 jagah | Raw `{successMsg}` (server message) | `displayError(successMsg, NOTICE_OK)` |
| 36 | `components/AuthForm.tsx:501-505` | "No SMS provider is enabled **on this deployment** yet… set the Supabase Phone provider or the Firebase keys in `.env`" | User ko: "Mobile OTP is not available right now. Please use Email + Password instead." |
| 37 | `components/AuthForm.tsx:346` | "**Demo inbox** — no real email is sent here." | gated wording |
| 38 | `components/AuthForm.tsx:296-312` | Raw `{error}` / `{successMsg}` | sanitized |
| 39 | `auth/AuthCard.tsx:231, 246-249` | `setNotice(res.message)` — server ka raw message | `displayError(...)` |
| 40 | `auth/AuthCard.tsx:329` | Raw `{error}` | `displayError(error)` |
| 41 | `modals/ProfileModal.tsx:597` | "**Demo inbox** — no real email/SMS is sent. Your code:" | gated wording |
| 42 | `modals/ProfileModal.tsx:1538` | "**Demo inbox** — tap to fill:" | gated wording |

---

## 2. SERVER — endpoints jo config leak kar rahe the (2 items)

| # | Endpoint | Kya leak ho raha tha | Ab |
|---|---|---|---|
| 43 | `GET /api/auth/diagnostics` | **Anonymous tha.** Lauta ta tha: email provider (`brevo`), **verified sender address = tumhara personal Gmail**, OAuth client ids, `supabaseServiceRoleKey` present/absent, SMTP/Twilio/Redis state, browser bundle ka storage mode | `devDiagnosticsGate` — production me sirf `AUTH_DIAGNOSTICS_KEY` par 200, warna **404** (route ke existence ko admit bhi nahi karta). Constant-time compare. Verified: no-key → 404, wrong-key → 404, right-key → 200 |
| 44 | `GET /api/chat/health` | Anonymous tha. Migration file names, RLS/publication state, Supabase URL ke bare me batata tha | Same gate |
| — | `GET /api/auth/google-check` | — | **Jaan-boojh kar public rakha**: `signInWithGoogle()` iske `prefer` verdict se wo route chunta hai jo Google accept karega. Ise gate karna = real Google logins toot jaate. Isme koi secret nahi (OAuth client id aur redirect URI to Google ke flow me waise hi public hain). Ye decision test me pin kiya gaya hai. |

---

## 3. DEMO-MODE LEFTOVERS (demo mode pehle se OFF tha, text bacha tha) — 15 items

| # | File:line | Kya | Ab |
|---|---|---|---|
| 45 | `chat/DoubtChatSystem.tsx:297` | Mic error: "**Demo Mode** — real recording not available." | "Could not start recording. Please allow microphone access…" |
| 46 | `chat/DoubtChatSystem.tsx:345` | Attachment title: "Voice Note (**Demo Mode** — real recording not available)" | "Voice Note" |
| 47 | `chat/DoubtChatSystem.tsx:350` | **Chat message body**: "🎙️ Voice Note (**Demo Mode** — real recording not available)" — ye database me permanently save hota tha | "🎙️ Voice Note" |
| 48 | `chat/DoubtChatSystem.tsx:560` | "With **Supabase** configured it uploads to your storage bucket; **in demo mode** it uses a local preview." | "Choose a file from this device to send. Max 10MB…" |
| 49 | `chat/DoubtChatSystem.tsx:1165` | Tooltip: "No Supabase backend is configured for this build… Set **VITE_SUPABASE_URL** and **VITE_SUPABASE_ANON_KEY** (`docs/DEPLOY_CHECKLIST.md`)" | User ko: "These messages are saved on this device only…" |
| 50 | `chat/DoubtChatSystem.tsx:1242` | Tooltip "Audio Call (Coming Soon — **real WebRTC calling not wired yet**)" | "Audio call — coming soon" |
| 51 | `chat/DoubtChatSystem.tsx:1258` | Tooltip "Video Call (Coming Soon — real WebRTC calling not wired yet)" | "Video call — coming soon" |
| 52 | `layout/ErrorBoundary.tsx:83` | Button "**Reset demo data**" | "Reset app data" |
| 53 | `layout/ErrorBoundary.tsx:70` | Raw exception message mono font me har user ko | dev gate |
| 54 | `layout/LegalPages.tsx:63` | **Privacy Policy**: "Data is stored on our backend (**Supabase**) with Row Level Security and, **in demo mode**, locally on your device." | "…on our secured backend with row-level access control…" (legal page se demo/vendor zikr hata) |
| 55 | `social/FriendsView.tsx:416` | Placeholder "Their name (optional — **helps in demo mode**)" | "Their name (optional)" |
| 56 | `social/FriendsView.tsx:445` | Heading "Class directory suggestions **(demo)**" | gated |
| 57 | `social/FriendsView.tsx:446-449` | "**Seeded for the demo batch** so the flow is testable without a second account. Real accounts search the **profiles table** by ID instead." | "A few classmates from your batch…" |
| 58 | `social/FriendsView.tsx:457` | "Everyone in the **demo directory** is already added." | gated |
| 59 | `social/FriendsView.tsx:402-403` | "With **Supabase** configured the ID is checked against real accounts…" | "The ID is checked against real accounts…" |

---

## 4. MARKETPLACE — "demo purchase" (3 items)

| # | File:line | Kya | Ab |
|---|---|---|---|
| 60 | `marketplace/StudentMarketplaceView.tsx:132` | "paid ones after the **(demo)** checkout" | "paid ones appear here after checkout" |
| 61 | `marketplace/StudentMarketplaceView.tsx:304-306` | "Payment integration coming soon" / "Live **Razorpay / Stripe** checkout is **outside this demo's scope**. Use the **demo purchase** below…" | User ko: "Online payments coming soon / Card and UPI payments are not open yet… no charge is made." |
| 62 | `marketplace/StudentMarketplaceView.tsx:344` | Button "**Confirm Demo Purchase**" | "Add to my library" |

---

## 5. ENV-VAR / API-KEY NAAM USER KO DIKH RAHE THE (9 items)

| # | File:line | Kya | Ab |
|---|---|---|---|
| 63 | `ai/AIStudyTools.tsx:1013-1021` | "AI is server par abhi configured nahi hai… Admin ko `FREEAI_API_KEY` (ya **GEMINI_API_KEY / NVIDIA_API_KEY**) `.env` me set karke server restart karna hoga." | User ko: "AI tools are temporarily unavailable… please try again later." |
| 64 | `ai/AITools.tsx:81` | "… free.ai API se (**key server par, `.env` me**)." | "… sab ek jagah." |
| 65 | `ai/AITools.tsx:96` | Raw `{error}` | `displayError(error, AI_UNAVAILABLE)` |
| 66 | `mindmap/MindMapView.tsx:588` | Placeholder "Generate a draft map for a topic (**needs GEMINI_API_KEY or FREEAI_API_KEY**)" | "Generate a draft map for a topic…" |
| 67 | `study/FlashcardStudio.tsx:514` | Placeholder "Generate a deck for a topic (**needs GEMINI_API_KEY or FREEAI_API_KEY**)" | "Generate a deck for a topic…" |
| 68 | `context/StudyContext.tsx:615` | "AI provider not configured — set **GEMINI_API_KEY or FREEAI_API_KEY in `.env`**, restart the server…" | `forViewer(dev, AI_UNAVAILABLE)` |
| 69 | `context/StudyContext.tsx:740` | Same, mindmap wala | `forViewer(...)` |
| 70 | `context/AppContext.tsx:4291` | **AI chat bubble**: "…or set **GEMINI_API_KEY / FREEAI_API_KEY in `.env`** and restart the server." | `forViewer(dev, "…Please ask again in a moment.")` |
| 71 | `services/freeaiService.ts:43` | "**FREEAI_API_KEY** server par configured nahi hai (`.env` me daalein)." | `forViewer(dev, AI_UNAVAILABLE)` |
| 72 | `services/freeaiStudyService.ts:46` | "AI Study Tools is band hai: **FREEAI_API_KEY** server par set nahi hai (`.env` me daal kar server restart karein)." | `forViewer(dev, AI_UNAVAILABLE)` |

---

## 6. DASHBOARD / ANALYTICS — vendor names (2 items)

| # | File:line | Kya | Ab |
|---|---|---|---|
| 73 | `dashboard/InstitutionDashboard.tsx:438` | "No admin actions have been logged yet. Actions appear here **once Supabase is configured**." | "…Everything you change here will show up in this log." |
| 74 | `dashboard/PerformanceTrendsAnalytics.tsx:306` | Tooltip "Pull latest attempt logs **from Supabase**" | "Refresh with your latest test attempts" |

---

## 7. SERVICE-LAYER STRINGS (render-time sanitize hue) — 3 files, ~50 strings

Ye files deliberately detailed hain (deployer ko console steps chahiye). Ab har
UI render path sanitizer se guzarta hai, isliye visitor ko sirf saaf copy milti
hai. Har file par `@dev-text-gated-downstream` marker + reason laga hai, aur wo
marker list test me **pin** ki gayi hai (nayi file chup-chaap add nahi ho sakti).

| # | File | Example strings jo pehle UI tak pahunchti thi |
|---|---|---|
| 75 | `services/authService.ts` | "Error 400: **redirect_uri_mismatch** — Google ne is app ki request block kar di", "Live verify: apni site par **`/api/auth/google-check`** kholo", "Add the **VITE_FIREBASE_\*** values to your deployment", "Enable Google in **Supabase Dashboard → Authentication → Providers**", "**Supabase** is not reachable." (×7), "No matching **demo account**.", "Contact linking runs on **demo deployments**; on Supabase use the provider dashboard." (×2), "Set **VITE_SUPABASE_URL** and **VITE_SUPABASE_ANON_KEY** in `.env`, or keep using the **demo account** flow." |
| 76 | `services/phoneAuthService.ts` | "**Demo SMS** — no real text is sent here", "SMS sign-in is not configured **on this deployment**. Enable **Supabase Phone auth** (Dashboard → …) plus a **Twilio or MessageBird** account, or add **VITE_FIREBASE_\*** to `.env`", "(A) **Firebase Console** → Authentication → … (+ **Blaze plan** + SMS region India allow)", "**reCAPTCHA** container `#recaptcha-container` was missing", "Check karo ki **VITE_FIREBASE_API_KEY / VITE_FIREBASE_AUTH_DOMAIN** sahi hain", "**Supabase** client unavailable.", "**Firebase** returned no phone number for this sign-in." |
| 77 | `lib/oauthErrors.ts` | "🔧 Google login fix — Error 400: **redirect_uri_mismatch**", "1) `https://console.cloud.google.com/apis/credentials` kholo", "3) '**Authorized redirect URIs**' → + ADD URI → upar wala URL EXACTLY paste karo", "'**Authorized JavaScript origins**' me ye hone chahiye:", "Agar **Supabase** route use ho raha hai to **Client ID/Secret** bhi check karo", "Live verification: apni site par **`/api/auth/google-check`** kholo", "**Supabase OAuth route** / **Firebase popup route**" |

> Note: ye strings **jaan-boojh kar source me barkaraar** hain kyunki
> `isRedirectUriMismatch()` isi text se detect karta hai ki Google ne request
> roki hai, aur `googleRouteAdvice` / auto-Firebase-fallback usi par chalta hai.
> Detection raw string par hota hai, **display sanitized** hoti hai — isliye
> Google login ki reliability par zero asar.

---

## 8. Naye files (machinery)

| File | Kaam |
|---|---|
| `src/lib/devPanel.ts` | Ek hi gate: `isDevPanelEnabled()`. Local dev build **ya** `?dev=1`/`?diagnostics=1`/`?debug=1` (tab me yaad rehta hai, `?dev=0` se band). `?devkey=…` server key store karta hai. |
| `src/lib/userFacingError.ts` | `userFacingMessage()` (dev sentences hata kar saaf copy), `displayError()` (render-time choke point), `forViewer(dev, user)`, aur ready-made `GOOGLE_UNAVAILABLE` / `EMAIL_UNAVAILABLE` / `SMS_UNAVAILABLE` / `AI_UNAVAILABLE` / `NOTICE_OK`. |
| `src/components/auth/DevOnly.tsx` | `<DevOnly>` / `<NotDev>` JSX wrappers. |
| `src/lib/__tests__/devTextHidden.test.tsx` | **Guard.** (A) Static sweep — **poore `src` tree** (components + services + context + lib + utils + data + server + root-level `App.tsx`/`main.tsx`/`firebaseClient.ts`/`supabaseClient.ts`) ke har rendered string par 10 marker rules; ungated dev text mila to file:line ke saath fail. DOM attributes (`title`/`placeholder`/`aria-label`/`alt`) bhi. (B) Runtime — poora login page production-mode me render karke 23 banned strings + attribute leak check, aur assert ki `/api/auth/diagnostics` call hi nahi hui. |
| `src/lib/appUrl.ts` | `getAppUrl()` / `getAppHost()` — share links aur PDF footer ka URL ab jis origin par app chal rahi hai usi se banta hai. `VITE_APP_URL` override; localhost/preview par fallback (dost ke WhatsApp me `http://localhost:3000` bekaar). |
| `src/server/__tests__/devDiagnosticsGate.test.ts` | **(10 tests)** Gate ki wiring pin: `devKeyMatches` = IS_PROD + key + `timingSafeEqual` (length check ke saath), gate usi ko use kare (do alag implementations drift na karein), 404 (401/403 nahi), dono diagnostic routes gated, `.env.example` documented. Aur `google-check` ka **split**: route public rahe (login routing) par `publicGoogleCheck()` deployer half rok de — dono return paths (cache hit + fresh) trimmer se guzrein, kaun se fields rakhe aur kaun se blank kiye wo pinned. |
| `src/lib/__tests__/appUrl.test.ts` | **(7)** Share/PDF link runtime origin se bane, loopback par fallback, `VITE_APP_URL` jeete, placeholder value reject ho, aur hardcoded `APP_URL` constant wapas na aaye. |
| `src/lib/__tests__/rawErrorRender.test.ts` | **(4)** Poore render layer (`src/components`, `src/context`) me har raw `err.message` capture: ya to capture site par sanitize ho, ya uske **har** render site par. Allowlist ≤4 pinned reasons ke saath. **Mutation-verified.** |
| `src/lib/__tests__/demoDirectoryGate.test.ts` | **(16)** Aathon demo-directory consumers me har reference `isDemoUser` guard ke andar; teeno fixes shape se pinned; aur **collision premise** khud assert hota hai (fixture IDs `isValidIdFormat` pass karte hain + generator ki 1000..9999 range me hain). |
| `src/server/__tests__/apiResponseBody.test.ts` | **(12)** Do scan: (A) har `res.json(…)` payload ke client-facing fields me deployer prose nahi (machine codes `SERVICE_UNAVAILABLE`/`BACKEND_NOT_CONFIGURED` allowed — wo achha API contract hain); (B) **poore file** me credential naam sirf config-read / `console.*` / `deployerDetail()` / 5xx-`ApiError` / job-queue throw me aa sakta hai. `errorHandler` ka 5xx mask pin kiya (nayi 5xx factory jude to test fail). Ek pinned cross-file allowlist (`freeaiStudy` ka throw → neutral 502) jiska **mask khud assert hota hai**. **Mutation-verified.** |

---

## 8b. Server / boot layer — markers ke saath pin kiya (9 files)

Sweep jab `src/server`, `src/data` aur root-level files tak faila to 9 aur files
mili jinki copy legitimately dev-facing hai. Inhe chup-chaap exempt nahi kiya —
har file par **marker + likha hua reason** hai, aur dono marker ki file-list test
me **pinned** hai (nayi file add karni ho to consciously karni padegi).

`@dev-panel-only` — poora module developer-only surface hai:

| # | File | Reason |
|---|---|---|
| 78 | `src/server/authDiagnostics.ts` (66 strings) | Sirf `/api/auth/diagnostics` panel ka payload banata hai — endpoint production me gate ke peeche 404, aur client render/fetch hi nahi karta |
| 79 | `src/server/googleLoginCheck.ts` (25 strings) | Google-route report; `steps`/`detail` sirf gated panel me render hota hai, `prefer`/`verdict` routing ke liye hai (UI text nahi) |
| 80 | `src/server/chatDeliveryHealth.ts` (7 strings) | Sirf `/api/chat/health` panel ka payload — endpoint gated |
| — | `src/components/auth/GoogleLoginDoctor.tsx` | (pehle se, item #1) gate band → `null` |

`@dev-text-gated-downstream` — strings dev-facing hain, par UI tak sirf sanitizer se pahunchti hain:

| # | File | Reason |
|---|---|---|
| 81 | `src/firebaseClient.ts` (3) | `loadFirebaseAuth()` ka throw (`VITE_FIREBASE_*` + `.env` + `npm run dev`) — authService/phoneAuthService me catch hokar `displayError()` se guzarta hai |
| 82 | `src/server/authCore.ts` (4) | `undeliverableOtpWarning()` sirf `console.error` me jaata hai; `SUPABASE_SERVICE_ROLE_KEY` wale 503 API responses `displayError()` se guzarte hain |
| 83 | `src/server/firebaseAuth.ts` (3) | ID-token verification errors → API response → `displayError()` |
| 84 | `src/server/firebaseStorage.ts` (7) | Upload / token-exchange errors → API response → `displayError()` |
| 85 | `src/server/smsSender.ts` (10) | Twilio credential/sender errors — do jagah: gated panel payload, aur API response → `displayError()` |
| — | `authService.ts`, `phoneAuthService.ts`, `oauthErrors.ts`, `authDiagnostics.ts` (lib), `googleLoginCheck.ts` (lib) | (pehle se, item #75-77) |

**`src/main.tsx` ka boot warning** (`[config] No Supabase project in this build OR
on the server … VITE_SUPABASE_URL … redeploy.`) — ye `console.warn` hai, screen
par render nahi hota. Sweep ki console-detection window ±8 lines kar di gayi taaki
multi-line concatenation bhi pakdi jaaye.

**`src/App.tsx`, `src/supabaseClient.ts`, `src/types.ts`, `src/data/mockData.ts`,
`index.html`** — scan hue, **zero offender**.

**Total findings: 85.**

---

## 8c. DOOSRA PASS — jo pehle miss hua tha (7 findings)

Pehla pass *dev-marker strings* dhoondhta tha ("Supabase", "VITE_", "demo", "API key"…).
Ye 7 cheezein us jaal me nahi phansti, kyunki inme koi marker word tha hi nahi —
ye **raw exception text** aur **hardcoded domain** the, jo runtime par bante hain.

| # | Jagah | Kya dikhta tha | Ab |
|---|---|---|---|
| 86 | `ai/AIStudyTools.tsx:636` | `setError(err.message)` → `{error}` ek `role="alert"` me raw print. Provider ka apna wording ("API key not configured", quota, model name) seedha student ko | `forViewer(raw, userFacingMessage(raw, AI_UNAVAILABLE))` — dev panel ko full detail, visitor ko saaf line |
| 87 | `ai/AIStudyTools.tsx:699` | ``setError(`Audio nahi ban paya — ${err.message}`)`` — comment khud kehta tha "missing key, quota, unknown model" dikhao | wahi gate; user ko `Audio nahi ban paya — thodi der baad phir koshish karein.` |
| 88 | `ai/ConnectAIAssistant.tsx:397` | Raw cause **chat bubble me** interpolate hota tha — 3 role-specific messages me `(${why})`. Parent/teacher/student sab ko server ka error padhna padta | `why` ab `forViewer()` se banta hai |
| 89 | `dashboard/ParentDashboard.tsx:109` | `setReportError(err.message)` → screen par `Report nahi ban paya — {reportError}` | gate + Hinglish fallback |
| 90 | `social/FriendsView.tsx:133` | ``setFeedback({text: `Could not check that ID: ${err.message}`})`` → `{feedback.text}` raw. Supabase RLS denial / table name tak pahunch sakta tha | gate |
| 91 | `utils/whatsappShare.ts:28` | `const APP_URL = 'https://school-connect-4.vercel.app'` — **10 alag WhatsApp templates** ke end me yahi link jaata tha. Custom domain par deploy karte hi har invite purane address par | naya `src/lib/appUrl.ts` — runtime origin, `VITE_APP_URL` override, loopback par fallback |
| 92 | `utils/pdfExport.ts:252` | Har exported PDF ke footer me wahi hardcoded domain print hota tha | `${getAppHost()}` |

### Ye sirf "text" nahi the — 3 asli data bug bhi mile

Demo fixtures (`CLASSMATE_DIRECTORY`, `STUDENT_PARENT_DIRECTORY`, `TEACHERS_DIRECTORY`,
`TEACHER_CLASSES`) **teen jagah bina demo-gate ke** real accounts ke liye resolve ho
rahe the. Collision theoretical nahi hai:

```ts
// authService.ts:848 — real ID kaise banta hai
schoolConnectId: `SC-STU-${Math.floor(1000 + Math.random() * 9000)}`
```

Fixtures usi 4-digit space me hain, aur `isValidIdFormat()` har fixture ID ko ek
valid **real** ID maanta hai. ~9000 possible suffix — kuch sau users wali school me
takkar lagbhag tay hai.

| # | Jagah | Asli nuksaan |
|---|---|---|
| 93 | `context/StudyContext.tsx:926` | `directory ? null : await findProfileBySchoolConnectId(code)` — fixture hit hone par **backend lookup poora skip**. Friend request fixture ke id/name/avatar par file hoti, aur **asli insaan ko kabhi pahunchti hi nahi** |
| 94 | `context/AppContext.tsx:2173` | `childDisplayName` fixture se naam uthata — ek **real parent ko apne bachche ki jagah demo fixture ka naam** dikhta. Upar ka comment dawa karta tha "nothing renders a hardcoded demo name" |
| 95 | `chat/AddParentModal.tsx:186` | `TEACHER_CLASSES` filter chips sabko dikhte ("Class 12-A (JEE Alpha)", studentCount 45…) — directory gate thi, chips nahi. Real user fake coaching batches dekh raha tha jo ek khaali list filter karte |

Saath me `social/FriendsView.tsx` ko **defense-in-depth** diya: `suggestions` memo aur
`directoryFor` helper sirf *render site* par gate the. Ab computation par `[]`/`undefined`
return karte hain, matlab real account seeded arrays ko **chhoota hi nahi** — aage koi
doosra render path jud jaaye to bhi leak nahi hoga.

### Naye guards (2 files, 20 tests)

- `src/lib/__tests__/rawErrorRender.test.ts` — poore render layer (`src/components`,
  `src/context`) ko scan karta hai: koi bhi raw `err.message` capture ya to capture site
  par sanitize ho, ya uske **har** render site par. Allowlist 3 entries par pinned
  (`AuthForm` render-time sanitize karta hai, `AppContext` ka `reason` sirf
  `console.warn` tak jaata hai) aur cap ≤4 hai.
  **Mutation-verified**: `ParentDashboard` ka fix revert karne par test 2 jagah fail hua
  exact `file:line` ke saath — guard asli hai, decorative nahi.
- `src/lib/__tests__/demoDirectoryGate.test.ts` — aathon directory consumers me har
  reference `isDemoUser` guard ke andar hona chahiye; teeno fixes shape se pinned;
  aur **collision premise** khud assert hota hai (fixture IDs `isValidIdFormat` pass
  karte hain + generator ki range 1000..9999 me hain).

### Do cheezein jaanch ke chhodi gayin (leak nahi thi)

- `auth/AuthCard.tsx:306-319` — Firebase console steps aur `VITE_SUPABASE_*` naam
  pehle se `<DevOnly>` (L305-321) ke andar the. Pehle pass me hi ho chuka tha.
- `context/AppContext.tsx:1777` — `reason` sirf `console.warn` tak jaata hai,
  `hardSignOutDeadSession()` me. Screen par kabhi nahi.

## 8d. TEESRA STAGE — server ka HTTP layer (24 findings)

Doosra pass client-side render sites dekhta tha. Ye stage **server ke response bodies**
dekhta hai — jo channel ab tak chhoota hua tha, aur jo sabse zyada leaky nikla.

Problem sirf "text screen par dikhta hai" nahi thi. Do alag nuksaan the:

1. **Disclosure.** Koi bhi signed-in client — chahe wo string render hi na kare —
   jaan jaata tha ki is deployment me kaun se env vars missing hain, kaun sa provider
   absent hai, aur kaun si Supabase key account-deletion aur server-side scoring khol
   degi. Ye attack surface ka naqsha hai.
2. **Wo screen tak pahunchta bhi tha.** `src/services/freeaiService.ts` server ka
   `error` + upstream `detail` join karke throw karta hai, aur callers use rendered
   alert me chaap dete hain — matlab `FREEAI_API_KEY is not configured on the server.`
   students ko padhaya ja raha tha.

### Naya pattern: ek hi failure, do audience

```ts
const devKeyMatches = (req) => …        // wahi constant-time check jo gate karta hai
const deployerDetail = (req, tag, detail) => {
  console.warn(`[${tag}] ${detail}`);              // operator ko hamesha log me
  return devKeyMatches(req) ? { detail } : {};     // caller ke paas key ho to hi response me
};
```

Har site par ab: `error`/`message` field me **visitor wali baat**, cause `console.warn`
me, aur `detail` sirf `AUTH_DIAGNOSTICS_KEY` waale caller ko.

| # | Endpoint | Pehle (user ko dikhta tha) | Ab |
|---|---|---|---|
| 96-99 | `/api/freeai/{tts,image,translate,study}` ×4 | `FREEAI_API_KEY is not configured on the server.` | `AI_SERVICE_UNAVAILABLE` (neutral code) |
| 100 | `/api/auth/forgot-password` | `no email provider configured (EMAIL_API_KEY) and SUPABASE_URL/SUPABASE_ANON_KEY are not set either…` | `We could not send a reset code right now…` |
| 101 | `/api/auth/reset-password` | `missing SUPABASE_SERVICE_ROLE_KEY, so the credential cannot be updated` | `Password reset is not available…` |
| 102 | `/api/auth/phone-session` | `Set FIREBASE_PROJECT_ID (the Firebase project id) in .env and restart, or enable Supabase Auth → Providers → Phone.` | `Phone sign-in is not available… Please sign in with your email instead.` |
| 103 | `/api/auth/google-session` | `Set FIREBASE_PROJECT_ID … in .env and restart.` | `Google sign-in is not available… use email or mobile OTP instead.` |
| 104 | `/api/auth/send-login-otp` (SMS) | `Use Supabase phone auth (Dashboard → Authentication → Providers → Phone + a Twilio/MessageBird sender) or Firebase phone auth (VITE_FIREBASE_* + FIREBASE_PROJECT_ID)…` | `This server cannot text a code right now…` |
| 105 | `/api/auth/send-login-otp` (ok:true message) | `No email provider is configured (EMAIL_API_KEY), so nothing was actually sent to <email>.` / `by SMS (Twilio)` | `A 6-digit login code has been sent to <email>.` / `We could not send a code… right now.` |
| 106 | `/api/auth/send-login-otp` (503 `emailDeadEnd`) | wahi EMAIL_API_KEY + SUPABASE_URL composition — **local variable me ban'ta tha, isliye payload-only scan ne miss kiya** | clean + `deployerDetail` |
| 107 | `/api/auth/resend-verification` | `SUPABASE_SERVICE_ROLE_KEY is not configured. …ask an administrator to configure the key.` | `We could not resend that verification email. Please sign up again…` |
| 108 | `/api/auth/verify-delete-password` | `cannot verify passwords (SUPABASE_ANON_KEY is not configured)` | `Password checking is not available right now. Please confirm with the OTP code…` |
| 109 | `/api/auth/delete-account` | `cannot delete accounts (SUPABASE_SERVICE_ROLE_KEY is not configured)` | `Account deletion is not available… Please contact an administrator.` |
| 110-111 | parent-link request / respond ×2 | `Linking needs SUPABASE_SERVICE_ROLE_KEY on the server. Set it and retry.` | `Parent linking is not available… try again later.` |
| 112 | `/api/tests/:id` (public) | `Set SUPABASE_URL + SUPABASE_ANON_KEY (or SUPABASE_SERVICE_ROLE_KEY) to serve real tests, or run in demo mode instead.` | `Tests are not available… try again later.` |
| 113 | `/api/tests/:id/submit` | `Server-side scoring needs SUPABASE_SERVICE_ROLE_KEY. Set it and retry.` | `Test scoring is not available… Your attempt was not scored.` |
| 114 | `/api/questions/:id/check` | `Answer checking needs SUPABASE_SERVICE_ROLE_KEY on the server.` | `Answer checking is not available…` |
| 115 | `/api/ai/study-content` | `Add NVIDIA_API_KEY, GEMINI_API_KEY or FREEAI_API_KEY to .env to enable generation.` | `AI generation is not available… Everything else keeps working.` |
| 116 | AI concept note | `No AI provider is configured on this server (set NVIDIA_API_KEY, GEMINI_API_KEY or FREEAI_API_KEY in .env and restart)…` | `AI is not available right now, so this is general exam technique…` |
| 117 | `/api/uploads/signed` | `Upload signing is not configured on this server.` | `File uploads are not available… try again later.` |
| 118-120 | **3 persisted chat replies** (teacher / parent / student) | har image-upload reply ke end me: `*(Connect an AI key on the server — NVIDIA_API_KEY or GEMINI_API_KEY — for live OCR & solution generation!)*` — ye **database me save** hote hain aur chat UI me render hote hain, matlab ek parent ko likha hua dikhta tha ki server par AI key set karo | `*(AI vision is not available on this server right now, so this is general teaching guidance — not a reading of your uploaded image.)*` |
| 121 | `/api/auth/delete-account/send-code` | `by the Supabase mail service (the custom email provider is unavailable)` · `by SMS (Twilio)` · `The email could not be delivered (${emailFailure})` — vendor naam + provider ka raw rejection text account-deletion screen par | clean text, cause `deployerDetail` me |

### 122. `/api/auth/google-check` — public tha, par **poora** report public tha

Ye endpoint jaan-boojh kar public hai: har visitor ka `signInWithGoogle()` iske
`prefer` verdict se route chunta hai jo Google accept karega. Gate lagana real
Google logins tod deta.

Par route ka comment dawa karta tha *"Nothing secret is returned"* — jo sirf OAuth
client ids ke liye sach tha (wo Google button click karne wale ko waise bhi dikhte
hain). Baaki report ye bhejta tha, **kisi bhi anonymous caller ko**:

```
detail: "Supabase is not part of this build (SUPABASE_URL / SUPABASE_ANON_KEY missing
         on the server, VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing in the bundle)…"
detail: "Firebase is not configured in this deployment (VITE_FIREBASE_API_KEY /
         VITE_FIREBASE_AUTH_DOMAIN missing)."
steps:  [ "Supabase route: set VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY … then enable
           the Google provider in Supabase.",
          "Firebase route: set the six VITE_FIREBASE_* values, then enable Google under
           Firebase → Authentication → Sign-in method.", … ]
```

Ye wahi **"Google routes (detail)"** box hai jo tumne login page par dekha tha. Render
path gate ho chuka tha, par **HTTP layer par disclosure khula tha** — `curl` karke koi
bhi deployment ka poora config-gap naqsha nikal sakta tha.

Ab `publicGoogleCheck()` sirf routing half bhejta hai (`prefer` + `routes[].{route,
configured,verdict}` — exactly wahi teen fields jo `preferredGoogleRoute()`,
`routeIsWorking()` aur `routeIsMismatched()` padhte hain), aur `detail` / `steps` /
`clientId` / `redirectUri` / `addRedirectUris` / `addOrigins` sirf dev key par milte
hain. Client (`src/lib/googleLoginCheck.ts`) ab key header me bhejta hai, isliye panel
ka data trim nahi hota.

**Live verify (production mode):**

```
GET /api/auth/google-check                  → routes[].detail "" · steps [] · prefer null
GET /api/auth/google-check  + x-dev-key     → detail "Supabase is not part of this build…"
                                              steps 4 (poora Console walkthrough)
```

### `freeaiService.ts` — choke point par gate

Client side ka ek hi funnel tha: `assertOk()` server ka `error` + upstream `detail`
join karke throw karta, aur paanch callers use rendered alert me chaapte. 503 path
pass-1 me gate ho chuka tha, par **504 aur generic path raw join throw karte the**.
Ab gate usi choke point par hai — paanch call sites ko yaad rakhne ki zaroorat nahi.

### Kyu `ApiError.serviceUnavailable` wale sites safe the

`src/server/core.ts` ka `errorHandler` **har 5xx message ko mask** karta hai — client
ko sirf `'An unexpected error occurred.'` milta hai, asli message `console.error` me
jaata hai. Isliye `'Admin API needs SUPABASE_SERVICE_ROLE_KEY.'` aur
`'Uploads need SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY.'` user tak pahunch hi nahi
sakte the. Ye baat test me pin kar di gayi hai: agar koi nayi 5xx factory jude to test
fail hoga aur allowlist dobara sochni padegi. **4xx factories (400/401/403/404/413/429)
message seedha bhejte hain** — wo allowed nahi.

## 8e. CHAUTHA STAGE — service layer + `main` merge ke baad (5 findings)

PR #45 merge ho chuka tha, aur uske **baad** `main` me PR #44 (kisi doosre session ka
"AI 401 fix") aaya. Maine `origin/main` ko apni branch me merge kiya — warna naya PR
kholne par diff PR #44 ka kaam ulta dikhta. Merge clean tha (`freeaiService.ts`
auto-merge: mera choke-point gate aur unka `authorizedFetch` dono intact).

Uske baad **wahi scans dobara** chalaye, ab PR #44 ke chhue hue files par bhi. Ye mila:

| # | Jagah | Kya leak tha | Ab |
|---|---|---|---|
| 123 | `services/aiService.ts:243` | `askAI()` return karta `{ text: \`AI se jawab nahi mila — ${why}\`, error: why }` — `why` **raw**. `text` AI chat bubble me render hota hai, aur `askAI`/`generateStudyHelp`/`solveDoubt` exported public API hain, to koi bhi caller cause verbatim chaap deta | dono fields `forViewer()` se; raw cause pehle hi `console.error` me jaata hai |
| 124 | `components/layout/SyncErrorBanner.tsx:42` | **Sabse visible leak.** Banner chaapta tha: `Sync issues: chat_messages (+2 more) — <raw Supabase error>`. Wo error `recordCollectionError(table, error.message)` se aata hai — matlab RLS denial, `column questions_safe.deleted_at does not exist`, PostgREST hint. File ka apna docblock kehta hai ye banner "permanent … over the app" pin ho sakta hai, to **poora app ek database-schema aur migration-state report ke neeche chalta** | `userFacingMessage()` se sanitize; table naam ko area label banaya (`chat_messages` → "chat messages", `questions` → "the question bank"), dev panel ko asli naam milta rahe |
| 125 | `components/chat/DoubtChatSystem.tsx:420` | `setFileError(uploaded.error)` → `{fileError}` raw render (line 570). Is file me `displayError` import hi nahi tha | `displayError(uploaded.error, 'File could not be attached.')` |
| 126 | `services/requestDeadline.ts:35` | `describeNetworkError()` — message khud visitor ke liye likha hai ("Internet check karke retry karein") par usme raw `reason` bracket me jod deta tha | `forViewer()`; cause poora dev-detail nikla to brackets hi nahi aate (khaali `()` se behtar) |
| 127 | `services/freeaiStudyService.ts:131` | Raw network reason throw karta hai | **Jaanch ke chhoda** — iska ek hi caller hai (`AIStudyTools.tsx:612`) jo `forViewer()` lagata hai, aur StudyContext bhi. Repo ke established pattern ke mutabik `@dev-text-gated-downstream` marker + reason de diya, pinned list me add kiya |

### Guard ka scope gap — asli wajah ye leaks kaise bache

`rawErrorRender.test.ts` sirf `src/components` + `src/context` scan karta tha, aur uska
walk sirf `.tsx` uthata tha. **`src/services` poora bahar tha** — isliye #123 aur #127
dono invisible the. Ye tab hi pakda gaya jab ek *unrelated* PR ne un files ko chhua
aur maine scan dobara chalaya.

Ab:
- `SCAN_DIRS` me `src/services` add, aur walk `.ts` bhi uthata hai.
- Service files ke liye rule alag hai: wahan koi JSX nahi hota, isliye "render site
  par sanitize" wala raasta exist hi nahi karta. Ek service ya to **capture site par**
  sanitize kare, ya `@dev-text-gated-downstream` marker rakhe (jiska reason likhna
  zaroori hai, aur jiski list `devTextHidden.test.tsx` me exact-match pinned hai —
  matlab koi file chup-chaap opt-out nahi kar sakti).
- **Mutation-verified**: `aiService` ka fix revert karne par naya test fail hua.

Empirical scan `src/services` par: 57 raw-error captures, 40 already gated/marked,
17 unmarked — unme se 12 `dataService.ts` me internal detection (`isRowLevelRejection`,
`parseMissingColumn`) ya `console.warn` the, aur 5 asli render-path (#123-127).

## 9. Kya NAHI chheda (jaan-boojh kar)

- **`console.warn/info` dev logs** (`main.tsx` ka LOCAL-mode warning, `storage.ts`,
  `firebaseClient.ts`) — console me jaate hain, screen par nahi. Deployer ke liye
  zaroori hain.
- **`/api/dev-login`, `/download`** — pehle se `!IS_PROD` gated the.
- **`isDemoUser()` / `mockData.ts` scoping logic** — demo mode pehle se OFF hai
  (`demoModeOff.test.tsx` guard karta hai); sirf uska *text* bacha hua tha, jo ab
  saaf hai.
- **Product copy jisme "diagnostic" shabd feature ka naam hai** — "AI Diagnostic",
  "Weakness Diagnostic", "exam-trap diagnostics", chemistry ka "diagnostic test
  distinctions". Ye dev text nahi; test ki allowlist me reason ke saath pinned.
- **`server/authDiagnostics.ts` / `server/googleLoginCheck.ts` ki Hindi fix
  steps** — ye *data* hai jo panel dikhata hai; panel hi ab gated hai.

---

## 10. Verify (sab kuch actually chala kar dekha)

```
npx tsc --noEmit                         → clean
npx vitest run                           → 75 files, 834 tests PASS  (baseline 69/775)
npm run build                            → vite + esbuild clean
NODE_ENV=production node dist/server.cjs
  curl /api/auth/diagnostics             → 404 ✅ (pehle 200 tha, tumhara Gmail leak karta tha)
  curl -H 'x-dev-key: wrong' …           → 404 ✅
  curl -H 'x-dev-key: <right>' …         → 200 ✅
  curl /api/chat/health                  → 404 ✅
  curl /api/auth/google-check            → 200 ✅ (public — par ab sirf routing half)
  curl /                                 → 200 ✅

# Naye stage ke live checks (production mode, bina Supabase/Firebase/AI key ke):
  POST /api/freeai/tts                   → {"error":"AI_SERVICE_UNAVAILABLE"}       (pehle FREEAI_API_KEY naam)
  POST /api/auth/phone-session           → "Phone sign-in is not available …"       (pehle ".env me set karo")
     + x-dev-key                         → wahi + detail:"FIREBASE_PROJECT_ID … is not set"
  POST /api/tests/:id/start              → "Tests are not available …"              (pehle SUPABASE_URL instructions)
  POST /api/ai/study-content             → "AI generation is not available …"       (pehle NVIDIA/GEMINI/FREEAI naam)
  GET  /api/auth/google-check            → detail:"" steps:[] prefer:null           (pehle poora Console walkthrough)
     + x-dev-key                         → detail + 4 steps wapas
  server log                             → [phone-session] / [public-tests] / [study-content] cause ke saath ✅
```
