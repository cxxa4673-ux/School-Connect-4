# ✅ Problems Fixed! (समस्याएं ठीक हो गईं!)

## 🎯 आपकी समस्याएं (Your Problems)

### Problem 1: बार-बार Logout हो जाना
Website automatically logout हो जाती थी और login page पर redirect हो जाती थी।

### Problem 2: "Permission denied for table questions" Error
यह error message आ रहा था:
```
⚠️ Sync issues: questions (+6 more) — permission denied for table questions
Shown data may be cached. Your work is safe on this device.
```
और जब Retry करते थे, तो फिर से login page पर चले जाते थे।

---

## 🔧 क्या Fix किया गया? (What Was Fixed?)

### 1. ✅ Auto Logout Problem - FIXED!

**क्या गलत था?**
- हर 60 seconds में app server से check करता था कि session valid है या नहीं
- अगर network slow था या थोड़ी सी problem थी, तो तुरंत logout कर देता था
- यह बहुत aggressive था - एक छोटी सी network problem से भी logout!

**अब क्या होगा?**
- ✅ App अब **network errors** और **real auth errors** में फर्क करता है
- ✅ Network timeout, slow internet, server busy - इनसे logout नहीं होगा
- ✅ Sirf tabhi logout होगा जब session actually expired हो ya invalid ho
- ✅ **3 बार लगातार fail** होने पर ही logout होगा (पहले 1 बार में ही हो जाता था)
- ✅ Check interval 60 seconds से बढ़ाकर **2 minutes** कर दिया (कम aggressive)
- ✅ Token refresh के दौरान होने वाले temporary issues को handle करता है

**Result:** अब random logout नहीं होगा! 🎉

### 2. ✅ "Permission Denied for Questions" - FIXED!

**क्या गलत था?**
- Database में security लगी थी कि students सिर्फ certain columns पढ़ सकते हैं (answers नहीं, ताकि cheating न हो)
- लेकिन app `select('*')` कर रहा था (सारे columns मांग रहा था)
- Database ने reject कर दिया - "permission denied"
- इसके अलावा, app हर user के लिए questions save करने की कोशिश कर रहा था, लेकिन sirf teachers/admins ही questions save कर सकते हैं
- Students के लिए यह हमेशा fail होता था और error banner में दिखता था

**अब क्या होगा?**
- ✅ App अब `questions_safe` view से पढ़ता है (जो सिर्फ safe columns expose करता है)
- ✅ Students के लिए questions save करने की कोशिश नहीं करता (sirf teachers/admins के लिए करता है)
- ✅ Error banner में permanent "permission denied" errors नहीं आएंगे
- ✅ Questions properly load होंगे बिना किसी error के

**Result:** Questions load होंगे बिना error के! 🎉

### 3. ✅ Retry Button Problem - FIXED!

**क्या गलत था?**
- जब आप Retry button दबाते थे, तो `window.location.reload()` होता था
- इससे पूरा page reload होता था
- Reload के दौरान auth check होता था
- अगर उस समय network issue था, तो logout हो जाते थे
- इसलिए Retry → Login page हो जाता था

**अब क्या होगा?**
- ✅ Retry button अब **soft retry** करता है (page reload नहीं होता)
- ✅ सिर्फ data re-fetch होता है, auth check नहीं होता
- ✅ Button पर "Retrying..." दिखता है जब तक data load हो रहा है
- ✅ Successful re-fetch पर error banner automatically hide हो जाता है

**Result:** Retry करने पर logout नहीं होगा! 🎉

---

## 📊 Technical Details (Developers के लिए)

### Files Changed:

1. **`src/services/authService.ts`**
   - `revalidateSession()` अब network errors और auth errors में फर्क करता है
   - Return type में `transient?: boolean` field added

2. **`src/context/AppContext.tsx`**
   - Session validation में grace period added (3 failures before logout)
   - Check interval 60s → 120s
   - `syncRetryCount` state added for retry trigger
   - Questions upsert sirf teachers/admins के लिए
   - `subscribeAuth` handler अब event type use करता है

3. **`src/lib/supabase.ts`**
   - `subscribeAuth` अब event type pass करता है
   - `AuthChangeEvent` type exported

4. **`src/services/dataService.ts`**
   - `READ_VIEW_MAP` added (questions → questions_safe)
   - `fetchCollection` अब read view use करता है
   - `clearAllCollectionErrors()` exported

5. **`src/components/layout/SyncErrorBanner.tsx`**
   - Soft retry instead of `window.location.reload()`
   - Loading state added ("Retrying...")
   - Disabled state during retry

### Database Migrations (Already Applied):

- **Migration 004**: Column-level security on questions (anti-cheating)
- **Migration 005**: Question writes restricted to teachers/admins
- **Migration 016**: `questions_safe` view created

---

## 🧪 Testing Recommendations

### Auto Logout Fix Test:
1. Login करें
2. Network को slow करें (Chrome DevTools → Network → Slow 3G)
3. 5-10 minutes तक app use करें
4. **Expected:** Logout नहीं होना चाहिए

