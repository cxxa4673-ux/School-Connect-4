# Library → Book Store → Study (ek hi base, teen darwaze)

Ye document batata hai ki study material ka poora system kaise juda hua hai.
Sab kuch **ek hi store** (`STUDY_REPOSITORY_ITEMS` + `marketplaceItems`) se
aata hai, isliye ek jagah ka badlav poore app me dikhta hai.

```
        ┌───────────────────────── Library (ncert view) ─────────────────────────┐
        │  1) NCERT Hub      — official NCERT books (class → book → chapter → PDF)│
        │     Class 10 (Science/Maths) + Class 11–12 (PCMB); 6–9 ki nayi NCF     │
        │     books ke official codes verify hone par hi add hongi               │
        │  2) School Library — class → subject → chapter → shelves               │
        │     + staff ke liye "Upload / manage material"                         │
        └───────────────┬───────────────────────────────────────────────┬────────┘
                        │ ek hi store                                    │ publish
                        ▼                                                ▼
   Study (study view)                                     Book Store (book-store view)
   · Explore  = poora material                            · global books, free ya paid
   · Meri Study = jo liya/kharida                          · FREE / PAID · ₹ badge
   · AI: formula sheet, quiz, practice                      · rating sirf kharidne wale ki
                        ▲                                                │
                        └────────── kharidne par Meri Study me ──────────┘

   Seller panel (seller-panel view) — teacher / institution admin
   bikri · kamai (platform fee ke baad) · rating · payout · payment confirm · gateway status
```

## Kaun kya dekhta hai

| Role | Library | Upload/manage | Book Store | Meri Study | Seller panel |
|---|---|---|---|---|---|
| Independent student | NCERT + global material | nahi | sab books | jo liya | nahi |
| School student | NCERT + **apne school** ka material + global | nahi | sab books | jo liya | nahi |
| Teacher | sab classes browse | **haan** (school ke bachon ke liye; Book Store par publish bhi) | haan | — | **haan** |
| Institution admin | sab classes browse | **haan** (school ya "sabhi" choose kar sakta hai) | haan | — | **haan** |

School ka material (`audience: 'school'` + `schoolId`) **kabhi** dusre school ke
bachon ko nahi dikhta — Library, Study, PYQ strip, dashboard count, sab jagah.

### Mobile bottom bar

Mobile par neeche wala bar **Home · Study & PYQ · AI Mentor · Chat · Library** hai.
Pehle wahan *Profile* tab tha, par wo bekaar tha — profile top-bar ke avatar aur
sidebar dono se ek tap me khulta hai, aur bottom bar me ek hi jagah bachti hai to
wahan asli destination honi chahiye. Wahi jagah ab **Library** ko mili (yahi base
hai). Tab role-allow-list se bandha hai: `ncert` view jinke paas hai (student,
teacher, institution admin) unhe dikhta hai; **parents** ko nahi (unke paas
Library page hi nahi, aur unka profile bhi top bar me hai).

### Shelves — jo zyada use hoti hai wo pehle

Study aur Library dono me shelf chips ek hi row me hoti hain (All · Books · Guides ·
Notes · Concept Maps · Formula Sheets · Practice · Revision Papers) aur har student
ka kaam alag hota hai. Isliye chip ka apna tap-count per account yaad rakhte hain
aur row usi hisaab se sajti hai: `All` hamesha pehla (wo reset hai), uske baad
sabse zyada use wali shelf, barabar hone par purana order (row naache nahi).

- Yaaddasht: `sc_shelf_usage_v1::<userId>` (device + account dono). Demo/anon ke
  liye `::anon`. Storage band ho to page chalta rehta hai, bas order default.
- Dono page **ek hi** key use karte hain, isliye Study me kholi shelf Library me
  bhi aage hoti hai.
- Chip par hover title: "Revision Papers — tumne 3 baar khola, isliye aage hai".

## Material ka shape

`ResourceItem` (src/types.ts) — Library/Store ke liye ye extra fields:

