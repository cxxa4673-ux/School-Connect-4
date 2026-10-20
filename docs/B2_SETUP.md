# Backblaze B2 — line-by-line setup (bucket + keys + Vercel)

Ye guide **exact** steps hai, screens ke naam ke saath. Total ~10 minute.
Card kahin nahi lagega. Pehle ye samajh lo ki **public** aur **private** me
farq kya hai, kyunki galat choice book store tod deti hai.

---

## 0. Public ya Private? (ye sabse pehla decision hai)

| | **Private** (ye chahiye) | Public |
|---|---|---|
| File kaise khulti hai | har baar **signed URL** (1 ghante) | `https://f004.backblazeb2.com/file/<bucket>/<path>` — **koi bhi** |
| Payment ka matlab | jisne kharida, sirf usi ko link milta hai | link copy karke koi bhi padh le |
| Hamare paid books | ✅ | ❌ |

**Book store = Private.** Public sirf tab jab tum NCERT/PYQ jaisa **free**
content serve karo — wo bhi alag bucket me, taaki paid file galti se public na
ho jaye.

> App ka code private bucket ke liye hi likha hai: upload presigned PUT se
> hota hai aur download `/api/storage/link` se (1 ghante ka link, entitlement
> check ke baad). Public bucket me iska koi fayda nahi — URL hi permanent ho
> jayega.

---

## 1. Bucket banao (Private)

1. <https://secure.backblaze.com/b2_buckets.htm> kholo (ya left sidebar →
   **Buckets**).
2. **Create a Bucket** button dabao.
3. **Bucket Unique Name** — duniya me unique hona chahiye, sirf small letters,
   digits aur `-` (6–50 chars). Example:
   `school-connect-books-kolkata-01`
   *(Naam agar taken hai to console "bucket name is already taken" bolega —
   bas aage `-02` laga do.)*
4. **Files in Bucket are** → **Private** chuno. (Public mat chuno — dekho §0.)
5. **Default Encryption** → **Disabled** ya **Enabled (SSE-B2)** — **dono theek
   hain**. Neeche §2 me poora reason likha hai.
6. **Object Lock** → **Disabled** (chalu kiya to file delete hi nahi hogi;
   hamara "listing delete → buyer ko rakho" wala flow todega).
7. **Lifecycle Settings** → khaali chhodo.
8. **Create a Bucket** dabao.

## 2. Encryption — kya chunna hai

Teen cheezein alag-alag hain, inhe mix mat karo:

| Layer | Kaun karta hai | Kya karna hai |
|---|---|---|
| **In transit** (upload/download) | HTTPS | automatic — presigned URLs `https://` hi hoti hain |
| **At rest, B2-managed (SSE-B2)** | Backblaze apni key se encrypt karta hai | ✅ **chahe to on kar do** — signed URL par koi asar nahi |
| **At rest, customer key (SSE-C)** | har request ke saath tumhari key bhejni padti hai | ❌ **on mat karo** — hamara presigner key header nahi bhejta, upload/download dono fail honge |

Matlab: **SSE-C chhod ke kuch bhi safe hai**. Agar "encryption on" karna hai to
bucket settings me *Default Server-Side Encryption → SSE-B2* chuno. Book ka
access control waise bhi private bucket + short-lived signed URL se ho raha hai.

> Asli security yahan **keys** se aati hai, encryption toggle se nahi: B2 key
> sirf server par (Vercel env) rehti hai, browser kabhi nahi dekhta.

## 3. Endpoint aur region note kar lo

Bucket par click karo → details page par **Endpoint** dikhega, jaise:

```
s3.us-west-004.backblazeb2.com
```

- **Region** = `us-west-004` (endpoint ka wo hissa) → `B2_REGION`
- Endpoint se `https://` laga ke `B2_ENDPOINT` (optional — code khud bana leta
  hai, par likhna safe hai)

## 4. CORS (warna browser se upload fail hoga)

S3 CORS browser ke liye zaroori hai: presigned PUT `https://…vercel.app` se
jaata hai, B2 ko permission chahiye.

1. Bucket → **CORS Rules** tab → **Add CORS Rule**.
2. Fields:

| Field | Value |
|---|---|
| CORS Rule Name | `vercel-app` |
| Allowed Origins | `https://<your-app>.vercel.app` *(comma se alag karke preview domains bhi, ya dev ke liye `http://localhost:5173`)* |
| Allowed Operations | ✅ `s3_get` ✅ `s3_head` ✅ `s3_put` *(delete/post ki zaroorat nahi)* |
| Allowed Headers | `content-type` |
| Expose Headers | khaali |
| Max Age Seconds | `3600` |

3. Save.

> `Allowed Origins` me scheme (`https://`) zaroori hai aur **trailing slash
> nahi**. Custom domain laga hai to wo bhi add karo.
> Test karte waqt upload fail ho aur console me **CORS** likha ho — 99% case
> yahi rule hai.

## 5. Application Key banao (ye Vercel me jayegi)

1. Left sidebar → **Application Keys** → **Add a New Application Key**.
2. Fields:

| Field | Value | Kyun |
|---|---|---|
| Name of Key | `school-connect-vercel` | pehchaan ke liye |
| Allow access to Bucket(s) | **sirf apna bucket** (specific) | least privilege — poori account ki key nahi |
| Type of Access | **Read and Write** | upload + download dono |
| Allow List All Bucket Names | unchecked | zaroorat nahi |
| File name prefix | khaali | |
| Duration | khaali (no expiry) | |

