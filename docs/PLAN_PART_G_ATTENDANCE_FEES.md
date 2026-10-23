# PART G — Attendance + Fees ledger (a tuition ki asli kitaab)

> **Status: PLAN (likha gaya, implement nahi hua).** Ye `docs/PLAN_FINAL_TUITION_OWNER.md` (v4, IMPLEMENTED + MERGED) ka **agla** part hai. Woh plan tuition ko ek **dikhne wala entity** banata hai; ye plan us entity ko **kaam karne wala** banata hai — roz ka attendance aur paise ka hisaab.
>
> Plan v4 ne ye do cheezein jaan-boojh kar chhodi thi (PART F, "kya nahi kiya"): *"Attendance + fees ledger"* aur *"batch.fees abhi bhi plain text hai"*. Ye unhi dono ka design hai.

---

## PART G.0 — Aaj ki reality (code se nikali hui, khud ki hui guess nahi)

| Fact | Where | Impact |
|---|---|---|
| Batches ek **jsonb array** hain, table nahi | `supabase/dashboard_setup.sql:1171` — `institution_profile.batches jsonb` | Attendance/fees ko query, aggregate aur per-row RLS nahi kar sakte |
| Students bhi jsonb | `institution_profile.enrolled_students jsonb` (migration `20260912100001_parent_link_and_missing_columns.sql:63`) | "is batch ke students" ka real join nahi hai |
| Batch id ek **string** hai: `batch_fac_${Date.now()}` | `src/components/dashboard/InstitutionDashboard.tsx:458` | Ledger ka key `text` hoga (uuid nahi) |
| `Batch.fees` ek **plain text** hai, max 24 chars, public | `src/types.ts:395` (`fees?: string`), form: `InstitutionDashboard.tsx:1026` | Amount + period + currency + paid/unpaid ka koi hisaab nahi |
| Dashboard khud bolta hai attendance nahi track hota | `InstitutionDashboard.tsx:611` — *"no attendance is tracked yet"* | Yeh claim is plan ke baad badlega |
| Faculty roster bhi jsonb (`enrolled_teachers`) | migration `026_institution_faculty_roster.sql` | Attendance "kaun mark karega" = faculty id (SC-INS id) chahiye |

**Ek line me:** aaj tuition ek **profile card** hai; attendance/fees ke liye use **asli tables** chahiye, warna har saal ka data jsonb me dheela aur unreadable ho jayega.

---

## PART G.1 — Design ki 5 decisions

**D1. Do naye tables, jsonb nahi.**
`batch_attendance` (roz ka register) + `fee_payments` (ledger). Kyun: aggregate query (`this month kitna aaya`), partial index, per-row RLS, aur `check:schema` ka drift guard inpar bhi kaam karega.

**D2. Batch abhi bhi jsonb me rehta hai — but uska id ledger ka FK hai.**
Abhi `institution_profile.batches` ko touch karna = har jagah ka data migration (server, client, 4 dashboards, tests). Is plan me **nahi** karenge. Ledger sirf `batch_id text` se batch tak **reference** karega. (Phase 2 me, agar zarurat padi, batches ko asli table me migrate karenge — uska apna plan hoga.)

**D3. RLS = "sirf apni institute" (row level), pattern `institution_profile` jaisa.**
Owner + us institute ke faculty (attendance mark karne wale) padh sakte hain; **fee ledger sirf owner/designation-capable** padhega. Students/parents apna hi record dekhein — wo Phase 2.

**D4. Amount **paise me number** hai, `fees` string sirf **public display** ka hai.**
Public profile me "₹4500/mo" dikhna hi hai (ye ab bhi rahega), par ledger me `amount_paise integer` + `period` + `currency` — taaki "is mahine ka kitna mila" nikale ja sake.

**D5. Attendance ek row per (batch, date, student).**
Session-level nahi: tuition me din ke hisaab se hona hi hai. Ek `UNIQUE (batch_id, session_date, student_id)` — dobara mark karne par update, naya row nahi.

