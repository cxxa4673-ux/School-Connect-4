# Plan & Payment Operations Center — Implementation Plan

## User's Core Ideas (improved & structured)

1. **Plan On/Off Toggle** — Each plan gets a kill-switch. Admin can pause a plan before editing prices to avoid conflicts with simultaneous purchases.
2. **Race-condition safety** — If payment starts before the toggle is flipped off, that purchase completes with the old price/plan.
3. **Unified Admin Tab** — A single "Plan & Payment" tab in the admin panel where all plans, payments, and analytics live.
4. **Per-plan analytics** — Track free→paid conversion, free usage, paid usage, revenue per plan.
5. **Legal page updates** — Privacy, Refund, and Terms pages reflect the new plan management rules.

---

## 1. Plan On/Off Toggle (Kill-Switch)

### Data Model Changes (`src/lib/monetization.ts`)

Add `enabled: boolean` to `IndependentPlanConfig`:

```typescript
export interface IndependentPlanConfig {
  id: string;
  band: 'junior' | 'senior';
  durationId: PlanDurationId;
  durationLabel: string;
  durationDays: number;
  priceInr: number;
  mrpInr: number;
  badge: string;
  visible: boolean;     // already exists — hides from storefront
  enabled: boolean;     // NEW — controls purchasability
}
```

- `visible` = hides the plan from the storefront UI (already exists)
- `enabled` = NEW: when `false`, the plan is **paused for new purchases**. Existing subscribers keep their access. The plan card shows "Paused" badge. Admin can edit prices freely while paused.
- Teacher plan gets a top-level `enabled: boolean` in `IndependentTeacherPlanConfig`.

### Storefront Enforcement (`src/services/monetizationService.ts`)

In `checkAndConsumeAiQuota()` and any plan-purchase function:
- Add a guard: if `plan.enabled === false`, reject purchase with a clear message: "This plan is currently paused. Please choose another plan or try again later."
- The guard checks at the moment of purchase — if payment already started (order created), it completes. Only **new** purchases are blocked.

### Admin UI (`src/components/admin/AdminMonetizationPanel.tsx`)

In the plan card grid (Section 1A), add a toggle switch:
- **ON (green)**: Plan is active — users can buy
- **OFF (red/gray)**: Plan is paused — no new purchases. Price fields become editable without conflict.
- Show a badge: "Active ✓" or "Paused 🔒"
- When toggling OFF, show a confirmation: "Plan paused. New purchases are blocked. Existing subscribers keep access. You can now safely edit prices."
- When toggling ON, show: "Plan active. Users can now purchase at the current price."

### Race-Condition Safety

The purchase flow in `server.ts` (AI/plan endpoints):
1. Order is created with the **current** plan config at the time of creation
2. The plan's `enabled` flag is checked at order creation time
3. If the toggle is flipped OFF after order creation but before payment completion, the order still completes — the purchase was initiated under the old rules
4. This is achieved by checking `enabled` only at the **start** of the purchase flow, not at payment confirmation

---

## 2. Unified "Plan & Payment" Admin Tab

### New Panel: `AdminPlanPaymentPanel.tsx`

A dedicated tab in the admin console that combines:

#### Sub-Tab A: "All Plans" (Overview Grid)
- Cards for every plan (junior + senior + teacher)
- Each card shows: Plan name, Price, MRP, Status (Active/Paused/Hidden), On/Off toggle, Stats (purchases, revenue, conversion)
- Quick actions: Pause/Resume, Edit Price (inline), View Analytics
- Color-coded status strip at top: "8 Active · 2 Paused · 0 Hidden"

#### Sub-Tab B: "Payments" (Unified Order List)
- All payments from all sources: plan purchases, store orders, seat payments, AI booster
- Filter by: Plan type, Status (paid/pending/failed/refunded), Date range, User
- Each row: User, Plan/Item, Amount, Status, Date, Payment method
- Summary bar: "Today: ₹X · This Week: ₹Y · This Month: ₹Z"
- Export button (CSV download)

#### Sub-Tab C: "Analytics" (Per-Plan Dashboard)
- **Conversion funnel**: 
  - Free users → saw plan → clicked → paid → active
  - Free → Paid conversion rate per plan
- **Revenue by plan**: 
  - Plan revenue (total, this month, this week, today)
  - Revenue share % (pie/bar)
  - Cost breakdown (AI tokens, storage, etc.)
  - Net profit per plan
- **Free usage tracking**:
  - Free period users per plan
  - Free → Paid upgrades
  - Free retention rate (still active after N days)
- **Cohort analysis** (simple):
  - Users who joined free in month X → % upgraded to paid
  - Users who bought plan Y → % still active after 30/60/90 days

#### Sub-Tab D: "Earnings" (Revenue Summary)
- Total platform earnings (all sources)
- Breakdown by source: Plan purchases, Store commission, Seat payments, AI booster
- Monthly trend (simple bar chart or table)
- Top 5 earning plans
- Payment gateway breakdown (if applicable)

---

## 3. Analytics Data Collection

