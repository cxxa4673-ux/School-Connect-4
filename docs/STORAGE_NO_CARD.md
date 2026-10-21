# Storage bina credit card ke — kya karna hai

**Chhota jawab:** aaj card ki zaroorat nahi hai. App Supabase ke free bucket par
chal rahi hai (1 GB files, 5 GB + 5 GB egress, no card). Woh 1 GB **ek school
ke do kitaabon** me bhar sakta hai, isliye do kaam kiye gaye hain: upload ko
pehle se rokne wala guard, aur ek no-card raasta (Backblaze B2, 10 GB free,
S3-compatible) jab 1 GB chhota padne lage.

---

## 1. Kaun kya free deta hai (Oct 2026 me check kiya)

| Provider | Card? | Storage | Egress/month | Books ke liye? |
|---|---|---|---|---|
| **Supabase Free** (aaj yahi chal raha hai) | nahi | 1 GB | 5 GB + 5 GB cached | Chalta hai, chhota hai |
| **Backblaze B2** | **nahi** | **10 GB** | **30 GB** (3×) | **Haan — best fit** |
| **Cloudflare Pages** (static) | nahi | 20,000 files, 25 MiB/file | **unlimited** | Sirf **public** PDFs |
| ImageKit Free | nahi | 3 GB | 20 GB | Nahi — raw file cap **20 MB** |
| Cloudinary Free | nahi | ~25 GB (credits) | ~25 GB | Risky — PDF delivery **default blocked** |
| Firebase Storage | **card (Feb 2026 se)** | — | — | **Nahi** — Spark se hata diya |
| Storj | nahi | 25 GB sirf **30 din** | 25 GB | Nahi — trial khatam, $5/mo minimum |
| IDrive e2 | nahi | 10 GB (discontinue/reinstate hua) | 1:1, reports conflicted | Nahi — bharosa nahi |
| Oracle Always Free | **card** | 200 GB | 10 TB | Achha hota, par card chahiye |
| R2 | **card** | 10 GB | free | Card aane par |

Do badi baatein jo log miss karte hain:

1. **Firebase ka free Storage khatam ho gaya.** 3 Feb 2026 se Cloud Storage ke
   liye Blaze (billing = card) chahiye, chahe usage $0 hi rahe. Purane guides
   jo "5 GB free, no card" kehte hain, wo ab galat hain.
2. **Storj ka free tier bhi nahi hai** — 25 GB sirf 30 din, uske baad $5/month
   minimum. "25 GB free" wala number purane articles se aata hai.

Isi liye **B2 hi single best no-card option** hai: permanent 10 GB, 30 GB
egress, S3 API, signup me card nahi.

Cost agar aage badhna ho: B2 **$0.00695/GB-month** (≈ ₹0.6/GB) — 100 GB ≈
₹60/month. Supabase Pro **$25/month** (100 GB storage + 250 GB egress) tab
zaroori hota hai jab **database** bhi 500 MB ke paas pahunche, sirf files ke
liye nahi. R2 card ke bina nahi; card aane par `docs/R2_SETUP.md`.

### Sabse sasta "sab kuch free" combo

Ek hi provider sab kuch free nahi deta — par teen free tiers milakar kaafi hai:

```
Supabase Free   → database + auth + realtime   (500 MB DB, 5 GB egress)
Backblaze B2    → PAID books, private           (10 GB, 30 GB egress, no card)
Cloudflare Pages→ PUBLIC content (NCERT/PYQ)    (unlimited bandwidth, no card)
```

Public PDFs ko private bucket me rakhna hi sabse bada waste hai: NCERT/PYQ
waise bhi sabke liye khula hai, uspar signed URL ki zaroorat nahi, aur
Cloudflare Pages static assets **unmetered** deta hai (builds 500/month, per
file 25 MiB — bade scans ko 2 parts me todna padega). Isse B2 ka 30 GB egress
sirf **paid** downloads par kharch hota hai.