---

## PART G.2 — Schema (migration `20261016100000_attendance_fees.sql`)

> **Version-prefix rule (merge me phat chuki thi):** Supabase `schema_migrations` ko **prefix** se key karta hai — duplicate prefix = ek file chupke se skip. `main` ke `20261015120000_student_enrolled_exams.sql` ke baad next free prefix **`20261016100000`** use karo. Merge ke baad hamesha `git log --oneline -- supabase/migrations | head` check karo.

```sql
-- 1) Attendance register
CREATE TABLE IF NOT EXISTS batch_attendance (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id text NOT NULL,          -- SC-INS-xxxx  (denormalised: RLS + index)
  batch_id      text NOT NULL,           -- institution_profile.batches[].id  ('batch_fac_…')
  student_id    text NOT NULL,           -- School-Connect id (SC-STU-xxxx) ya enrolled_students[].studentId
  session_date  date NOT NULL,
  status        text NOT NULL DEFAULT 'present'
                CHECK (status IN ('present','absent','late','excused')),
  marked_by     text,                    -- faculty/owner ka SC id
  note          text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (batch_id, session_date, student_id)
);
CREATE INDEX IF NOT EXISTS batch_attendance_batch_date_idx
  ON batch_attendance (batch_id, session_date DESC);
CREATE INDEX IF NOT EXISTS batch_attendance_institution_idx
  ON batch_attendance (institution_id, session_date DESC);

-- 2) Fees ledger
CREATE TABLE IF NOT EXISTS fee_payments (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id text NOT NULL,
  batch_id       text NOT NULL,
  student_id     text NOT NULL,
  period_month   date NOT NULL,          -- always the 1st of the month
  amount_paise   integer NOT NULL CHECK (amount_paise >= 0),
  currency       text NOT NULL DEFAULT 'INR',
  mode           text CHECK (mode IN ('cash','upi','card','bank','other')),
  status         text NOT NULL DEFAULT 'paid'
                 CHECK (status IN ('paid','partial','pending','waived')),
  paid_at        timestamptz,
  note           text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fee_payments_institution_period_idx
  ON fee_payments (institution_id, period_month DESC);
CREATE INDEX IF NOT EXISTS fee_payments_batch_idx
  ON fee_payments (batch_id, period_month DESC);

-- 3) RLS — pattern institution_profile ka (owner-only row)
ALTER TABLE batch_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_payments    ENABLE ROW LEVEL SECURITY;

-- SELECT: apni institute ke owner + (attendance ke liye) linked faculty
CREATE POLICY ba_select_own ON batch_attendance FOR SELECT
  USING (institution_id = (SELECT (get_my_profile()->>'institution_id')));
-- INSERT/UPDATE: sirf wahi jo us batch ka teacher hai ya owner hai
CREATE POLICY ba_write_teacher ON batch_attendance FOR ALL
  USING (institution_id = (SELECT (get_my_profile()->>'institution_id')))
  WITH CHECK (institution_id = (SELECT (get_my_profile()->>'institution_id')));
-- Fee ledger: sirf owner (designation C1) — students ko nahi
CREATE POLICY fp_select_owner ON fee_payments FOR SELECT
  USING (institution_id = (SELECT (get_my_profile()->>'institution_id')));
```

> ⚠️ **`get_my_profile()`** (migration `018_profiles_scoped_select_and_role_gate.sql:79`) ek `jsonb` return karta hai aur `SECURITY DEFINER` hai — isliye usse `->>'institution_id'` se padhte hain. `profiles` par client ka table-level SELECT nahi hai, isliye RLS subquery **raw `profiles` par nahi**, `get_my_profile()` par hogi — warna policy hamesha `NULL` degi aur chupke se sab band kar degi. (Yehi woh galti hai jo naye policies me aksar hoti hai; PGlite guard me iska test zaroor hoga.)

