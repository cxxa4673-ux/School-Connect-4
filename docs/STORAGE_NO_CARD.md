# Storage bina credit card ke — kya karna hai

**Chhota jawab:** aaj card ki zaroorat nahi hai. App Supabase ke free bucket par
chal rahi hai (1 GB files, 5 GB + 5 GB egress, no card). Woh 1 GB **ek school
ke do kitaabon** me bhar sakta hai, isliye do kaam kiye gaye hain: upload ko
pehle se rokne wala guard, aur ek no-card raasta (Backblaze B2, 10 GB free,
S3-compatible) jab 1 GB chhota padne lage.

---

## 1. Aaj kahan khada hai

| | Supabase Free | Supabase Pro | B2 (no card) | Cloudinary Free |
|---|---|---|---|---|
| Card chahiye? | **nahi** | haan | **nahi** | **nahi** |
| Storage | **1 GB** | 100 GB | **10 GB** | 25 credits ≈ 25 GB |
| Egress / month | **5 GB + 5 GB cached** | 250 + 250 GB | **30 GB** (3× stored) | 25 GB |
| Pause | 7 din idle = paused | nahi | nahi | nahi |
| PDF deliver | haan | haan | haan | **free par blocked** (setting se on) |

Cost agar aage badhna ho: B2 **$0.00695/GB-month** (≈ ₹0.6/GB) — 100 GB ≈
₹60/month. Supabase Pro **$25/month** (100 GB storage + 250 GB egress) tab
zaroori hota hai jab **database** bhi 500 MB ke paas pahunche, sirf files ke
liye nahi.

> R2 abhi bhi parked hai: Cloudflare card maangta hai (₹ me 3-D Secure, ~$5
> hold). Jab card aa jaye tab `docs/R2_SETUP.md` follow karna.

## 2. 1 GB ka matlab (asli numbers)

Ek scanned school book ka PDF: **40–80 MB**. Ek digital/NCERT PDF: **5–15 MB**.

- **1 GB = 12–25 scanned books**, ya ~70–200 digital PDFs.
- **5 GB egress = 125 downloads** of a 40 MB book (+125 more from the 5 GB
  cached allowance — a repeat download inside the cache window counts there,
  not against the 5 GB).
- Ek class (40 students) ek hi 40 MB book khole = **1.6 GB**. Mahine me 3 aisi
  classes = egress khatam.
- **10 GB (B2) = ~125–250 scanned books**, aur 30 GB egress = **750 downloads**
  of 40 MB.

Isi liye: storage se pehle **egress** wall aati hai, aur wo tab aati hai jab
ek hi kitaab bahut log baar-baar kholte hain.

## 3. Jo pehle se already ho raha hai

- **Dedupe by SHA-256** — wahi book dobara upload karne par 0 byte lagta hai
  (`/api/uploads/presign` `reused: true`).
- **`cache-control: 3600`** har upload par — ek ghante ke andar dobara download
  cached egress me ginta hai, jo Supabase par alag 5 GB budget hai.
- **Ledger** (`storage_objects`) — har owner ka hisaab; sold book `retained`
  ho jati hai, seller ka quota chhod deti hai, par bucket me bytes rehte hain.
- **Per-owner quota** — free 25 MB/file · 100 MB · 10 files; paid 60 MB · 1 GB ·
  100; school 150 MB · 20 GB pool.

## 4. Ab jo naya juda (is commit me)

**Bucket headroom guard.** Pehle bucket bharne par browser ko bas
`Upload failed (HTTP 400)` milta tha — storage layer ka error, koi number nahi,
koi next step nahi. Ab:

- `STORAGE_BUCKET_LIMIT_MB` set karo (free project par **950**), aur presign
  pehle hi mana kar deta hai: *"Storage is full: 900 MB of 950 MB used, so only
  50 MB is left."*
- `retained` (sold) rows bhi ginte hain — warna school sold copies se bucket
  bhar deta aur meter jhooth bolta.
- Upload ke baad bhi check hota hai (bech me doosre teacher ne bhar diya) —
  object hata diya jata hai, ledger me entry nahi banti.
- Env set nahi hai to **koi cap nahi** (paid bucket par default safe).
- `/api/storage/quota` ab `bucketSpace` bhi deta hai, taaki UI meter dikha sake.

## 5. Raasta (jab 1 GB chhota lage)

### Step 1 — free rehna hai (aaj)
Supabase free + guard + byte discipline:
- Books ko **chapter-wise** upload karo, poora 300-page scan ek file me nahi.
- Scan **150–200 DPI** par, grayscale — 60 MB ki jagah 20 MB.
- Purani/duplicate listings delete karo (dedupe phir bhi lagega).

### Step 2 — 10 GB free, bina card (recommended next)
**Backblaze B2** — account email se banta hai, **card nahi**. S3-compatible hai,
isliye app ka same presign flow chalega.

Setup (~10 min):
1. backblaze.com → *Sign up for B2 Cloud Storage* → email verify.
2. **Buckets → Create** → private bucket, e.g. `school-connect-books`.
3. Bucket → **CORS Rules** → allow `PUT, GET, HEAD` from your app origin,
   header `Content-Type`.
4. **Application Keys → Add** → bucket-scoped key → `keyID` + `applicationKey`
   save karo (key dobara nahi dikhti).

Code side (ek hi file, `src/server/storageUpload.ts`):
- Presign **PUT** aur **GET** dono S3 SigV4 se banenge; `complete` par `HEAD`
  se size, `release` par `DELETE`.
- **Caveat:** S3 presigned URL max **7 din** chalta hai, aur hum abhi books ke
  liye 400-din ka link store karte hain. Isliye ek chhota
  `GET /api/storage/link?path=…` route chahiye jo har baar fresh 7-din URL
  banaye (entitlement check ke baad). Ye B2 adapter ke saath hi likhna hoga.
- Env: `STORAGE_PROVIDER=b2`, `B2_KEY_ID`, `B2_APP_KEY`, `B2_BUCKET`,
  `B2_REGION=us-west-004`.

### Step 3 — paisa lagega (jab schools aa jayein)
- **B2 paid**: 100 GB ≈ ₹60/month, card chahiye (B2 par bhi). Card na ho to
  UPI se load hone wala **prepaid Visa/RuPay** (bank ka international prepaid)
  chalta hai — Cloudflare R2 bhi isi se ho jayega.
- **Supabase Pro $25** tab jab DB 500 MB ke paas ho; files ke liye akele
  mehnga hai.

### Jo nahi karna
- **Cloudinary** sirf images ke liye theek hai: free account par PDF delivery
  **default band** hoti hai (settings se on ho sakti hai, par naye accounts par
  restriction lagti hai) — book store ka bharosa us par nahi rakhna.
- **Doosra free Supabase project** me books todna — 2 active project ki limit
  hai, par yeh jugaad hai aur data do jagah ho jayega. Nahi.
- **Google Drive link** ko storage backend banana — entitlement/private
  download, quota aur retention sab toot jayega.

## 6. Kab move karna hai (trigger)

| Signal | Kya karo |
|---|---|
| Bucket 700 MB cross | B2 account banao (Step 2), naya upload B2 par |
| Egress 4 GB/month cross | B2 par shift karo (30 GB free egress) |
| 2+ schools regularly upload | B2 paid ya Supabase Pro |
| DB 400 MB cross | Supabase Pro (files se alag maamla) |

Guard ki wajah se inme se koi bhi limit **chupchaap** nahi tootegi — API saaf
message dega.