⚠️ **Pages ki fair-use limit:** Cloudflare ki self-serve terms "mainly bade
non-HTML files distribute karna" par rok lagati hain. Isliye wahan sirf
**official public PDFs** (NCERT/PYQ, jo pehle se sabke liye khule hain) rakho —
apna paid book store nahi. Paid books B2 par hi rahenge.

## 2. B2 + Cloudflare Pages — kaam ho jayega?

**Haan, ~6 schools tak bina paise ke.** Par limit storage nahi, **egress** hai.
Yeh hisaab ek typical school par:

| | Per month |
|---|---|
| 1 school: 3 kitaabein × 40 MB | **120 MB stored** |
| 40 students × 3 books × 1 open | **4.8 GB egress** |
| 3 schools | 360 MB · **14.4 GB** |
| **6 schools** | 720 MB · **28.8 GB** ← B2 ka 30 GB yahan khatam |
| 10 schools | 1.2 GB · **48 GB** ← ~₹160/month (18 GB × $0.01) |

- **Storage 10 GB = ~250 scanned books.** Doosre shabd me storage wall bahut
  door hai; **downloads** pehle khatam honge.
- Cloudflare Pages is hisaab me madad nahi karta, kyunki hamare paid books
  private hain — Pages sirf **public** cheez (NCERT/PYQ, jo already
  ncert.nic.in se proxy hoti hai) serve karta hai. Public content pehle se
  hamara bandwidth nahi kha raha.
- B2 ke aage $0.01/GB hai (≈₹0.9/GB), isliye 10 schools bhi ~₹160/month me
  chalenge — Supabase Pro ($25 ≈ ₹2,100) se sasta.
- B2 ke saamne **Cloudflare free plan** laga sakte hain (100k requests/day,
  cache) — tab repeat downloads B2 tak pahunchte hi nahi. Yeh tab karna jab
  egress 20 GB/month cross kare.

**Toh jawab:** aaj + agle kuch mahine **haan**. Jab 6+ schools regularly
download karein, tab either B2 paid (~₹60/100 GB) ya Cloudflare cache lagana
padega. Dono chhote step hain, architecture badalne ki zaroorat nahi.

## 3. 1 GB ka matlab (asli numbers)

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

## 4. Jo pehle se already ho raha hai

- **Dedupe by SHA-256** — wahi book dobara upload karne par 0 byte lagta hai
  (`/api/uploads/presign` `reused: true`).
- **`cache-control: 3600`** har upload par — ek ghante ke andar dobara download
  cached egress me ginta hai, jo Supabase par alag 5 GB budget hai.
- **Ledger** (`storage_objects`) — har owner ka hisaab; sold book `retained`
  ho jati hai, seller ka quota chhod deti hai, par bucket me bytes rehte hain.
- **Per-owner quota** — free 25 MB/file · 100 MB · 10 files; paid 60 MB · 1 GB ·
  100; school 150 MB · 20 GB pool.

## 5. Ab jo naya juda (dono commits)

**Provider switch + fresh links.** `src/server/storageProvider.ts` — Supabase
(default) ya B2/S3, env se. B2 par har book-open par `/api/storage/link` naya
1-ghante ka link deta hai aur entitlement dobara check karta hai (dekho §6).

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

## 6. Raasta (jab chhota lage)

### Step 1 — free rehna hai (aaj)
Supabase free + guard + byte discipline:
- Books ko **chapter-wise** upload karo, poora 300-page scan ek file me nahi.
- Scan **150–200 DPI** par, grayscale — 60 MB ki jagah 20 MB.
- Purani/duplicate listings delete karo (dedupe phir bhi lagega).

### Step 2 — 10 GB free, bina card (recommended next)
**Backblaze B2** — account email se banta hai, **card nahi**. S3-compatible hai,
isliye app ka same presign flow chalega.

**Line-by-line steps** `docs/B2_SETUP.md` me hain (bucket private, SSE-C kabhi
nahi, CORS, app key, Vercel env, verify, troubleshooting). Chhota summary:

Setup (~10 min):
1. backblaze.com → *Sign up for B2 Cloud Storage* → email verify.
2. **Buckets → Create** → private bucket, e.g. `school-connect-books`.
3. Bucket → **CORS Rules** → allow `PUT, GET, HEAD` from your app origin,
   header `Content-Type`.
