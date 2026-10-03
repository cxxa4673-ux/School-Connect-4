# Fix: Admin ka Question Bank / Test Composer khali dikhna (account delete ke baad)

**Report (2026-10):** "Maine wo Gmail account delete kar diya tha jiske paas admin access tha,
phir usi Gmail se dobara account banaya aur admin access mil bhi gaya — lekin Question Bank aur
Test Composer dono khali dikh rahe hain. Admin ko to sab dikhna chahiye, chahe main account delete
karun ya Gmail change karun."

## Asli wajah (root cause)

Bank filter ya permission ka issue nahi tha — **rows database se delete ho chuke the.**

`DELETE /api/auth/account` har us row ko "personal property" maan kar **hard delete** karta tha
jiska `author_id` us account ka uid ho:

```ts
await wipe('tests', 'author_id', 'tests');
await wipe('questions', 'author_id', 'questions');
await wipe('questions', 'teacher_id', 'questionsByTeacher');
await wipe('marketplace_items', 'author_id', 'marketplaceItems');
```

Platform ka question bank, official tests aur official notes **admin account ke naam se hi** likhe
jate hain (`src/server/platformContent.ts` me `author_id: uid`). Matlab: admin ne apna personal
account delete kiya → poore deployment ka content delete ho gaya — har student ke liye, aur har
future admin ke liye bhi. Ye `deleted_at` wala soft delete bhi nahi tha, isliye restore ka koi
rasta nahi bacha.

Naya Gmail account = naya `auth uid`. Lekin wo bhi koi farq nahi padta tha, kyunki bank list route
author-wise filter karta hi nahi — rows the hi nahi.

## Fix

### 1. Platform content ab kisi Gmail ki property nahi hai

`src/lib/platformContentOwnership.ts` ek stable sentinel owner deta hai:
`PLATFORM_CONTENT_OWNER_ID = 'platform'`.

Account delete hone par, **wipe chalne se pehle**, platform content us sentinel ko transfer
(handover) ho jata hai:

- hamesha: console ke apne banaye rows — `questions.id LIKE 'q_pf_%'`, `tests.id LIKE 'test_pf_%'`
  ya `tests.author_name = 'School-Connect Official'`, `marketplace_items.id LIKE 'res_pf_%'` /
  `is_official = true`;
- agar delete hone wala account platform admin hai: us account ka authored **sab kuch** in teen
  tables me (bulk imports, installed question banks, official material).

Handover `UPDATE` hai, `DELETE` nahi — rows bachi rehti hain, `author_id` me personal uid ki jagah
`platform` aa jata hai (ye anonymisation bhi hai). Uske baad jo `wipe()` chalte hain wo sirf
`author_id = uid` dhoondhte hain, isliye platform content ko chhoo hi nahi sakte.

Normal teacher/student ka apna content pehle ki tarah delete hota hai. Personal data (attempts,
goals, messages, profile, auth user) bilkul pehle jaisa delete hota hai.

### 2. Inherited rows har current admin ke liye manageable

`canPlatformAdminManage()` ab `platform`-owned rows ko "aapka hi content" maanta hai — edit/withdraw
ke liye "ye kisi aur admin ka hai" wali confirmation nahi aati (koi dusra admin hai hi nahi, sirf
deployment hai). UI me aise rows pe **PLATFORM** badge dikhta hai (pehle galat tarike se
"DUSRE ADMIN KA" dikhta tha).

### 3. Khali screen ab apni wajah khud batati hai

`GET /api/platform-content/bank-health` seedha table se raw counts deta hai:
`total / live / withdrawn / mine / platformOwned / others / officialTests`.

Question Bank aur Test Composer ka empty state (`BankHealthNotice`) in char halaton ko alag-alag
dikhata hai:

| Halat | Screen kya kehti hai |
|---|---|
| table me 0 rows | "Database me 0 questions hain — ye filter ka issue nahi hai" |
| sab rows withdrawn | "Sab N questions withdrawn hain" + **Restore** button |
| live rows hain par filter chhupa raha hai | "Bank me N questions hain — filters inhe chhupa rahe hain" |
| read fail | pehle se maujood red alert (count "unknown") |

### 4. Jo content pehle se "dead" account ke naam par pada hai

Agar kisi deploy par admin account pehle hi delete ho chuka hai (ya wipe aadha chala tha), to bachi
hui rows ek aise uid ko point karti hain jiska koi account nahi. Wo dikhti to hain, lekin console
unhe "DUSRE ADMIN KA" kehta tha aur har edit se pehle confirmation maangta tha — ek aise account ki
taraf se jo exist hi nahi karta.

- `GET …/bank-health` ab `orphaned` aur `orphanAuthors` bhi deta hai.
- Question Bank ke upar ek strip aati hai: *"N questions ka author account ab maujood nahi hai"* +
  **"Platform ke naam karein"** button.
- `POST /api/platform-content/reclaim-orphans` sirf unhi rows ko chhuta hai jinka `author_id` kisi
  profile se match nahi karta: saare bank questions, aur tests/material me sirf official wale. Kisi
  zinda admin ka content kabhi re-own nahi hota.

### 5. Withdraw ab sach me reversible hai

`POST /api/platform-content/questions/restore` (`scope: 'mine' | 'all'`) `deleted_at` ko `null`
karta hai. Withdraw hamesha soft delete tha, lekin usko wapas lane ka koi UI/route nahi tha.

## Pehle se delete ho chuke data ka kya?

Purane rows **hard delete** hue the, isliye code se wapas nahi aa sakte. Do hi raaste hain:

1. Supabase project ka backup / Point-in-Time Recovery (Database → Backups) se `questions`,
   `tests`, `marketplace_items` restore karna;
2. warna bank dobara Bulk Import se bharna.

Admin Console ab khud bata dega ki database me sach me 0 rows hain ya rows sirf withdrawn/filtered
hain — Question Bank tab kholte hi empty state me counts dikh jayenge.

## Tests

- `src/server/__tests__/deleteAccountPlatformHandover.test.ts` — handover har wipe se pehle chalta
  hai, sentinel use hota hai, personal wipes aur auth delete intact hain.
- `src/server/__tests__/platformBankHandover.test.ts` — inherited row bina confirm ke edit/withdraw,
  dusre LIVE admin ka row ab bhi protected, bank-health counts (orphans samet), restore
  (all/mine/invalid scope), aur orphan reclaim (teacher ka apna paper chhua nahi jata).