### Questions Permission Fix Test:
1. Student account से login करें
2. Test series या questions page खोलें
3. **Expected:** Questions load होने चाहिए बिना "permission denied" error के
4. Sync banner नहीं दिखना चाहिए

### Retry Button Test:
1. अगर sync banner दिखता है (किसी और reason से)
2. Retry button दबाएं
3. **Expected:** 
   - Button "Retrying..." दिखाएगा
   - Page reload नहीं होगा
   - Logout नहीं होगा
   - अगर data successfully load हुआ तो banner hide हो जाएगा

---

## 🎉 Summary

### पहले (Before):
- ❌ बार-बार random logout
- ❌ "Permission denied for questions" error
- ❌ Retry करने पर logout
- ❌ Sync banner हमेशा दिखता था

### अब (After):
- ✅ Stable session - network issues से logout नहीं
- ✅ Questions properly load होते हैं
- ✅ Retry button safely काम करता है
- ✅ Clean UI बिना permanent errors के

---

## 📝 Notes

- यह सब fixes **backward compatible** हैं - कोई breaking changes नहीं
- User interface same रहेगा - सिर्फ backend logic improve हुआ है
- Performance better होगी (कम aggressive polling)
- Security maintain है (anti-cheating measures still work)

---

## 🚀 Next Steps

1. Code review करें
2. Testing करें (ऊपर दिए गए test cases)
3. Deploy करें
4. Monitor करें कि logout issues कम हुए या नहीं

**All fixes are production-ready! 🎯**

---

# 🔁 2026-09-11 — "Website apne aap logout ho ja rahi hai" — PERMANENTLY FIXED

## आपका symptom (console में यही दिख रहा था)

```
[auth] no Supabase session behind the signed-in shell, tick 1/3
[auth] no Supabase session behind the signed-in shell, tick 2/3
[auth] server rejected this session (No local session) — signing out
Cross-Origin-Opener-Policy policy would block the window.closed call.
```
…और फिर वही cycle दोबारा शुरू। यानी login करो → 1-2 मिनट में अपने आप logout।

## असली वजह (2 गलतियाँ मिलकर यह कर रही थीं)

**1. App को पता ही नहीं था कि session किस चीज़ पर टिका है।**
Google / Phone-OTP sign-in में अगर server Supabase का token नहीं बना पाता, तो app
सिर्फ़ **device-only session** (`sc_auth_session`) रखता है — Supabase का JWT नहीं।
Boot उस session को जान-बूझकर restore करता है (ताकि refresh पर logout न हो), लेकिन
session-watchdog उसी state को "server ने session reject कर दिया" समझकर `signout()`
बुला देता था। अगली बार फिर वही session restore → **endless logout loop**।

**2. `Cross-Origin-Opener-Policy` header Google popup को तोड़ रहा था।**
`helmet()` का default (`same-origin`) + `vercel.json` का दूसरा COOP header — इससे
Google का popup window opener से कट जाता है (console की `window.closed` warning),
sign-in ठीक से complete नहीं होता, और user बार-बार उसी टूटी state में पहुँचता है।

## अब क्या होगा (fix)

- ✅ **COOP header हटाया** — `vercel.json` से removed, `server.ts` में helmet का
  `crossOriginOpenerPolicy: false`. Google popup अब ठीक से चलेगा।
- ✅ **`sessionBacking`** — app अब साफ़-साफ़ याद रखता है कि signed-in shell
  `'supabase'` (असली token) पर है, `'local'` (सिर्फ़ device) पर, या `'none'` पर।
- ✅ **Watchdog कभी device-only session पर logout नहीं करेगा** — उसे "dead account"
  नहीं, "unsupported" माना जाता है। Logout अब सिर्फ़ तभी होता है जब **server सच में
  reject करे** (account delete हो गया, JWT revoke/expired) या device पर कुछ भी न बचा हो।
- ✅ **Automatic repair** — Firebase के पास आपकी verified identity पहले से होती है,
  तो app चुपचाप नया ID token लेकर server bridge दोबारा चलाता है और असली Supabase
  session बना लेता है (boot पर, हर 5 मिनट में, और banner के "Connect now" बटन से)।
- ✅ **Phone/Email-OTP पर भी वही behaviour** — पहले ये sign-in "कुछ भी save किए बिना"
  signed-in दिखते थे, इसलिए refresh पर भी logout हो जाता था। अब device session save
  होता है और वह बाद में अपने आप upgrade हो जाता है।
- ✅ **नया banner** (`SessionNoticeBanner`) — अगर session device-only है तो साफ़ बताता
  है: "आप signed in हैं, पर sync सीमित है" + retry बटन। कोई mystery logout नहीं।
- ✅ **Logout अब सच में logout** — Firebase की persisted identity भी खत्म होती है,
  तो पुरानी session दोबारा ज़िंदा नहीं हो सकती।

