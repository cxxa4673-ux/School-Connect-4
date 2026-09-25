# Institute Discovery — kaise kaam karta hai

School-Connect me ab **students/parents coaching institutes online khoj sakte hain** —
Achhesir ke discovery model jaisa, par aapke CBT/AI platform ke andar.

## Poora flow (kisne kya kiya)

```
1. INSTITUTE ADMIN
   └─ Dashboard → "🌐 Public Profile" tab
      ├─ 🟢 Auto data pehle se bhara hai (naam, city, phone, batches, timing, faculty)
      ├─ 🟡 Sirf 5 cheezein bharta hai: About, Facilities, Results, Full address,
      │     District+State  (+ optional: har batch me Fees & Seats)
      └─ "Review ke liye bhejein" → status: pending ⏳

2. PLATFORM ADMIN (aap)
   └─ Admin Console (?view=admin-console) → Approve ✅ / Reject ❌ (reason ke saath)

3. STUDENT / PARENT (login zaroori NAHI)
   └─ "Explore Institutes" (?view=institutes) → search + filters
      └─ Profile khole (?view=institute-profile&ins=<id>)
         ├─ ✋ "Join Request" → institute admin ke "Join Requests" tab me
         │     Approve hone par student AUTOMATIC enrol (ID type karne ki zaroorat nahi)
         ├─ 💬 WhatsApp enquiry (wa.me direct link)
         └─ ⭐ Review — SIRF enrolled (verified) students/parents
```

## IMPORTANT: purana ID system waise ka waisa hai

`SC-INS-9812` type karke join karna **ab bhi kaam karta hai** — Join Request uske
UPAR ek naya darwaza hai, replacement nahi.

## Kya public dikta hai, kya NahI

| Public (directory/profile par) | Private (kabhi nahi dikhta) |
|---|---|
| Naam, type, VERIFIED badge | Contact email |
| City, district, state, full address | Enrolled students ki list/roster |
| Phone/WhatsApp | Teacher account IDs |
| Batches: naam, exam, class, timing, seats bachi, fees (agar publish ki) | Koi bhi internal analytics |
| About, facilities, results, reviews | |

## Setup (deployer ke liye)

1. **SQL:** `supabase/migrations/032_institute_discovery.sql` apne Supabase project me
   run karo (SQL editor me paste → Run). Ye 3 kaam karta hai:
   - `institution_profile` me public-listing columns
   - `join_requests` table (RLS locked — sirf server likhta hai)
   - `institution_reviews` table (RLS locked)
2. **Env (Vercel):** `PLATFORM_ADMIN_EMAIL=aapka@email.com`
   (ya comma-separated `PLATFORM_ADMIN_EMAILS`). Bas — is email se login karne par hi
   Admin Console dikhega. Khali chhoda to koi approvals nahi ho payenge.
3. Bas. Koi naya signup step nahi, koi hardcoded data nahi.

## Honest failure states (koi fake data nahi)

- Backend/Supabase configure nahi → directory "abhi available nahi" kehti hai
- Migration apply nahi → server `MIGRATION_MISSING` 503 deta hai (empty queue se different)
- Koi institute approved nahi → "Abhi koi institute listed nahi hai"
- .env file repo me NAHI hai — `.env.example` padho, keys Vercel me daalo

## Files

| Kya | Kahan |
|---|---|
| Public directory + profile UI | `src/components/discovery/` |
| Admin console UI | `src/components/admin/AdminConsoleView.tsx` |
| Institute ke 2 dashboard tabs | `src/components/dashboard/PublicProfilePanel.tsx`, `JoinRequestsPanel.tsx` |
| API client | `src/services/discoveryService.ts` |
| Server routes | `server.ts` → `/api/institutions/public*`, `/api/institution-join/*`, `/api/institution-review`, `/api/platform-admin/*` |
| SQL | `supabase/migrations/032_institute_discovery.sql` |
