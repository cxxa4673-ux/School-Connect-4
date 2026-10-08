# Google Login — `Error 400: redirect_uri_mismatch` (verified fix)

> Screen: **"Access blocked: This app's request is invalid"** → `Error 400: redirect_uri_mismatch`
> Live site: `https://school-connect-4-bvtv.vercel.app`
> Checked: 2026-09-06, by asking Google directly (not by guessing).

---

## 1. Asli problem kya hai (verify kiya gaya, guess nahi)

Ye error **Google ke page par** aata hai — isliye app isko kabhi catch nahi kar
sakti, aur purana code sirf "Google sign-in did not complete" dikha sakta tha.

Isliye server se wahi request bhej kar Google ka jawab padha gaya. Result:

| Route | Redirect URI jo Google ko chahiye | Google ka jawab |
|---|---|---|
| **Firebase popup** ← *live site yahi use karti hai* | `https://school-connect-4-8e187.firebaseapp.com/__/auth/handler` | ❌ **redirect_uri_mismatch** |
| Supabase OAuth | `https://igntipwjfzrcyvzikjql.supabase.co/auth/v1/callback` | ✅ allowed |
| (direct app URL) | `https://school-connect-4-bvtv.vercel.app/` | ❌ redirect_uri_mismatch |

OAuth client jo Google ne reject kiya:
`393213791581-lcdrndrprrrtfecv75iq6kvet4q0r6gp.apps.googleusercontent.com`

Aur Firebase ke authorized domains ** sahi hain** (ye problem nahi hai):
`school-connect-4-8e187.firebaseapp.com`, `school-connect-4-8e187.web.app`,
`school-connect-4-bvtv.vercel.app` ✅

**Matlab:** live build me Supabase configured hi nahi hai (isliye button seedha
Firebase popup kholta hai), aur Firebase jo OAuth client use kar raha hai usme
`__/auth/handler` redirect URI missing hai. Pichhli baar jo guidance mili thi
("Supabase callback add karo") wo **doosre route** ke liye thi — isliye fix
hone ke baad bhi error wahi raha. Supabase callback ab already added hai ✅.

---

## 2. Fix — Option A (sabse aasan, 2 minute, recommended)

1. Kholo: <https://console.cloud.google.com/apis/credentials>
2. OAuth 2.0 Client IDs me ye client kholo:
   `393213791581-lcdrndrprrrtfecv75iq6kvet4q0r6gp.apps.googleusercontent.com`
3. **Authorized redirect URIs** → `+ ADD URI` → ye EXACTLY paste karo:

   ```
   https://school-connect-4-8e187.firebaseapp.com/__/auth/handler
   ```

4. **Authorized JavaScript origins** me ye hone chahiye (jo nahi hai wo add karo):

   ```
   https://school-connect-4-bvtv.vercel.app
   https://school-connect-4-8e187.firebaseapp.com
   http://localhost:3000
   ```

5. **SAVE** → 5 minute wait karo (Google propagate hone me time lagta hai)
6. Site par "Continue with Google" dabao → Firebase popup khulega → account chuno → dashboard ✅

> Koi redeploy zaroori nahi — ye sirf Google Cloud Console ka change hai.

### Verify kaise karein (3 tareeke)

- **App ke andar:** login card par **"Google login check karo"** link → server
  Google se pooch kar batata hai kaun sa route ✅ / ❌ hai, aur exact URL copy
  button ke saath.
- **Browser se:** `https://school-connect-4-bvtv.vercel.app/api/auth/google-check`
  kholo → JSON me `verdict: "ok"` dikhna chahiye (`?refresh=1` se fresh check).
- Fix ke baad `routes[].verdict` = `ok` aur `addRedirectUris` = `[]` hona chahiye.

---

## 3. Fix — Option B (Supabase route, real DB sessions ke liye)

Supabase callback URL **already whitelisted hai**, isliye ye route bina kisi
Google Console change ke chal sakta hai — bas Supabase wire karna hai:

1. Vercel → Settings → Environment Variables:

   ```env
   VITE_SUPABASE_URL=https://igntipwjfzrcyvzikjql.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon/public key>
   SUPABASE_URL=https://igntipwjfzrcyvzikjql.supabase.co
   SUPABASE_ANON_KEY=<anon/public key>
   ```

2. Supabase Dashboard → Authentication → Providers → **Google** → Enable, aur
   **wahi** Client ID + Secret paste karo jo upar naam se hai
   (`393213791581-lcdrn…`) — warna Google phir mismatch dega.
3. Supabase → Authentication → URL Configuration → Site URL +
   Redirect URLs me `https://school-connect-4-bvtv.vercel.app` (aur `/**`).
4. **Redeploy** (env change ke bina redeploy kaam nahi karta).

