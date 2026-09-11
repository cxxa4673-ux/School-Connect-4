# Supabase me user delete karne ke baad site logout kyun nahi hoti thi

**Status:** FIXED — `src/context/AppContext.tsx` + `src/services/authService.ts`
**Verify:** `npx tsc --noEmit` clean · `npx vitest run` → 610/610 pass (54 files) · `npm run build` pass

---

## 1. Aapne kya kiya

1. Site pe account banaya → login hua
2. Supabase Dashboard → Authentication → Users → apna user (Gmail wala) delete kar diya
3. Site pe wapas aake **refresh** kiya
4. Site abhi bhi **logged in** dikha rahi thi

Aapko laga "session khatam ho gaya to logout hona chahiye". Ye bilkul sahi expectation hai — lekin code aisa bana tha ki ye kabhi ho hi nahi sakta tha. Neeche exact reason hai, har point maine installed SDK aur migrations me check karke likha hai.

---

## 2. Root cause (4 problems, ek ke baad ek)

### Problem 1 — `getSession()` server se poochta hi nahi, sirf localStorage padhta hai

App refresh pe ye line chalati thi (`src/context/AppContext.tsx`, boot effect):

```ts
const { data } = await supabase.auth.getSession();
```

Lagta hai "server se session check kar raha hai". **Nahi karta.**
Maine installed SDK (`@supabase/auth-js` **2.112.4**) ka actual source padha —
`node_modules/@supabase/auth-js/dist/main/GoTrueClient.js`, function `__loadSession()` (line 2506):

```js
const maybeSession = await getItemAsync(this.storage, this.storageKey);  // localStorage read
...
const hasExpired = currentSession.expires_at
    ? currentSession.expires_at * 1000 - Date.now() < EXPIRY_MARGIN_MS
    : false;
if (!hasExpired) {
    return { data: { session: currentSession }, error: null };   // ← wapas, koi network call NAHI
}
```

Matlab: jab tak JWT ki `expires_at` future me hai (default **1 ghanta**), `getSession()` bina internet touch kiye browser ka purana session wapas de deta hai.

**Aapne Supabase me user delete kiya — lekin aapke browser ka localStorage nahi badla.** JWT abhi bhi cryptographically valid hai (signature project ke JWT secret se bana hai). Isliye refresh pe app turant "logged in" ho jaati thi.

> Iska matlab ye **Supabase ka behaviour nahi hai jo galat ho** — JWT self-validating hota hai by design. Client ko khud server se poochna padta hai. App ye nahi kar rahi thi.

### Problem 2 — `onAuthStateChange` kabhi fire hi nahi hota account deletion pe

App ka doosra bharosa `subscribeAuth()` / `onAuthStateChange` tha. Ye event tab fire hota hai jab **supabase-js khud** session remove karta hai. Dashboard se user delete karne par browser me kuch nahi hota, isliye `SIGNED_OUT` event kabhi aata hi nahi. Ye code ke purane comment me bhi likha tha, par uska solution adhoora tha.

### Problem 3 — Jo ek server-check tha, wo **kabhi complete hi nahi ho sakta tha**

Ye sabse important bug hai. App me ek polling thi (`AppContext.tsx`, purani line ~1755):

```ts
let consecutiveFailures = 0;
const MAX_FAILURES_BEFORE_LOGOUT = 3;
...
consecutiveFailures++;
if (consecutiveFailures < 3) return;   // 3 baar fail hone par hi logout
...
const id = setInterval(check, 120_000); // har 2 minute me
```

Do fatal flaws:

- **Timing:** pehla check 5 second baad, phir har 2 minute. Logout ke liye 3 consecutive failures chahiye → **minimum 4 minute 5 second** ek hi page pe bina refresh kiye baithna padta.
- **Counter har refresh pe zero:** `consecutiveFailures` ek `useEffect` ke andar ka local variable tha. Page refresh = component remount = variable wapas `0`.