### New Data Structure (`src/lib/monetization.ts`)

```typescript
export interface PlanAnalyticsEntry {
  planId: string;
  date: string;          // ISO date
  freeUsersSeen: number;
  freeUsersStarted: number;
  purchases: number;
  revenueInr: number;
  refundsInr: number;
  upgradesFromFree: number;
}

export interface PlanAnalyticsSummary {
  totalPurchases: number;
  totalRevenueInr: number;
  totalRefundsInr: number;
  freeToPaidUpgrades: number;
  freeConversionRate: number;
  activeSubscribers: number;
  churnRate: number;
}
```

### Tracking Functions (`src/services/monetizationService.ts`)

- `trackPlanPurchase(planId, userId)` — records a purchase
- `trackPlanRefund(planId, orderId)` — records a refund
- `trackFreeUserStarted(planId, userId)` — records when a free user starts using a plan's features
- `trackFreeToPaidUpgrade(planId, userId)` — records free→paid conversion
- `getPlanAnalytics(planId?)` — returns analytics summary (all plans or single plan)
- `getPlatformEarningsSummary()` — returns total earnings by source

### Server-side tracking (`server.ts`)

- In the plan purchase endpoint: call `trackPlanPurchase`
- In the AI quota endpoint: call `trackFreeUserStarted` for free-tier users
- In the subscription activation endpoint: call `trackFreeToPaidUpgrade` if user had free access before

---

## 4. Legal Page Updates

### `src/data/legalContentEn.ts` & `legalContentHi.ts`

**Privacy Policy** — Add section:
- "Plan Availability & Pricing": Plans may be paused temporarily for maintenance or price updates. Existing subscribers are unaffected.
- "Analytics Collection": We collect anonymous usage data (plan views, purchases, feature usage) to improve our services. No sensitive personal data is shared.

**Refund Policy** — Add section:
- "Plan Paused Mid-Payment": If a plan is paused during your checkout, your payment is processed at the price and plan shown at the time of order creation. If the plan was paused before you started checkout, you will be unable to complete the purchase.
- "Price Changes": Prices may change. Active subscribers keep their locked price until renewal (grandfathering).

**Terms of Service** — Add section:
- "Plan Management": We reserve the right to pause, modify, or discontinue any plan at any time. Existing subscribers retain their benefits until the end of their subscription period.
- "Analytics": We collect data on plan usage, conversion rates, and feature engagement to improve our platform.

---

## 5. Admin Console Integration

### `src/components/admin/AdminConsoleView.tsx`

Add a new tab: **"Plan & Payment"** (or "Monetization") in the admin navigation.

This tab renders the new `AdminPlanPaymentPanel` which internally has sub-tabs:
1. **All Plans** — Overview + toggle + quick stats
2. **Payments** — Unified order list
3. **Analytics** — Per-plan dashboard + conversion funnel
4. **Earnings** — Revenue summary

The existing `AdminMonetizationPanel` remains accessible for detailed plan editing (Section 1A/1B/1C) — the new panel is the **operational overview**.

---

## 6. Implementation Order

### Phase 1: Plan On/Off Toggle (Core Safety)
1. Add `enabled` field to plan types
2. Update default config to set `enabled: true`
3. Add storefront guard in purchase flow
4. Add toggle UI in AdminMonetizationPanel Section 1A
5. Add teacher plan toggle in Section 1B
6. Race-condition safety test (server-side)

### Phase 2: Analytics Data Collection
7. Add analytics types and storage functions
8. Add tracking calls in server.ts (purchase, refund, free usage, upgrade)
9. Add analytics query functions

### Phase 3: Unified Plan & Payment Panel
10. Create `AdminPlanPaymentPanel.tsx`
11. Sub-Tab A: All Plans overview grid
12. Sub-Tab B: Payments unified list
13. Sub-Tab C: Analytics dashboard
14. Sub-Tab D: Earnings summary
15. Wire into AdminConsoleView navigation

### Phase 4: Legal Page Updates
16. Update `legalContentEn.ts` (Privacy, Refund, Terms)
17. Update `legalContentHi.ts` (Hindi versions)

### Phase 5: Verification
18. TypeScript compile check
19. Admin panel visual verification (dev server)
20. Storefront verification (plan pause blocks purchase)
21. Analytics data verification (purchase triggers tracking)

---

## 7. Design Considerations

- **Performance**: Analytics stored in localStorage (same as existing config). For production, migrate to Supabase. The panel should handle empty state gracefully.
- **Privacy**: No sensitive data in analytics — only plan IDs, counts, and amounts. User IDs are stored locally in the subscription, not in analytics.
- **Grandfathering**: Price changes don't affect existing subscribers. The toggle only blocks **new** purchases.
- **Visibility vs Enabled**: 
  - `visible: false` = plan is hidden from storefront entirely
  - `enabled: false` = plan shows but cannot be purchased (paused)
- **Store integration**: The Store (book sales) is separate from Plan purchases. The Payments sub-tab unifies both for a complete earnings view.