Fayda: Supabase redirect se normal Supabase session milta hai. Firebase backup
bhi server-verified Google token ko Supabase session me exchange karta hai jab
bridge configured ho; bridge unavailable ho to device-session fallback hai.

Is build me jab Supabase Google provider configured/healthy ho, button pehle
Supabase ka top-level redirect use karta hai; Firebase route backup hai agar
Supabase absent ya rejected ho. Isliye Supabase callback sahi set karke redeploy
karna preferred route ko seedha chalu rakhta hai. Firebase route bhi configured
rakhna useful backup hai.

---

## 4. Code me kya badla (is branch par)

| File | Change |
|---|---|
| `src/server/googleLoginCheck.ts` | **Naya.** Server Google se poochta hai ki kaun sa redirect URI accept ho raha hai (dono routes), aur rejected URL `authError` blob se decode karke exact bataata hai. |
| `server.ts` | **Naya endpoint** `GET /api/auth/google-check` (5 min cache, rate-limited, `?refresh=1`). |
| `src/lib/googleCheckTypes.ts` | Report ka shared contract + `preferredGoogleRoute()` (pure, tested). |
| `src/lib/googleLoginCheck.ts` | Browser side: cached verdict, prefetch, aur "Google ne is route ko reject kiya tha" memory (redirect ke across). |
| `src/services/authService.ts` | `signInWithGoogle()` verified Supabase redirect ko pehle use karta hai; cached check Supabase ko broken bataye to Firebase backup chunta hai. Supabase start/callback failure Firebase par ek baar continue karta hai; known-broken route repeat nahi hota. Popup errors ko cancel bolne ke bajay route-check ke saath classify karta hai. |
| `src/lib/oauthErrors.ts` | `getExpectedFirebaseRedirectUri()`, `googleRedirectUriChecklist()`, `googleOriginChecklist()` — dono routes ke URLs, config se derived (hardcoded domain hataaya). |
| `src/components/auth/GoogleLoginDoctor.tsx` | **Naya.** Login card par chhota "Google login check karo" panel: ✅/❌ verdict, copy buttons, console link. Block hone par khud khul jata hai. |
| `AuthCard.tsx` / `LoginPage.tsx` | Mismatch UI ab **dono** URLs dikhata hai (pehle sirf Supabase wala), aur origins runtime se aate hain. |

Tests: `src/lib/__tests__/googleLoginCheck.test.ts` (server logic),
`googleRouteAdvice.test.ts` (browser cache/advice),
`googleLoginDoctor.test.tsx` (UI), plus `googleFallback.test.ts` me naye routing
cases. Poora suite: **388 passed**.

### Naya optional env var

```env
# Firebase ka OAuth client id (Google Cloud → Credentials se copy).
# Iske bina doctor Firebase route ko sirf "unknown" bol sakta hai,
# kyunki Firebase ka popup page client id JS se laata hai (plain HTTP se nahi dikhta).
GOOGLE_OAUTH_CLIENT_ID=393213791581-lcdrndrprrrtfecv75iq6kvet4q0r6gp.apps.googleusercontent.com
```

---

## 5. Kyunki ye dobara hua tha — root cause ka summary

1. Pichhla fix (`signInWithGoogle` me Firebase-first) **push hi nahi hua tha** —
   wo commit local sandbox me reh gaya, isliye live site par kabhi pahuncha nahi.
2. Live site Supabase-less build hai, isliye button Firebase popup kholta hai —
   aur guidance hamesha Supabase callback URL dikha rahi thi (galat route).
3. Google ka error apne domain par aata hai: app wapas nahi bula sakti, isliye
   koi bhi client-side fallback kabhi trigger nahi hota.

Teeno ab handle hain: route selection server verdict se hoti hai, dono routes ke
URLs dikhte hain, aur `/api/auth/google-check` se koi bhi (ya main) remote se
verify kar sakta hai ki fix laga ya nahi.

---

## Status note — 2026-09-08

Untouched on that date — no Google-auth changes. The `redirect_uri_mismatch` fix
documented above was the current procedure then.

## Current routing note — 2026-10-08

The older live-site observations above describe the deployment at the time they
were checked. Current code makes Google sign-in more resilient:

- When the preflight confirms both routes, the app prefers Supabase's top-level
  redirect (no popup); Firebase is the automatic backup.
- If only one route is healthy, it uses that route. A route Google has rejected
  is not retried while the other route is available.
- If preflight is still loading or unavailable, Supabase is the default when
  configured; Firebase remains the fallback if Supabase cannot start.
- A Supabase callback/configuration failure continues the same Google attempt
  through Firebase once. User cancellation is not retried. No OTP is used as a
  Google-login workaround.

This is application-side fallback logic, not a substitute for correct Google,
Supabase, Firebase and deployment settings. The deployed site must be redeployed
to receive the updated route preference, and provider credentials/callbacks must
still be valid.
