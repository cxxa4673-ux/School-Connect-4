# Cloudflare R2 — setup guide (free tier), line by line

Goal: a **private** bucket that the app can upload books/PDFs into and hand out
**5-minute download links** from, without ever routing a file through our server
(and without ever paying for bandwidth).

Read §0 first. "Free" here means free **allowance**, not "no card".

---

## 0. What "free" actually means (read this before you start)

| Item | Free every month | Cost after |
|---|---|---|
| Storage (Standard) | **10 GB** | $0.015 / GB-month |
| Class A ops (write, list) | 1,000,000 | $4.50 / million |
| Class B ops (read) | 10,000,000 | $0.36 / million |
| **Egress (downloads)** | **unlimited, $0.00** | **$0.00 forever** |

Source: [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/).

Egress being free is the entire reason we pick R2. 500 students downloading a
20 MB book twice a month is ~20 GB of transfer — **₹0** here, and roughly
$1.80 **every month** on Supabase/Firebase.

### Three honest caveats

1. **A card is required to activate R2.** Cloudflare treats R2 as a metered
   subscription; the free allowance lives inside it. On activation they do a
   temporary **~$5 authorisation hold** (released by your bank, not a charge).
   This is documented Cloudflare behaviour, not a bug.
2. **Cloudflare accepts:** Visa, Mastercard, Amex, Discover, UnionPay, PayPal.
   **Not** UPI, **not** RuPay. Indian cards work but need international
   transactions enabled + 3-D Secure (RBI mandate).
3. **Budget alerts do NOT stop usage.** Cloudflare will warn you, then bill you.
   There is no hard cap. Our protection is the **quota ledger in the app**
   (Phase C of `docs/QUESTION_BANK_AND_LIBRARY_PLAN.md`), checked *before* a
   single byte is accepted. Until that ships, do not expose uploads publicly.

If you cannot add a card right now, jump to **§4 Path B** — it needs no new
signup and works with what the project already has.

---

## 1. Choose your path

| | Path A — R2 | Path B — Supabase Storage |
|---|---|---|
| Free storage | 10 GB | 1 GB |
| Downloads | **free, unlimited** | metered (~5 GB/month on free) |
| New signup | Cloudflare + card | none, already configured |
| Bytes bypass the 4.5 MB Vercel limit | yes (presigned PUT) | yes (signed upload URL) |
| Verdict | **do this** | fallback until the card is sorted |

Both paths use the same shape in our code: *ask the server for a URL → the
browser uploads directly → tell the server it finished*. So switching later is
a config change, not a rewrite.

---

## 2. Path A — Cloudflare R2, step by step

### Step 1 — Create the Cloudflare account

1. Open <https://dash.cloudflare.com/sign-up>.
2. Email + password → verify the email.
3. You do **not** need to add a domain. R2 works on an account with no domain.

### Step 2 — Enable R2 (this is the billing step)

1. Left sidebar → **Storage & databases** → **R2 Object Storage**.
   (On narrow screens: *R2* is under the "Storage & databases" group.)
2. Click **Add R2 subscription to my account** (older UI says **Purchase R2**).
3. Plan shows **$0 due today** and the included allowance. Pick the **Free**
   usage (default).
4. Add a payment method: **Card** details → billing address (must match the card).
5. Complete the 3-D Secure prompt if your bank asks.
6. Confirm. You will see a pending authorisation of about $5 → your bank
   releases it; nothing is charged while you stay inside 10 GB.

> Stuck? Common error is `10042 — subscription update already in progress`.
> Wait 10 minutes and retry once. If it still fails, the card was declined by
> the issuer — call the bank and ask them to allow an international
> recurring authorisation, then retry.

### Step 3 — Create the bucket

1. R2 → **Create bucket**.
2. **Bucket name:** `school-connect-files`
   (lowercase, no spaces — it becomes part of a URL).
3. **Location:** *Automatic*.
4. **Location hint:** **Asia-Pacific (APAC)** — closest to India. This only
   affects where the first copy lives; it does not lock you in.
5. **Create**.

One bucket for everything, separated by **prefixes**, because the free 10 GB is
per account, not per bucket:

```
prod/books/<itemId>/<version>.pdf
prod/maps/<itemId>/<version>.png
prod/questions/<itemId>/<sha>.png
dev/...                                  ← scratch uploads while testing
```

### Step 4 — Leave the bucket PRIVATE (do not skip)

On the bucket's **Settings** page:

- **Public access / R2.dev subdomain** → **OFF**, do not enable.
- **Custom domain** → skip for now (you can add it later; it is optional and we
  may never need it).

Everything is served through **short-lived signed URLs** issued after an
entitlement check. A public bucket means anyone who guesses a path downloads a
paid book for free.

### Step 5 — Create the API token

1. R2 → **Account details** → **API Tokens** → **Manage**.
2. **Create Account API token** (not the user token — an account token survives
   staff changes).