| Field | Kaam |
|---|---|
| `classLevel` | 'Class 11' / 'Class 12' — class filter |
| `subject` | Physics / Chemistry / Mathematics / Biology |
| `chapter`, `chapterNumber` | NCERT chapter (ya apna chapter) |
| `audience` | `'school'` (sirf us school ko) / `'global'` |
| `schoolId` | kis school ka upload |
| `price` | `'Free'` ya `'₹299'` |
| `storeVisible` | Book Store me listed hai ya nahi |
| `approvalStatus` | `'draft'` / `'approved'` / `'rejected'` (publish checklist) |
| `rating`, `totalRatings` | average + kitne logon ne rating di |
| `sellerId` | bechne wala (authorId ke saath) |

## Publish ka rasta (staff)

Library → **Upload / manage material**:

1. Title, type (Book/Guide/Notes/Concept Map/Formula Sheet/Practice Set/Revision Paper/Test Series)
2. Class 6–12, subject, NCERT chapter (ya apna chapter) — **subject list class
   se aati hai**: Class 6–10 me NCERT ke paas ek hi Science book hoti hai,
   isliye wahan `Science` + `Mathematics`, aur 11–12 me
   Physics/Chemistry/Mathematics/Biology
3. **PDF upload karo** (file storage) **ya** link paste karo
4. Book Store me bechna hai to: **price** (`Free` / `299`) + "Book Store me publish karo"
5. Auto-checklist: naam/type/subject/class/valid link zaroori; **NCERT material
   paid nahi ho sakta**; paid book par author ka naam chahiye

Checklist fail hone par listing draft rehti hai (adhuri cheez store me nahi jati).

## Kharidne ka flow

1. Student **Book Store** me: class/subject chips + search + sort
2. `Free me lo` / `Kharido ₹299` → order banta hai
   (`store_orders`; free = turant `paid`, paid = `pending`)
3. Paid: gateway configured ho to usi ka checkout; warna **offline** —
   seller panel se "Payment received"
4. `paid` hote hi item **Meri Study** me (profile ki `purchasedItems`) —
   Study aur dashboard count turant badal jate hain