**Aur aap test karne ke liye baar-baar refresh kar rahe the — jo counter ko har baar reset kar deta tha.** Isliye aap kabhi bhi 3 strikes tak pahunch hi nahi sakte the. Refresh karte raho, logged in dikhta rahega. Yehi aapka exact symptom hai.

Maine ise prove bhi kiya — reproduction test me boot ke dauraan `revalidateSession` **0 baar** call hua tha:

```
AssertionError: expected 0 to be greater than or equal to 2
```

### Problem 4 — App delete kiya hua profile row **dobara bana deti thi**

Ye sabse serious hai. JWT valid tha, isliye PostgREST usko accept kar raha tha. Boot pe app `ensureProfile()` chalati hai (`src/services/authService.ts:1335`) jo:

1. `get_my_profile()` RPC call karti hai → row delete ho chuki hai → `null`
2. Row missing dekh kar **nayi row INSERT kar deti hai**

Aur RLS isko rok nahi paati, kyunki `supabase/migrations/017_database_linter_performance_fixes.sql:47`:

```sql
CREATE POLICY "profile_insert_own" ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = (select auth.uid())::text);
```

`auth.uid()` JWT ke claim se aata hai — aur JWT abhi valid tha. To **aapka deleted account database me khud ko dobara bana leta tha.** Dashboard me delete karne ka koi matlab hi nahi bacha tha.

---

## 3. Fix kya kiya

### A) Boot pe server se confirm karo, phir hi trust karo

`AppContext.tsx` me naya `confirmSessionIsDead()` helper. Ye `revalidateSession()` ke through `supabase.auth.getUser()` chalata hai — **yahi ek call hai jo actually server se poochti hai.**

Boot effect ab hydrate karne se **pehle** ye check karta hai:

```ts
const authUser = data.session?.user;
if (authUser) {
  const verdict = await confirmSessionIsDead();
  if (verdict.dead) {
    await hardSignOutDeadSession(verdict.reason);   // → login page
    return;
  }
  const profile = await ensureProfile(...);          // ab deleted account yahan tak pahunchta hi nahi
}
```

Isse Problem 1, 3 aur 4 — teeno ek saath solve ho gaye.

### B) Live tab ke liye bhi wahi gate

`subscribeAuth` ke `hydrateSupabaseSession()` me bhi wahi gate laga diya, taaki `INITIAL_SESSION` / `TOKEN_REFRESHED` / `USER_UPDATED` par deleted account wapas zinda na ho.

### C) Purana 3-strike counter hataya

Uski jagah `confirmSessionIsDead()` khud grace period hai: **2 consecutive server rejections** (~400ms apart) tabhi `dead` maanta hai. Counter ab closure me nahi hai, isliye refresh se reset nahi hota.

Important: **network failure kabhi "dead" nahi count hoti.** Ye distinction hi pehle wale "baar baar logout ho jaata hai" bug ki wajah thi, isliye ise preserve kiya hai.

### D) Tab wapas focus karne par turant check

Aapka flow hai: Supabase tab pe jao → delete karo → app tab pe wapas aao. Iske liye `visibilitychange` + `focus` listener add kiya. Ab 2 minute ka intezaar nahi.

### E) `revalidateSession()` ki error detection theek ki

Ye subtle bug tha. GoTrue deleted user ke liye ye jawab deta hai:

> `403` — **"User from sub claim in JWT does not exist"** (code `user_deleted`)

Purana regex tha:

```ts
/invalid.*(token|claim|jwt|session)|user.*not found|session.*expired|.../i.test(msg)
```

Is message me na "invalid" hai na "not found" — **regex match hi nahi karta tha.** Sirf `status === 403` ki wajah se pakda jaata tha. Ab explicit handling hai:

```ts
const DEFINITIVE_CODES = ['user_deleted','user_not_found','session_not_found',
                          'session_expired','refresh_token_not_found','bad_jwt','invalid_jwt'];
const definitive =
  status === 401 || status === 403 ||
  DEFINITIVE_CODES.includes(code) ||
  /user.*(deleted|not found|does not exist|is banned)|.../.test(msg);
```