3. **Permissions:** `Object Read & Write`.
4. **Scope:** *Apply to specific buckets only* → `school-connect-files`.
   (Never "all buckets".)
5. **Create**.
6. The next screen shows:
   - **Access Key ID** — e.g. `a1b2c3d4e5f6…`
   - **Secret Access Key** — shown **once**. Copy it now.
   - **Account ID** — the 32-char hex at the top, also copyable from the R2
     **Overview** page.

> If you lose the secret, delete the token and make a new one. There is no
> "show again".

### Step 6 — Put the values in `.env` (local) and Vercel

Add to `.env` (gitignored — **never** commit these):

```env
# --- Cloudflare R2 (file storage) -------------------------------------------
# Server-only. NEVER prefix these with VITE_ — anything VITE_ is baked into the
# browser bundle and would hand the storage keys to every student.
R2_ACCOUNT_ID=0123456789abcdef0123456789abcdef
R2_ACCESS_KEY_ID=a1b2c3d4e5f60718293a4b5c6d7e8f90
R2_SECRET_ACCESS_KEY=your-secret-access-key-here
R2_BUCKET=school-connect-files
# Optional: only if you later attach a custom domain to the bucket.
# R2_PUBLIC_BASE=https://files.yourdomain.com
```

Then in Vercel: **Project → Settings → Environment Variables** → add the same
four keys, scoped to **Production + Preview + Development** → **Save** →
**Redeploy** (env changes do not apply to an existing deployment).

The endpoint is derived, so you never type it:

```
https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com
```

### Step 7 — CORS policy (required for browser uploads)

Without this the browser blocks the `PUT` **before** it reaches R2, and the
console only says "CORS error" — the upload never happens.

1. R2 → `school-connect-files` → **Settings** → **CORS Policy** → **Add CORS policy**.
2. Open the **JSON** tab and paste:

```json
[
  {
    "AllowedOrigins": [
      "https://school-connect-4-bvtv.vercel.app",
      "http://localhost:3000"
    ],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedHeaders": ["Content-Type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

3. **Save**.

Notes:

- Add every preview origin you actually use. Vercel preview URLs change per
  deployment (`…-git-branch-team.vercel.app`), so either add the stable
  `-git-<branch>-` alias or accept that uploads from a random preview URL will
  be blocked by CORS (downloads still work).
- **`Content-Type` must be in `AllowedHeaders`** — we sign it into the URL so a
  client cannot upload a different file type.
- An **expired** presigned URL returns `403` **without** CORS headers, so the
  browser cannot read the error. Our code must refresh the URL, never retry a
  dead one.

### Step 8 — Install the two packages

```bash
npm i @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
```

(`@aws-sdk/s3-request-presigner` is only needed on the server. They total ~3 MB
of `node_modules` and are already external to the esbuild bundle — `--packages=external`
— so the Vercel function size does not grow.)

### Step 9 — Verify before writing any app code

Save this as `/tmp/r2-check.mjs` (outside the repo, so nothing is touched), then
run it from the project folder. It uses the same `.env` the app reads.

```js
import 'dotenv/config';
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { readFileSync } from 'node:fs';

const need = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET'];
const missing = need.filter((k) => !process.env[k]);
if (missing.length) {
  console.error('Missing env:', missing.join(', '));
  process.exit(1);
}

const Bucket = process.env.R2_BUCKET;
const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

const Key = `dev/healthcheck-${Date.now()}.txt`;
const body = readFileSync(new URL(import.meta.url)).slice(0, 200); // any small payload

console.log('1/5 presigning PUT…');
const putUrl = await getSignedUrl(
  s3,
  new PutObjectCommand({ Bucket, Key, ContentType: 'text/plain' }),
  { expiresIn: 300 },
);

console.log('2/5 uploading directly (this is the browser path)…');
const put = await fetch(putUrl, { method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body });
console.log('    PUT status:', put.status);
if (!put.ok) {
  console.error('    body:', await put.text());
  process.exit(1);
}

console.log('3/5 HEAD…');
const head = await s3.send(new HeadObjectCommand({ Bucket, Key }));
console.log('    size:', head.ContentLength, 'type:', head.ContentType);

console.log('4/5 presigning GET + downloading…');
const getUrl = await getSignedUrl(s3, new GetObjectCommand({ Bucket, Key }), { expiresIn: 300 });
const got = await fetch(getUrl);
console.log('    GET status:', got.status, 'bytes:', (await got.arrayBuffer()).byteLength);

