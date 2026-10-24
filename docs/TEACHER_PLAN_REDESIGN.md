# Master Plan — Admin Panel Restructure

## Current State (Kahan Kahan Hai)

### Data Model (`src/lib/monetization.ts`)
| Structure | Current | Action |
|---|---|---|
| `IndependentTeacherPlanConfig` | Free/Pro teacher plan | ❌ DELETE |
| `SchoolSlabConfig` | Track 1/Track 2 pricing | ❌ REPLACE with 3-tier A/B/C |
| `MonetizationFeatureSpec` | 24 features, no lock flag | ➕ ADD `institutionOnly?: boolean` |
| `PlatformMonetizationConfig.teacherPlan` | Teacher plan config | ❌ REMOVE field |
| `PlatformMonetizationConfig.schoolSlabs` | Track-based slabs | ❌ REPLACE with `schoolPlans: SchoolPlanConfig[]` |

### Admin Panel UI (`AdminMonetizationPanel.tsx`)
| Section | Current | Action |
|---|---|---|
| Tab switcher | 3 tabs (Student/Teacher/Dependent) | ❌ REMOVE Teacher tab → 2 tabs |
| Section 1A | Student plans (Junior/Senior + AI Booster) | ✅ Keep |
| Section 1B | Teacher plan (Free vs Pro) | ❌ DELETE entirely |
| Section 1C | Global 24-feature quotas | ✅ Keep + add institutionOnly badges |
| Standard Slabs | Track 1 (1-10) / Track 2 (9-12) pricing | ❌ REPLACE with 3 plan cards A/B/C |
| Custom Builder | School seat manager | ✅ Keep (minor changes) |
| Usage X-Ray | School search + reports | ✅ Keep |

---

## Phase 1: Data Model Changes

### 1.1 Remove Teacher Plan
- Delete `IndependentTeacherPlanConfig` interface
- Remove `teacherPlan` field from `PlatformMonetizationConfig`
- Remove `teacherPlan` from `DEFAULT_MONETIZATION_CONFIG`

### 1.2 Add `institutionOnly` Flag
In `MonetizationFeatureSpec`:
```typescript
institutionOnly?: boolean;  // True = sirf institution-linked accounts access kar sakte hai
```

Set on 4 features:
- Feature 1: `activeStudentSeats` → `institutionOnly: true`
- Feature 4: `maxBatches` → `institutionOnly: true`
- Feature 17: `classroomTestsPerBatchMo` → `institutionOnly: true`
- Feature 25 (new): `bookPublishingAccess` → `institutionOnly: false` (open for all)

Wait — book publishing is OPEN for all. So only 3 features get `institutionOnly: true`:
- Feature 1: Active Student Seats
- Feature 4: Active Batches
- Feature 17: Teacher Classroom Tests

### 1.3 Replace School Slabs with 3-Tier Plans

```typescript
export type SchoolPlanTier = 'A' | 'B' | 'C';

export interface SchoolPlanConfig {
  id: 'plan_a' | 'plan_b' | 'plan_c';
  tier: SchoolPlanTier;
  name: string;        // "Starter" / "Complete" / "Pro"
  monthlyPricePerSeatInr: number;
  yearlyPricePerSeatInr: number;
  teacherCount: number;           // 2 / 5 / 10
  // Feature limits (checkboxes in admin)
  booksChaptersPerSubject: number;  // 2 / 999 / 999
  pyqDailyLimit: number;            // 15 / 9999 / 9999
  aiChatDaily: number;              // 10 / 50 / 50
  aiStudyToolsDaily: number;        // 3 / 15 / 15
  photoDoubtDaily: number;          // 0 / 4 / 4
  aiVoiceDaily: number;             // 0 / 4 / 4
  callsDailyMinutes: number;        // 10 / 30 / 30
  customTestsPerMonth: number;      // 0 / 10 / 30
  analyticsHistoryDays: number;     // 7 / 30 / 90
  // No storage limit — unlimited
}
```