**Backfill:** purane `institution_profile.batches[].fees` string ko ledger me convert nahi karenge (wo "public display" hai, paid record nahi). Sirf `COMMENT` + docs me batenge: *"fees ab bhi public display ke liye hai; ledger alag hai"*.

---

## PART G.3 — API surface (server routes, service-role ke saath)

Saare writes server se (client RLS par depend nahi), aur **designation-gate** har route par:

| Route | Method | Kaun | Body | Response |
|---|---|---|---|---|
| `/api/institution/attendance` | GET | C1 (owner) + batch ka teacher | `?batchId=&month=YYYY-MM` | `{sessions:[{date,rows:[{studentId,status,note}]}], summary:{present,absent,late,excused}}` |
| `/api/institution/attendance` | POST | C1 + batch ka teacher | `{batchId, sessionDate, rows:[{studentId,status,note}]}` | `{ok:true, marked:n}` (upsert — `UNIQUE` par) |
| `/api/institution/fees` | GET | C1 sirf | `?batchId=&month=YYYY-MM` | `{plan:{amountPaise,currency}, rows:[{studentId,status,paidAt,amountPaise}], totals:{collectedPaise,pendingPaise}}` |
| `/api/institution/fees` | POST | C1 sirf | `{batchId, studentId, periodMonth, amountPaise, mode, status, note}` | `{ok:true, id}` |

**Server rules (pure functions, jaise `src/server/institutionPolicy.ts` me hota hai — naya file `src/server/attendanceFeesPolicy.ts`):**
- `decideAttendanceWrite(user, batch)` → `NOT_AN_INSTITUTE_ACCOUNT` (400) / `NOT_BATCH_TEACHER` (403) / `BATCH_NOT_FOUND` (404) / ok.
- `decideFeesAccess(user)` → `NOT_AN_INSTITUTE_ACCOUNT` (400) / `FEES_CAP_REQUIRED` (403) / ok.
- Client `canSelfChangeDesignation`-style **cap check** se aayega: fees = **C1** (owner/director/principal), attendance = **C1 ya wo teacher jo batch ka `teacherId` hai**.

**Koi naya user-role nahi** — role model wahi rehta hai (`student|parent|teacher|institution_admin`), sirf designation caps use hote hain (v4 ka rule).

---

## PART G.4 — UI

1. **Batches tab → har batch card par 2 naye button:** "Attendance" aur "Fees" (sirf un caps wale users ko dikhenge).
2. **Attendance sheet:** month picker → date rows × student columns ka grid; cell click = present/absent/late/excused cycle; "Mark all present" button; niche summary strip (`Present 18 · Absent 2 · Late 1`).
3. **Fees panel:** batch ka default amount (paise me number input, currency INR) + month picker + student rows (paid / pending / partial / waived) + "Record payment" modal (amount, mode, date, note) + totals strip.
4. **`Batch.fees` string wahi rehta hai** — public profile wahi dikhata rahega; form ka label "Fees (optional, public)" se badal kar "Public fee display (optional)" + ek line: *"Actual payments Fees tab me darj hote hain."*
5. **`InstitutionDashboard.tsx:611` ka comment** ab galat hoga → update: *"Attendance ab `batch_attendance` me hai."*
6. **Mobile:** attendance grid horizontal-scroll; fees list card-per-student (grid nahi).

---

## PART G.5 — Tests (definition of done)

**Unit (vitest):**
- `src/server/__tests__/attendanceFeesPolicy.test.ts` — 4 decisions × (teacher/owner/coordinator/outside) → **~16 cases**
- `src/lib/__tests__/attendanceSummary.test.ts` — summary aggregation (present/absent/late/excused, empty month, late-marked-after-present)
- `src/lib/__tests__/feeTotals.test.ts` — collected/pending/partial/waived totals, paise maths, month boundaries
- `src/lib/__tests__/attendancePermissions.test.ts` — caps: coordinator (C1–C3) attendance dekh sakta hai, fees nahi; administrator (C2) fees nahi; batch ka teacher apna attendance mark kar sakta hai

