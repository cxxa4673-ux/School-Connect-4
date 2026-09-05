# Real Login Enable Karne ka Complete Guide (Hinglish)

**Problem:** Aapke real users ko login par "Demo inbox" code aur
"Google sign-in needs a connected Supabase project" dikh raha tha.

**Cause:** Aapki live site ke env values abhi placeholders hain (`your_supabase_url`
etc.), isliye app **demo mode** me chal raha hai — jaha accounts sirf usi browser
ke localStorage me rehte hain aur Google/SMS sirf simulate hote hain.

**Fix:** Ek free **Supabase** project banao aur values connect karo. Code me koi
change nahi chahiye — app khud detect kar ke real mode me chala jayega.

---

## Phase 1 — Real accounts (Gmail + password, real email codes)  ⭐ pehle ye karo

Ye phase ke baad: har user real account banayega (database me save), Gmail se
sign-up/sign-in chalega, login ke 6-digit code real email me aayenge, aur data
saare devices me sync hoga.

### Step 1 — Supabase project banao (free, ~3 min)

1. [https://supabase.com/dashboard](https://supabase.com/dashboard) kholo
   (Google account se login ho jayega)
2. **New project** → koi bhi naam do (e.g. `school-connect`)
3. **Database password** set karo (kuch strong daalo, likh ke rakho)
4. Region: **Mumbai (ap-south-1)** chunna best hai (Indian users ke liye)
5. Wait karo ~2 min jab tak project "Ready" na ho

### Step 2 — Ye 3 values copy karo

Project me: **Project Settings (⚙️) → API**

| Value | Kahan hai | Kya hai |
|---|---|---|
| `Project URL` | Upar, `Project URL` box | `https://xxxx.supabase.co` |
| `anon` `public` key | Niche, `Project API keys` | `eyJ...` se shuru — browser-safe |
| `service_role` key | Same jagah, **eyebrows icon (👁) par click** karke reveal | `eyJ...` se shuru — **SECRET, kisi ko share mat karna, chat me bhi sirf trust par hi bhejna** |

### Step 3 — Values bhejo (ya khud .env daalo)

Option A (easy): ye 3 values developer (Arena session) ko bhej do — wo `.env`
wire kar dega, migrations laga dega, test kar ke Vercel ke liye exact env
list de dega.

Option B (khud karo): `.env` file me daalo:

```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

### Step 4 — Database tables banao (SQL Editor, 1 min)

**Sabse easy tareeka (recommended):**

1. Supabase Dashboard → left menu me **SQL Editor** → **New query**
2. Repo me jo file hai `supabase/dashboard_setup.sql` — uska **poora content**
   paste karo (ye saari 13 migrations + RLS policies ka combined, correct order
   me hai)
3. **Run** dabao → saari statements green tick ke saath complete honi chahiye

(Alternative: Supabase CLI — `npx supabase login` → `npx supabase link --project-ref
xxxx` → `npx supabase db push`. CLI fresh project par alphabetical order ki
vajah se fail ho sakta hai isliye dashboard ka tareeka safe hai.)

### Step 5 — Supabase dashboard me auth settings (2 min)

**Authentication → Settings** me check karo:

- **Enable Email**: ON
- **Confirm email**: ON rakhna (real users ke liye sahi hai; code real email
  me jayega — ab "demo inbox" nahi dikhega)
- **Site URL**: aapki live site ka URL (e.g. `https://school-connect-xyz.vercel.app`)

**Authentication → URL Configuration**:

- Site URL: aapki live URL
- Redirect URLs: aapki live URL (SPA hai to `https://aapki-site.vercel.app/**` bhi add karo)

### Step 6 — Vercel me env daalo aur redeploy

Vercel Dashboard → aapka project → **Settings → Environment Variables** →
**Production** me ye add karo (dev/staging bhi same):

```
VITE_SUPABASE_URL        (Project URL)
VITE_SUPABASE_ANON_KEY   (anon key)
SUPABASE_URL             (Project URL)
SUPABASE_ANON_KEY        (anon key)
SUPABASE_SERVICE_ROLE_KEY(service role key)
SUPABASE_STORAGE_BUCKET  (uploads)
```

Phir **Deployments → latest → Redeploy**.

✅ Bas. Users ke liye real email+password login chal gaya.

---

## Phase 2 — "Continue with Google" (one-click Gmail login)

Ye chahiye kyunki Google OAuth ka registration sirf aapke Google account me
hota hai — koi doosra nahi kar sakta.

### Step 1 — Google Cloud Console (5 min)

1. [https://console.cloud.google.com/apis/credentials](https://console.cloud.google.com/apis/credentials)
2. Koi project select/banao
3. **Credentials → Create Credentials → OAuth client ID**
   - Application type: **Web application**
   - **Authorized JavaScript origins**: aapki live URL (exact, e.g. `https://school-connect-xyz.vercel.app`)
   - **Authorized redirect URI**: `https://xxxx.supabase.co/auth/v1/callback`
     (`xxxx` = aapke Supabase project ka URL ka domain)
4. **Create** → Client ID + Client Secret copy karo

### Step 2 — Supabase dashboard me Google provider

**Authentication → Providers → Google → Enable** → Client ID + Secret paste →
**Save**.

✅ Redeploy nahi chahiye — abhi kaam karega. "Continue with Google" real
Google sign-in karega.

---

## Phase 3 — Real SMS OTP (phone number se login)

Abhi phone login demo me code screen par dikhata hai. Real SMS ke 2 options:

### Option A — Firebase (FREE, recommended)

1. [https://console.firebase.google.com](https://console.firebase.google.com) →
   project banao
2. **Build → Authentication → Sign-in method → Phone → Enable**
3. **Project settings (⚙️) → General → Your apps → Web app (</>)** →
   register karo → jo config dikhe usme se ye 6 values copy karo:
   `apiKey`, `authDomain`, `projectId`, `storageBucket`,
   `messagingSenderId`, `appId`
4. `.env` / Vercel me daalo:

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...-firebaseapp.com
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
FIREBASE_PROJECT_ID=...
```

✅ Ab phone number pe **real SMS** jayega (reCAPTCHA bot-check ke saath).

### Option B — Twilio (paid)

Supabase **Authentication → Providers → Phone** me Twilio number configure
karo (Twilio number ~$1/month + per-SMS cost).

---

## Quick status checker

Koi bhi user/site par login card kholo:

- Chip par **"Supabase SMS"** ya **"Firebase SMS"** likha hai → real providers
  active hain
- **"Demo SMS · local inbox"** → phir bhi demo mode (env values check karo)
- Google button pe koi "demo mode" notice nahi hai → Google provider ready