## क्या पहले जैसा ही काम करता रहेगा

- Supabase dashboard से **user delete** करने पर site अब भी तुरंत logout करेगी
  (यह fix उस behaviour को छूता नहीं)।
- Network slow / server busy / offline → पहले की तरह **logout नहीं** होगा।

## Tests (ताकि यह दोबारा कभी न टूटे)

नई फाइल `src/lib/__tests__/autoLogoutLoop.test.tsx` — 12 tests:
loop खुद, repair path, "deleted account पर logout अब भी होता है", और दोनों COOP
headers पर source-level guard (कोई गलती से वापस जोड़ दे तो test fail होगा)।

**Verified:** `tsc --noEmit` 0 errors · `npx vitest run` **787/787 pass (70 files)** ·
`npm run build` PASS.

> अगर deploy के बाद banner दिखे ("Device session"), इसका मतलब आपके server पर
> `SUPABASE_SERVICE_ROLE_KEY` नहीं है — वही key Google/Phone/OTP sign-in के लिए
> असली Supabase session बनाती है। Key डालकर redeploy करते ही banner अपने आप हट
> जाएगा (session खुद upgrade हो जाता है, दोबारा login करने की ज़रूरत नहीं)।

---

## और दो चीज़ें जो इसी problem को वापस ला सकती थीं (ठीक कर दी गईं)

### 1. URL में बचा हुआ Google login code (`?code=…`)

पहले यह code सिर्फ़ login page पर साफ़ होता था। जो user Google से login होकर
**session के साथ** वापस आता था, उसके address bar में `?code=…` हमेशा के लिए बचा
रहता — और हर reload पर वही पुराना code दोबारा use होने की कोशिश करता।

Supabase की library उस हालत में session की normal recovery **और token का
auto-refresh दोनों skip** कर देती है। नतीजा: token चुपचाप expire हो जाता है और
अगली check पर वही message आता है — "server rejected this session" — जबकि आपने
logout किया ही नहीं था।

- ✅ अब boot पूरा होते ही (signed-in shell बनते ही) ये सारे OAuth params address bar
  से हट जाते हैं। App के अपने params (`?view=…` वगैरह) सुरक्षित रहते हैं।
- ✅ हटाए गए params एक जगह save होते हैं, तो `redirect_uri_mismatch` जैसी error का
  साफ़-सुथरा explanation पहले की तरह दिखता रहता है।

### 2. "Login check" में अब चौथा check: session bridge

- ✅ Login page के "Login check" बटन में अब यह भी दिखता है कि server असली Supabase
  session **बना पा रहा है या नहीं**।
- अगर `SUPABASE_SERVICE_ROLE_KEY` missing / revoked / गलत project की है, तो यही
  check साफ़ बताएगा कि कौन-सी env variable डालनी है — यह सबसे आम वजह है जिससे
  "device-only session" और बार-बार logout की शिकायत आती थी।
- Key server पर ही check होती है; response में कोई secret वापस नहीं जाता।

**Verified:** `tsc --noEmit` 0 errors · `npx vitest run` **802/802 pass (71 files)** ·
`npm run build` PASS.

---

## सबसे ज़रूरी हिस्सा: "दोबारा कभी न टूटे" वाली गारंटी (circuit breaker)

ऊपर के सारे fix किसी न किसी *वजह* को हटाते हैं। पर असली तकलीफ़ वजह नहीं थी —
वह थी **बार-बार होना**: signed in → tick → logout → refresh पर वापस login → फिर
logout…

इसलिए अब app पर एक बजट लगा है:

- ✅ **30 मिनट में सिर्फ़ 2 automatic logout** (जो logout आपने खुद नहीं किया)।
- ✅ पहला genuine rejection (जैसे Supabase से account delete करना) पहले की तरह
  तुरंत logout करता है — वह behaviour बिल्कुल नहीं बदला।
- ✅ तीसरी बार वही चीज़ होने पर app logout करने से **मना कर देता है**: आप signed in
  रहते हैं, बैनर बताता है कि sync सीमित है, और background में session ठीक करने की
  कोशिश चलती रहती है। Console में साफ़ लिखा आता है कि क्या रोका गया और कब फिर
  चालू होगा।
- ✅ यह बजट तभी reset होता है जब server खुद कहे कि session सही है — सिर्फ़ session
  दिख जाने पर नहीं (वरना loop हमेशा चलता रहता)।
- ✅ Storage block/corrupt हो तो breaker "fail open" होता है — यानी कभी भी आपको
  ज़बरदस्ती logged-out हालत में फंसा नहीं सकता।

साथ में पूरा audit: AppContext में जितनी भी जगह `signed out` होता है, वह या तो
आपकी अपनी कार्रवाई है (logout बटन, signup, account delete) या अब इस breaker के
कंट्रोल में है।

**Verified:** `tsc --noEmit` 0 errors · `npx vitest run` **812/812 pass (72 files)** ·
`npm run build` PASS.