5. Rating: sirf jiska **paid order** ho (ek order = ek rating) — lekin **likhi
   hui rating sabko dikhti hai** (store ke detail sheet me "Students ne kya
   likha"). Reviews bhi device log (`sc_store_reviews_v1_all`) + cloud me jate
   hain, warna rating sirf usi phone par atak jati
6. Student **"Mere orders"** me apne har order ka status ek jagah dekhta hai
   (Paid / Payment pending / Cancel hua / Refund) — date aur rakam ke saath.
7. Payment **server par** verify hota hai: `/api/payments/razorpay/verify`
   signature check karke order ko khud `paid` karta hai. Client khud apna order
   `paid` nahi bana sakta (RLS: update sirf seller ka; insert sirf pending ya
   waqai free item ka) — warna browser console se free access mil jata.
8. Paisa na aaye to seller order **cancel** karta hai (`cancelled`):
   - pending list se hat jata hai
   - student ko detail sheet me dikhta hai ki pichhla order cancel hua tha —
     wo **dobara kharid** sakta hai (ek baar cancel hone par item atakta nahi)
   - access sirf `paid` se milta hai, isliye cancel kabhi access cheenta nahi;
     paid order ko cancel karne ki koshish 409 `not_cancellable` deti hai

## Paid content ka file link (privacy)

Paid/school material ka PDF URL `marketplace_items.url` me **nahi** rakha jata —
wo row har signed-in user ko dikhti hai (store catalog), matlab link copy karke
bina kharide padha ja sakta tha. Ab link `store_content` table me rehta hai:

| Kaun dekhe | Kab |
|---|---|
| Kharidne wala | `store_orders` me uska **paid** order ho |
| Author / seller | material usi ka ho |
| Us school ke log | `audience = 'school'` aur `school_id` = uski institution |

UI me link kabhi seedha nahi, `contentUrlFor(item)` se khulta hai (local/demo
mode me wahan `item.url` hi chalta hai kyunki cloud hi nahi hota).
Publish karte waqt LibraryManage paid/school material ka link `store_content`
me likhta hai aur row me khaali chhod deta hai.

## Paisa

- Sab **integer paise** me (₹299 = 29900).
- Platform commission `PLATFORM_FEE_PCT` (abhi 15%) order ke andar store hota
  hai (`platformFeePaise`, `sellerEarningPaise`) — fee baad me badle to purane
  order ka hisaab wahi.
- Payout: seller "Payout maango" dabata hai (claim karne layak = kamai − jo
  maanga ja chuka), record `store_payouts` me pending; platform settle karke
  `paid` karta hai.

## Payment gateway

Poora system **gateway-agnostic** hai — dekho `docs/PAYMENT_GATEWAY.md`.
Razorpay ka server-side code pehle se likha hai; sirf env keys chahiye.
`GET /api/payments/status` batata hai kaunsa gateway live hai (seller panel
yahi dikhata hai).

## Deploy checklist

1. **Naya project:** `public/dashboard_setup.sql` (ya `supabase/dashboard_setup.sql`)
   Supabase par ek baar chalao — isme `store_orders` / `store_reviews` /
   `store_payouts` / `store_content` aur `marketplace_items` ke naye columns hain.
   **Iske bina cloud saves chupchap fail hote hain** (app local cache se chalti
   rahegi).

   **Pehle se chal raha project:** sirf ye do migration chalao —
   `supabase/migrations/034_library_store_metadata.sql` aur
   `supabase/migrations/035_book_store.sql` (dono idempotent hain).
   2026-09-26 tak ye SQL sirf setup script me thi, migration file thi hi nahi —
   isliye har purane project me store ki tables missing thin aur "Publish to
   Store" / order / payout chupchap fail hote the. Verify:
   `npm run check:schema` (drift) aur `npm run test:store-db` (real Postgres RLS).
2. PDF upload ke liye storage configured hona chahiye (`/api/uploads` —
   Firebase Storage ya Supabase Storage).
3. Razorpay on karna ho: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
   `VITE_RAZORPAY_KEY_ID` + registry me 2 line
   (`src/services/payments/index.ts`).

## Code map

| File | Kaam |
|---|---|
| `src/components/study/Library.tsx` | Library shell (NCERT Hub + School Library) |
| `src/components/study/NCERTHub.tsx` | NCERT reader (source cache + retry) |
| `src/components/study/LibraryManage.tsx` | staff upload/manage + PDF upload |
| `src/components/study/ChapterLibraryStrip.tsx` | chapter ka material (PYQ, syllabus) |
| `src/components/study/StudyHub.tsx` | Study: Explore + Meri Study + AI |
| `src/components/store/BookStore.tsx` | global store (badge, rating, sort) |
| `src/components/store/SellerPanel.tsx` | bikri, kamai, payout, gateway status |
| `src/components/dashboard/LibraryQuickCard.tsx` | dashboard ke teen tiles |
| `src/lib/libraryScope.ts` | class/subject/chapter + school scoping + shelves |
| `src/lib/storeScope.ts` | store listing rules, filters, publish checklist |
| `src/lib/libraryFocus.ts` | "Library me kholo" hand-off |
| `src/lib/shelfUsage.ts` | shelf chips ki per-account yaaddasht + ordering |
| `src/components/layout/MobileBottomNavigation.tsx` | mobile bottom bar (Library tab, role-gated) |
| `src/services/storeService.ts` | order, entitlement, rating, earning, payout |
| `src/services/payments/` | gateway contract + registry + manual + Razorpay |
| `src/server/paymentRoutes.ts` | server-side order/verify/refund/mark-paid/cancel |
| `supabase/dashboard_setup.sql` | tables + RLS (orders, reviews, payouts, paid content) |
| `supabase/migrations/034_library_store_metadata.sql` | `marketplace_items` ke library/store columns |
| `supabase/migrations/035_book_store.sql` | store tables + RLS + rating trigger (same as setup script) |
| `scripts/check-store-migrations.mjs` | `npm run test:store-db` — RLS money rules, real Postgres |
| `src/lib/uploadGuard.ts` | upload ke asli bytes check (HTML/SVG reject) |
| `src/server/ncertProxy.ts` | NCERT proxy + redirect/SSRF guard |