console.log('5/5 deleting…');
await s3.send(new DeleteObjectCommand({ Bucket, Key }));
console.log('\n✅ R2 is working. Credentials, bucket, presigning and delete all fine.');
```

Run:

```bash
node /tmp/r2-check.mjs
```

Expected: five numbered lines, `PUT status: 200`, and the ✅ line.

What each failure means:

| Symptom | Cause |
|---|---|
| `Missing env` | `.env` not loaded — run from the project root |
| `403 SignatureDoesNotMatch` | secret copied with a trailing space/newline |
| `403 AccessDenied` | token not scoped to this bucket, or wrong permission |
| `404 NoSuchBucket` | bucket name typo |
| `TypeError: fetch failed` / CORS | testing from a browser? this script is Node — if it fails here, the endpoint/account id is wrong |
| `413` | you went through Vercel — this script calls R2 directly, so it means a proxy is in the way |

### Step 10 — Set a spend guard (R2 has no hard cap)

1. Cloudflare dashboard → **Manage account** → **Billing** → **Budget alerts**.
2. Create an alert at **$1** and another at **$5**.
3. Understand what it does: it **emails you**, it does not stop traffic.
4. The real cap is our own quota (Phase C). Until it exists, keep uploads
   behind the teacher role and the 10 MB client limit.

### Step 11 — (Optional, later) custom domain

Only if you want pretty URLs like `files.yourschool.in`. R2 → bucket →
**Settings** → **Custom domains** → connect a domain **you own on Cloudflare**.
Skip it now: signed URLs work perfectly without a domain, and a public custom
domain would defeat the entitlement check.

---

## 3. What the app will do with these values

Three small endpoints (Phase C), no file ever passing through Express:

```
POST /api/uploads/intent
  auth → quota check → returns { key, url } where url is a 5-minute presigned PUT
  and the Content-Type is signed in, so the client cannot change it

PUT  <presigned url>            ← browser → R2, directly
  (Vercel is not involved; the 4.5 MB body limit does not apply)

POST /api/uploads/complete
  auth → HEAD the object → verify size + type → commit quota → scan → save key
  If the real size exceeds the reservation, the object is deleted and the
  request is rejected. Never trust the size the client claims.
```

This matters because **Vercel Functions reject any request body over 4.5 MB**
with `413 FUNCTION_PAYLOAD_TOO_LARGE`, before our handler runs
([Vercel limits](https://vercel.com/docs/functions/limitations)). Today
`/api/uploads` is a normal multer endpoint, so on Vercel **every upload above
4.5 MB already fails** — the 10 MB limit in the code is unreachable there.
Direct-to-R2 is the only way the 60 MB per-file quota can exist at all.

---

## 4. Path B — no card: Supabase Storage (works today)

We already use Supabase for Postgres and auth, and `/api/uploads` already has a
Supabase path. The only change needed is to stop sending the bytes through the
server.

1. Supabase dashboard → **Storage** → confirm a bucket exists (default
   `uploads`). Keep it **private**.
2. The server calls `createSignedUploadUrl(path)` and returns that one-time URL.
3. The browser `PUT`s the file straight to Supabase — again bypassing Vercel.
4. Downloads use `createSignedUrl(path, 300)` after the entitlement check.
5. Limits: **1 GB storage**, metered egress on the free plan.

Env vars already present — nothing new to add:

```env
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

Why this is only a fallback: 1 GB fills up with roughly **ten** 100 MB books,
and every download counts against the free egress allowance. R2's 10 GB +
free egress is a different order of magnitude for the same ₹0.

---

## 5. Cost math (so nothing surprises you)

| Stored | R2 monthly | Supabase monthly |
|---|---|---|
| 10 GB (inside free) | **$0** | ~$0.19 + egress |
| 50 GB | **$0.60** | ~$1.05 + egress |
| 100 GB | **$1.35** | ~$2.10 + egress |
| 100 GB + 500 GB downloads | **$1.35** | ~**$47** |

The last row is the whole argument. Downloads are what grow, and on R2 they are
free.

---

## 6. Checklist — tick these in order

- [ ] Cloudflare account created, email verified
- [ ] R2 subscription enabled ($0 due today, card added, 3DS done)
- [ ] Bucket `school-connect-files` created, location hint **APAC**
- [ ] **Public access OFF**, no `r2.dev` subdomain
- [ ] API token created: `Object Read & Write`, scoped to this bucket only
- [ ] Account ID + Access Key ID + Secret Access Key saved somewhere safe
- [ ] `R2_*` four vars in `.env` **and** in Vercel (Production + Preview + Dev)
- [ ] CORS JSON saved (origins: production + localhost)
- [ ] `npm i @aws-sdk/client-s3 @aws-sdk/s3-request-presigner`
- [ ] `/tmp/r2-check.mjs` prints ✅
- [ ] Budget alerts at $1 and $5 created
- [ ] Secret keys are **not** in any `VITE_*` variable, not in git, not in chat

When all twelve are ticked, tell me and Phase C starts: the presigned-upload
endpoints, the quota ledger and the sha256 dedupe — in that order, each with a
test that fails if a file can be fetched without an entitlement.
