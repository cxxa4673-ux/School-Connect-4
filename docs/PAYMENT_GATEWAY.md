# Book Store — payment gateway system

Store ka backend **gateway-agnostic** hai. Aaj manual/offline chal raha hai,
kal koi bhi gateway (Razorpay / Stripe / Cashfree / PayU) 10 minute me jud
jata hai — **store ka UI, order, entitlement, review aur earning ka code
badalna nahi padta**.

## Layers

| Layer | File | Kaam |
|---|---|---|
| Types | `src/types.store.ts` | Order / Review / Payout shapes, paise ↔ rupee, `PLATFORM_FEE_PCT` |
| Gateway contract | `src/services/payments/types.ts` | `PaymentGateway` interface (createIntent / verifyPayment / refund) |
| Registry | `src/services/payments/index.ts` | `registerPaymentGateway()`, `getActiveGateway()` |
| Default gateway | `src/services/payments/manualGateway.ts` | Free = turant settle, Paid = offline settle (seller mark karta hai) |
| Template | `src/services/payments/adapters/razorpay.template.ts` | Ready-made Razorpay adapter — copy + ek line register |
| Business logic | `src/services/storeService.ts` | Order, entitlement, rating, seller earnings, payout |
| **Server routes** | `src/server/paymentRoutes.ts` | `/api/payments/status`, `/razorpay/order`, `/razorpay/verify`, `/razorpay/refund` |

## Razorpay ab **bas keys** maangta hai

Server side poora likha ja chuka hai (`src/server/paymentRoutes.ts`) — Razorpay
order banana, HMAC signature verify karna aur refund, sab. Sirf env keys daalo:

```
RAZORPAY_KEY_ID=rzp_live_xxx
RAZORPAY_KEY_SECRET=xxx
VITE_RAZORPAY_KEY_ID=rzp_live_xxx
```

Pehli key ke saath hi `GET /api/payments/status` `active: 'razorpay'` batata hai
aur `src/services/payments/index.ts` me `registerPaymentGateway(razorpayGateway)`
line uncomment karne par client checkout live ho jata hai. Keys hatado to site
wapas manual (offline) mode par — kuch toota nahi.

## Naya gateway jodne ke 3 step

1. `src/services/payments/adapters/razorpay.template.ts` ko `razorpay.ts` naam
   se copy karo.
2. `src/services/payments/index.ts` me:
   ```ts
   import { razorpayGateway } from './adapters/razorpay';
   registerPaymentGateway(razorpayGateway);
   ```
3. Env keys daalo (`VITE_RAZORPAY_KEY_ID`, server par `RAZORPAY_KEY_SECRET`).

`getActiveGateway()` khud configured gateway chunega; keys na hone par manual
gateway par chalta rahega (site kabhi tootegi nahi).

## Paisa ka hisaab

- Sab kuch **integer paise** me (`₹299 = 29900`) — float ki galti nahi.
- Platform commission: `PLATFORM_FEE_PCT` (abhi **15%**), order ke andar
  `platformFeePaise` aur `sellerEarningPaise` **store** ho jate hain — fee
  baad me badal do to purane orders ka hisaab wahi rahega.
- Seller panel earning dikhata hai: gross, commission, net.

## Order lifecycle

```
created → pending → paid        (free = seedha paid)
              ↘ failed / cancelled
paid → refunded                 (gateway.refund() jodne par)
```

- `paid` hone par hi student ko access milta hai (`entitledItemIds`).
- **Rating sirf paid order par** — ek order, ek rating (`canReview`).

### Order cancel (`POST /api/payments/store/orders/cancel`)

Seller payment na aane par pending order cancel karta hai. Server par hota hai
kyunki buyer ki row ko sirf service-role chhoo sakta hai.

| Case | Jawab |
|---|---|
| Caller us item ka seller/author hai | `200 {ok:true, status:'cancelled'}` |
| Koi doosra | `403 not_your_book` |
| Order `pending`/`created` nahi (paid/refunded) | `409 not_cancellable` — access kabhi nahi chhinta |
| Cloud keys nahi | `503 service_unavailable` (UI local device log se chalta rehta hai) |

Client (SellerPanel) device order log turant update karta hai, phir route call
karta hai — isliye offline/local mode me bhi cancel turant dikhta hai.

## Seller panel me kya dikhta hai

`src/components/store/SellerPanel.tsx` (sidebar → **Meri Books / Bikri**):

- **Kul bikri / aapki kamai** (platform fee ke baad), books, average rating
- **Payout** — kitna pending, kitna bhej diya gaya (`payoutSummary`)
- **Payment gateway** — `GET /api/payments/status` se: kaunsa gateway live hai
  aur kaunsa configure nahi hua. Keys server par lagne ke baad yahi row
  apne aap **Live** ho jati hai; checkout student ko wahi dikhta hai.
- **Payment pending** list → "Payment received" se offline/UPI settlement

## Book upload (link ke saath-saath)

Library → **Upload / manage material** me:

- **PDF upload karo** — file `/api/uploads` par jati hai (Firebase → Supabase
  Storage fallback) aur usi ka URL item me save hota hai (PDF-only, 10MB tak).
- **ya link paste karo** — Drive/website ka link bhi chalta hai.
- Book Store me publish karte waqt wahi URL student ko milta hai.

## Database

`supabase/dashboard_setup.sql` (aur `public/dashboard_setup.sql` sync ke baad):

- `store_orders` — buyer/seller dono ko RLS se apne records dikhte hain
- `store_reviews` — sab padh sakte hain, likhne wala sirf apne order par
- `store_payouts` — seller ki earning/payout records

**Deploy ke baad ye SQL ek baar chalana zaroori hai**, warna store ke cloud
saves chupchap fail honge (app local cache se chalti rahegi).