3. **Create New Key**.
4. Ab screen par do values aayengi — **ye sirf ek baar dikhti hain**:
   - `keyID` — e.g. `0053a1b2c3d4e5f6000000001`
   - `applicationKey` — 31 characters ka secret

   Dono copy karo. `keyID` = **B2_KEY_ID**, `applicationKey` = **B2_APP_KEY**.
   *(Ye keys kabhi `VITE_` prefix ke saath mat daalna — wo browser bundle me
   chali jayengi. Sirf server env me.)*

## 6. Supabase me migration chalao (ek baar)

Switch se pehle `storage_objects` ko pata hona chahiye ki file **kis backend**
me hai:

1. Supabase dashboard → **SQL Editor** → **New query**.
2. `supabase/migrations/20261021170000_storage_object_provider.sql` ka poora
   content paste karo → **Run**.
3. Output `Success. No rows returned` aana chahiye.

Ye column purani saari rows ko `supabase` mark karta hai (jo sach hai), isliye
**purani books tooti nahi** — unka link phir bhi Supabase se banta rahega.

## 7. Vercel me env variables

1. Vercel → apna project → **Settings** → **Environment Variables**.
2. Ye 7 rows add karo (har row: Name, Value, aur environments me
   **Production + Preview** dono tick):

| Name | Value |
|---|---|
| `STORAGE_PROVIDER` | `b2` |
| `B2_REGION` | `us-west-004` *(apne endpoint se)* |
| `B2_BUCKET` | `school-connect-books-kolkata-01` |
| `B2_KEY_ID` | step 5 ka keyID |
| `B2_APP_KEY` | step 5 ka applicationKey |
| `B2_ENDPOINT` | `https://s3.us-west-004.backblazeb2.com` *(optional)* |
| `STORAGE_BUCKET_LIMIT_MB` | `9500` *(10 GB free ka guard; pehle 950 tha — badal do)* |

3. **Save**.
4. **Zaroori:** Settings se **Deployments** tab → sabse naya deployment →
   `⋯` → **Redeploy**. Sirf env save karne se purana build nahi badalta.

## 8. Verify (2 minute)

1. App kholo → teacher desk → study material / book upload → chhoti PDF chado.
2. Upload hone ke baad usi file ko **Open** karo — khulni chahiye.
3. Browser DevTools → **Network** → `/api/storage/quota` ka response dekho:
   `"provider": "b2"` hona chahiye.
4. Vercel → Deployment → **Logs**: `[storage]` se shuru hone wali koi error nahi
   honi chahiye. Agar B2 env adhoora hoga to boot par saaf warning aayegi:
   `[storage] STORAGE_PROVIDER is set but B2_... are incomplete`.

**Do minute ka asli test:** ek book kharido (ya owner account se dekho) →
file kholo → link ke domain me `backblazeb2.com` dikhna chahiye, matlab bytes
B2 se aa rahe hain.

## 9. Switch ke baad purani files ka kya hua

- Purani files **Supabase bucket me hi hain** — unhe move karne ki zaroorat
  nahi, aur unka link pehle jaisa khulta rahega (row me `provider='supabase'`).
- **Naye** uploads B2 me jayenge. Supabase ka 1 GB ab bharana band.
- Agar kabhi chaaho ki purani files bhi B2 me chali jayein, tab ek migration
  script likhni padegi (`storage_objects` ke path B2 me copy karke row ka
  `provider` badalna). Abhi zaroorat nahi — dono saath chalte hain.

## 10. Troubleshooting

| Symptom | Wajah | Fix |
|---|---|---|
| Upload par **CORS** error (console) | §4 rule missing / origin galat | origin me `https://` + exact domain, trailing slash nahi |
| `PRESIGN_FAILED` / boot par warning | env adhoora ya region galat | §7 dobara check; region endpoint se copy karo |
| `401 Unauthorized` B2 se | keyID/appKey galat ya key delete ho gayi | nayi Application Key banao, env update, redeploy |
| `SignatureDoesNotMatch` | appKey me extra space / line break | value dobara paste karo (copy me space aa jata hai) |
| Upload hota hai, open par `409 PROVIDER_NOT_CONFIGURED` | row purane backend ki hai aur uski env hat gayi | `SUPABASE_*` env wapas daalo (purani files ke liye zaroori) |
| `400` upload par | `Content-Type` mismatch | file type dobara chuno; CORS me `content-type` header hona chahiye |
| `404` open par | migration §6 nahi chali, ya file galat bucket me | migration chalao / `storage_objects` me path check karo |

## 11. Ek nazar me checklist

```
[ ] Bucket PRIVATE bana
[ ] Encryption: Disabled ya SSE-B2  (SSE-C kabhi nahi)
[ ] Object Lock: Disabled
[ ] CORS: s3_get + s3_head + s3_put, origin = https://<app>.vercel.app
[ ] Application Key: sirf usi bucket ke liye, Read and Write
[ ] keyID + applicationKey copy (ek hi baar dikhti hai)
[ ] Supabase me 20261021170000 migration chali
[ ] Vercel env: 7 variables, Production + Preview
[ ] Redeploy hua
[ ] Upload → Open test pass, quota me "provider":"b2"
```