`500` / `429` / network error abhi bhi `transient: true` dete hain → logout nahi.

### F) Stale JWT storage se saaf hota hai

`hardSignOutDeadSession()` me `signout()` + `clearSession()` dono. Maine SDK me verify kiya ki `auth.signOut()` GoTrue ke `"User from sub claim in JWT does not exist"` (403) par bhi local `sb-*-auth-token` clear karta hai — `_signOut` 401/403/404 ko "already gone" maanta hai (`GoTrueClient.js:3431`). Warna next refresh pe user wapas login ho jaata.

---

## 4. Ab behaviour kya hoga

| Scenario | Pehle | Ab |
|---|---|---|
| Supabase me user delete → refresh | Logged in (hamesha) | **~0.5s me logout** |
| Deleted profile row dobara banna | Haan, khud ban jaati thi | **Nahi hota** |
| Supabase me delete → app tab pe wapas | 2 min ya kabhi nahi | **Turant check** |
| Internet chala gaya / 500 error | Kabhi kabhi logout | **Logout nahi hota** (transient) |
| Normal refresh with valid session | Logged in | **Logged in** (no change) |

---

## 5. Verification

Do naye test files, jo pehle wale behaviour pe **fail** hote the:

**`src/lib/__tests__/deletedAccountLogout.test.tsx`** (6 tests) — poore AppContext ko jsdom me render karke:
- refresh pe deleted account logout hota hai ✓
- deleted profile row dobara nahi banti (`ensureProfile` call hi nahi hota) ✓
- healthy session logged in rehta hai (false logout nahi) ✓
- network failure par logout nahi hota ✓
- sirf 1 of 2 checks reject kare to logout nahi ✓
- live tab me baad wala auth event deleted account ko revive nahi karta ✓

**`src/lib/__tests__/deletedAccountRevalidation.test.ts`** (11 tests) — real `revalidateSession()` function pe:
- GoTrue ka 403 "does not exist" detect hota hai ✓
- 500 / 429 transient maane jaate hain, logout nahi ✓
- "no local session" verdict alag flag hota hai ✓

Fix se pehle: **4/6 fail** (`revalidateSession` boot pe 0 baar call hua).
Fix ke baad:

```
$ npx tsc --noEmit
TSC: clean

$ npx vitest run
 Test Files  54 passed (54)
      Tests  610 passed (610)      ← pehle 593 the, 17 naye add hue

$ npm run build
✓ built in 10.29s
BUILD_EXIT=0
```

Dev server (`npm run dev`) bhi start karke check kiya — `http://0.0.0.0:3000` pe HTTP 200, koi runtime error nahi, aur served transform me naya code (`confirmSessionIsDead`, `user_deleted`) maujood hai.

---

## 6. Ek cheez jo maine jaan-boojh kar NAHI badli

Ek side-path hai: Firebase Google sign-in jab server bridge fail hota hai (`503`), tab app sirf `sc_auth_session` me ek `mode:'local'` session likhti hai — bina Supabase token ke. Aisi session ka server pe kuch hota hi nahi, isliye "No local session" verdict aata hai.

Is path ke liye maine purana **3-tick patience** preserve kiya (`noLocalSession` flag ke through), taaki main sirf wahi behaviour badlu jo aapne report kiya tha. Agar aap chahte ho ki aisi broken-fallback sessions turant logout ho jaayein, bata dena — ek line ka change hai.

---

## 7. Deploy ke baad test kaise karein

1. Naya build deploy karo
2. Ek test account banao, login karo
3. Supabase Dashboard → Authentication → Users → us user ko delete karo
4. Site pe refresh karo
5. **~0.5 second me login page aana chahiye**
6. Browser console me ye line dikhegi:
   `[auth] server rejected this session (User from sub claim in JWT does not exist) — signing out`
7. Confirm karo ki `public.profiles` me us user ki row wapas **nahi** aayi