### 1.4 Update Institution License
```typescript
export interface InstitutionLicenseConfig {
  // ... existing fields
  planTier: SchoolPlanTier;  // Replaces slabId
  // ... rest unchanged
}
```

---

## Phase 2: Admin Panel UI Changes

### 2.1 Tab Switcher → 2 Tabs

**Before:** 3 tabs (Student | Teacher | School)
**After:** 2 tabs (Student Plans | School / Institute)

```tsx
<Chip selected={mainTab === 'student'} onClick={() => setMainTab('student')}>
  <Sparkles className="h-4 w-4" />
  Student Plans
</Chip>
<Chip selected={mainTab === 'dependent'} onClick={() => setMainTab('dependent')}>
  <Building2 className="h-4 w-4" />
  School / Institute
</Chip>
```

### 2.2 Remove Section 1B (Teacher Plan)

Delete lines 735-997 (entire teacher tab content).
- No teacher pricing
- No teacher free/pro toggle
- No teacher feature limits

### 2.3 Update Section 1C (Global Quotas)

Add visual indicator for `institutionOnly` features:

```tsx
{spec.institutionOnly && (
  <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-300">
    Institution Only
  </span>
)}
```

Add note at top:
> "Independent teachers get free student limits automatically. These 3 features (marked Institution Only) unlock only when a teacher links to an institution."

### 2.4 Replace Standard Slabs with 3 Plan Cards

**Before:** 4 slab cards with Track 1/Track 2 pricing (8 price inputs each)
**After:** 3 plan cards (A/B/C) with clean pricing

```tsx
{/* 3 Plan Cards */}
<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
  {/* Plan A — Starter */}
  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
    <h3 className="text-sm font-bold text-slate-100">📦 Starter (A)</h3>
    <p className="mt-1 text-2xl font-extrabold text-slate-100">₹49<span className="text-xs text-slate-500">/mo</span></p>
    <div className="mt-3 space-y-1.5 text-xs text-slate-400">
      <p>2 books chapters/subject</p>
      <p>15 PYQ/day</p>
      <p>10 AI msgs/day</p>
      <p>3 AI tools/day</p>
      <p>2 teachers</p>
    </div>
    <input aria-label="Plan A monthly price" ... />
  </div>

  {/* Plan B — Complete (Highlighted) */}
  <div className="rounded-2xl border-2 border-emerald-600/50 bg-emerald-950/20 p-5">
    <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">⭐ MOST POPULAR</span>
    <h3 className="mt-2 text-sm font-bold text-slate-100">Complete (B)</h3>
    <p className="mt-1 text-2xl font-extrabold text-emerald-300">₹99<span className="text-xs text-slate-500">/mo</span></p>
    <div className="mt-3 space-y-1.5 text-xs text-slate-300">
      <p>✅ All books (999 chapters)</p>
      <p>✅ Unlimited PYQ</p>
      <p>✅ 50 AI msgs/day</p>
      <p>✅ Photo doubt (4/day)</p>
      <p>✅ Voice AI (4/day)</p>
      <p>✅ 10 tests/month</p>
      <p>✅ 5 teachers</p>
    </div>
  </div>

  {/* Plan C — Pro */}
  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
    <h3 className="text-sm font-bold text-slate-100">Pro (C)</h3>
    <p className="mt-1 text-2xl font-extrabold text-slate-100">₹149<span className="text-xs text-slate-500">/mo</span></p>
    <div className="mt-3 space-y-1.5 text-xs text-slate-400">
      <p>Everything in B</p>
      <p>✅ 30 tests/month</p>
      <p>✅ 10 teachers</p>
      <p>✅ 90-day analytics</p>
    </div>
  </div>
</div>
```

### 2.5 Per-Student Plan Assignment Table

Below the 3 plan cards, show a table:

```tsx
<table className="w-full text-sm">
  <thead>
    <tr>
      <th>Student</th><th>Class</th><th>Plan</th><th>Price</th><th>Action</th>
    </tr>
  </thead>
  <tbody>
    {students.map(s => (
      <tr>
        <td>{s.name}</td>
        <td>{s.class}</td>
        <td>{s.plan}</td>
        <td>₹{s.price}/mo</td>
        <td>
          <select value={s.plan} onChange={...}>
            <option value="A">Plan A (₹49)</option>
            <option value="B">Plan B (₹99)</option>
            <option value="C">Plan C (₹149)</option>
          </select>
        </td>
      </tr>
    ))}
  </tbody>
</table>
```

### 2.6 Custom Builder Changes

- Replace `slabId` dropdown with `planTier` dropdown (A/B/C)
- Remove Track 1/Track 2 options
- Keep seat management, offline payment, top-up

### 2.7 Remove Storage Limits

- Remove `storageMbPer50Seats` from `SchoolSlabConfig` (deleted)
- Remove storage inputs from all UI sections
- Remove `freeStorageMb` / `proStorageMb` from teacher plan (deleted)
- Storage = unlimited everywhere

---

## Phase 3: Teacher Experience Changes

### 3.1 Solo Teacher (Unlinked)
- All features = free student limits (auto, from Section 1C)
- 3 `institutionOnly` features show lock icon
- Show CTA: "🔗 Connect to an institution to unlock student management, batch creation & classroom tests"
- Book publishing: ✅ available

### 3.2 Institution-Linked Teacher
- All features = institution plan limits (A/B/C based on institution's plan)
- All features unlocked
- No separate teacher settings

---

## Phase 4: Implementation Order

### Step 1: Data Model (no UI changes)
1. Add `institutionOnly?: boolean` to `MonetizationFeatureSpec`
2. Set `institutionOnly: true` on features 1, 4, 17
3. Delete `IndependentTeacherPlanConfig` interface
4. Create `SchoolPlanConfig` interface (3 tiers A/B/C)
5. Replace `schoolSlabs` with `schoolPlans` in `PlatformMonetizationConfig`
6. Remove `teacherPlan` from config
7. Update `DEFAULT_MONETIZATION_CONFIG`
8. Update `ensureInstitutionLicense`, `computeInstituteUsageXRay` etc.
9. TypeScript check

### Step 2: Admin Panel UI
1. Remove Teacher tab from switcher → 2 tabs
2. Delete Section 1B content
3. Add `institutionOnly` badges in Section 1C
4. Replace Standard Slabs with 3 Plan Cards
5. Add per-student assignment table
6. Update Custom Builder (planTier dropdown)
7. Remove storage limit inputs
8. TypeScript check

### Step 3: Teacher/Student Frontend
1. Feature gating logic for `institutionOnly` features
2. Solo teacher lock UI + CTA
3. Institution-linked teacher full access

---

## Summary of Changes

| File | Change |
|---|---|
| `src/lib/monetization.ts` | Delete `IndependentTeacherPlanConfig`, add `institutionOnly` flag, create `SchoolPlanConfig`, replace `schoolSlabs` with `schoolPlans`, remove `teacherPlan` |
| `src/services/monetizationService.ts` | Update load/save for new config shape |
| `src/components/admin/AdminMonetizationPanel.tsx` | Remove Teacher tab + Section 1B, replace Standard Slabs with 3 Plan Cards, add assignment table, remove storage inputs |
| Frontend teacher pages | Add `institutionOnly` lock UI |
| Frontend school pages | Replace slab selection with plan A/B/C selection |

---

## Final Plan Pricing (20% Margin Minimum)

| Plan | Price | Est. Cost | Margin |
|---|---|---|---|
| A — Starter | ₹49/mo | ₹24 | 51% ✅ |
| B — Complete ⭐ | ₹99/mo | ₹68 | 31% ✅ |
| C — Pro | ₹149/mo | ₹72 | 52% ✅ |

| Solo Teacher | Limit |
|---|---|
| All features | = Free Student (auto) |
| Student Management | ❌ Locked |
| Batch Creation | ❌ Locked |
| Classroom Tests | ❌ Locked |
| Book Publishing | ✅ Open |
| Storage | Unlimited |
