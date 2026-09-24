# Book Store — payment gateway system

Store ka backend **gateway-agnostic** hai. Aaj manual/offline chal raha hai,
kal koi bhi gateway (Razorpay / Stripe / Cashfree / PayU) 10 minute me jud
jata hai — **store ka UI, order, entitlement, review aur earning ka code
badalna nahi padta**.

## Layers

| Layer | File | Kaam |
|---|---|---|
| Types | `src/types/store.ts` | Order / Review / Payout shapes, paise ↔ rupee, `PLATFORM_FEE_PCT` |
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

## Database

`supabase/dashboard_setup.sql` (aur `public/dashboard_setup.sql` sync ke baad):

- `store_orders` — buyer/seller dono ko RLS se apne records dikhte hain
- `store_reviews` — sab padh sakte hain, likhne wala sirf apne order par
- `store_payouts` — seller ki earning/payout records

**Deploy ke baad ye SQL ek baar chalana zaroori hai**, warna store ke cloud
saves chupchap fail honge (app local cache se chalti rahegi).