**DB guard (PGlite — `scripts/check-attendance-fees-guard.mjs`, naya `npm run test:attendance-db`):**
- 21-style checks: RLS select/update blocks a non-member; owner can insert; `UNIQUE (batch_id, session_date, student_id)` upsert; `CHECK` status/amount; indexes exist; `fee_payments` student ko nahi dikhta; `institution_id` mismatch wala row insert nahi hota.

**UI (RTL):**
- `src/components/__tests__/attendanceSheet.test.tsx` — grid render, cell cycle, "mark all present", summary
- `src/components/__tests__/feesPanel.test.tsx` — totals, record-payment modal, cap-gated render

**Contract:**
- `src/services/__tests__/attendanceFeesApiContract.test.ts` — client vs server response shape (wahi discipline jo `institutionApiContract.test.ts` me hai)

---

## PART G.6 — Risks / edge cases (sochoo ke likha hai)

| Risk | Handling |
|---|---|
| **jsonb batches + text FK** — batch delete ho gaya to ledger ka row orphan | `batch_id` par FK nahi lag sakta (jsonb hai). Isliye `GET` har row par batch existence check kare aur orphan rows ko UI me "batch removed" dikhaye |
| `Date.now()` batch id collision (2 batch same ms) | Already aaj ki problem; ledger me batch id ke saath batch **name** bhi store karenge (denormalised) → history readable rahegi |
| RLS subquery `profiles` par → policy chupke se band | `get_my_profile()` use karo; PGlite guard me exactly ye test |
| Timezone (raat 12 baje ki date) | `session_date` = institute ki local date; server `Asia/Kolkata` se normalize kare (repo ka existing pattern follow) |
| Partial payment | `status='partial'` + `amount_paise` actual amount; `fee_payments` me ek row per (student, period) + `paid_at` |
| Refund | Out of scope. Phase 2: `status='refunded'` + negative row |
| Parent/Student visibility | Out of scope (Phase 2) — abhi sirf institute |
| `check:schema` drift | Naye tables/columns **canonical `supabase/dashboard_setup.sql` me** daalo, phir `npm run sync:setup-sql` (script fold nahi karta — canonical file haath se edit karni padti hai!) |
| Purana `fees` string vs naya amount | Dono alag: string = public display, amount_paise = ledger. Migration me backfill **nahi** |

---

## PART G.7 — Phase plan (ek ek karke, har phase ke end par verify)

| Phase | Kaam | Verify |
|---|---|---|
| **G1** | Migration + canonical setup SQL + `sync:setup-sql` + `check:schema` CLEAN | `npm run check:schema` |
| **G2** | `attendanceFeesPolicy.ts` + unit tests (16) + `decide*` decisions | targeted vitest |
| **G3** | Server routes (attendance GET/POST, fees GET/POST) + contract test | `institutionApiContract` style test |
| **G4** | PGlite guard (`test:attendance-db`) | 21-style checks |
| **G5** | UI: attendance sheet + fees panel + dashboard wiring + cap-gating | RTL tests |
| **G6** | Poora suite + `tsc` + `build` + 5 DB guards + `check:schema` | sab green |

---

## PART G.8 — Kya is scope se **bahar** hai (jaan-boojh kar)

- Timetable / timetable clash detection
- Teacher salary, payout, commission
- Online payment gateway (Razorpay/Stripe) — sirf **record** hoga, gateway nahi
- Refunds, discounts, coupons (Phase 2 me)
- Student/parent ko apna attendance-fees dikhana (Phase 2)
- Batches ko jsonb se asli table me migrate karna (Phase 2, alag plan)
- Report cards, marksheets

---

> **Ek line:** v4 ne tuition ko **dikhane wala** banaya; ye plan usko **kam karne wala** banayega — roz ka attendance, mahine ka paisa, aur dono ka hisaab jo aaj sirf ek text field me tha.