4. **Application Keys → Add** → bucket-scoped key → `keyID` + `applicationKey`
   save karo (key dobara nahi dikhti).

**Code side — ready hai (is commit me).** `src/server/storageProvider.ts` ek
interface hai (`presignPut`, `head`, `signGet`, `remove`) aur do implementation:
Supabase (default, jaisa pehle tha) aur S3/B2. Switch sirf env se hota hai —
koi code change nahi:

```env
STORAGE_PROVIDER=b2
B2_REGION=us-west-004
B2_BUCKET=school-connect-books
B2_KEY_ID=<application key id>
B2_APP_KEY=<application key>
# optional, default https://s3.<region>.backblazeb2.com
# B2_ENDPOINT=https://s3.us-west-004.backblazeb2.com
```

- Upload wahi 3-step flow rehta hai: presign → browser PUT → complete (size
  `HEAD` se padha jata hai, client ke dawawe se nahi).
- B2/S3 presigned URL max **7 din** chalti hai, isliye kitab kholne par client
  `GET /api/storage/link?listingId=…` se **fresh link** maangta hai. Wahi route
  har baar entitlement dobara check karta hai (owner / buyer / paid order), aur
  link sirf **1 ghante** ke liye deta hai — leak ho to jaldi mar jaye.
- Purani listing par saved URL bhi kaam karta rahega: fresh link na mile to app
  usi stored URL par chali jati hai (purana deployment bhi nahi tootta).
- Env adhoora ho (B2 chuna par key nahi di) to server **upload refuse** karta
  hai — chupchaap Supabase par girta nahi, warna aadhi kitaabein idhar aur
  aadhi udhar ho jayengi.
- **Purani files tooti nahi:** `storage_objects.provider` (migration
  `20261021170000`) har row ke saath batata hai ki bytes kahan hain. Switch ke
  baad purani kitab phir bhi Supabase se khulti hai, nayi B2 me jaati hai.

### Step 3 — paisa lagega (jab schools aa jayein)
- **B2 paid**: 100 GB ≈ ₹60/month, card chahiye (B2 par bhi). Card na ho to
  UPI se load hone wala **prepaid Visa/RuPay** (bank ka international prepaid)
  chalta hai — Cloudflare R2 bhi isi se ho jayega.
- **Supabase Pro $25** tab jab DB 500 MB ke paas ho; files ke liye akele
  mehnga hai.

### Jo nahi karna
- **Firebase Storage** — Feb 2026 se Blaze (card) ke bina bucket hi nahi milta.
  Migration ka kaam bhi bekar jayega.
- **Storj** — 30-din trial hai, free tier nahi. 31ve din $5/month minimum.
- **IDrive e2** — 10 GB free do baar discontinue/reinstate hua hai, aur egress
  policy par support ke jawab conflicting hain. Production is par nahi.
- **ImageKit** — 20 GB bandwidth achha hai, par free plan par raw file cap
  **20 MB** hai: ek bhi scanned textbook fit nahi hota. Images ke liye theek.
- **Cloudinary** sirf images ke liye theek hai: free account par PDF delivery
  **default band** hoti hai (settings se on ho sakti hai, par naye accounts par
  restriction lagti hai) — book store ka bharosa us par nahi rakhna.
- **Doosra free Supabase project** me books todna — 2 active project ki limit
  hai, par yeh jugaad hai aur data do jagah ho jayega. Nahi.
- **Google Drive link** ko storage backend banana — entitlement/private
  download, quota aur retention sab toot jayega.

## 7. Kab move karna hai (trigger)

| Signal | Kya karo |
|---|---|
| Bucket 700 MB cross | B2 account banao (Step 2), naya upload B2 par |
| Egress 4 GB/month cross | B2 par shift karo (30 GB free egress) |
| 2+ schools regularly upload | B2 paid ya Supabase Pro |
| DB 400 MB cross | Supabase Pro (files se alag maamla) |

Guard ki wajah se inme se koi bhi limit **chupchaap** nahi tootegi — API saaf
message dega.
