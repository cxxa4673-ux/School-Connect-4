# School-Connect Monetization, Seat Control & Dynamic Pricing Blueprint (v3.0)

> **Status:** Canonical Monetization & Entitlement Architecture  
> **Scope:** Independent Candidates (Class 1–8 Junior & Class 9–12/Dropper Senior), Independent Teachers, Dependent School/Coaching Ecosystems (`SC-INS-xxxx`), Parent Mirror, and Platform Admin Console (`Plans & Monetization Studio`).  
> **Core Principle:** High student/school value at ultra-competitive pricing (~20–30% target margin), backed by 13 automated zero-loss guards, 100% live-editable pricing and feature quotas, and zero conflict between personal and school plans.

---

## 1. Market Benchmark & Positioning

| Platform | Primary Model | Free Tier | Paid Tier Lock | Market Pricing |
| :--- | :--- | :--- | :--- | :--- |
| **ExamGoal** | Low-cost duration pass | Syllabus, short trial | Topic-wise PYQs, Custom Test Builder, CBT Mock Papers, Bookmarks, Mistake tests | ₹25–₹39 (1M) · ₹60–₹90 (3–6M) · ₹90–₹149 (1Y) |
| **NEETCracker** | AI-first 3-tier freemium | 5 AI doubts/day, micro-quiz, basic PYQ | Unlimited AI doubts, Photo Doubt Solving, Mistake Re-test, Spaced Flashcards, Parent Dashboard | ₹199/mo (Pro) · ₹499/mo (Premium) |
| **MARKS / Testbook** | Crowd-puller + Pass Pro | Basic chapter PYQ & daily goals | Pass Pro (PYQ CBT tests, unlimited re-attempts, deep analytics, custom packs) | ₹299–₹599/year |
| **Indian School ERPs** | B2B Per-Student Slab | 7–14 day campus demo | Exam portal, teacher tools, parent app, batch management | ₹100–₹600/student/year |
| **School-Connect (Ours)** | **3-in-1 Combined Pass + B2B2C School Seat & Custom Plan Engine** | Books/NCERT hook, Syllabus, Goals, 2 PYQ Ch/Subj, 15 Q/day, 1 Trial Test, 10 AI Chats + 3 AI Tools/day | **Everything Unlocked in 1 Pass:** 69 Original Books (1,116 Ch), CBSE 2025-26 SQPs, 6-Tab PYQ Engine, Custom CBT, Revise Hub, Dual-Cap AI + Optional BYOK, Audio/Video Calls, Parent Mirror | **Junior (1–8):** ₹25/mo · ₹149/yr<br>**Senior (9–12):** ₹35/mo · ₹199/yr<br>**Schools:** ₹8–₹18/student/mo (or Custom `SC-INS` Plan) |

---

## 2. Platform Admin Console Architecture (`💳 Plans & Monetization Studio`)

Located inside `AdminConsoleView` (`Operations` → `Plans & Monetization`), designed to match the exact existing Admin Console visual language without altering existing workflows.

```
💳 PLANS & MONETIZATION STUDIO (Admin Console)
│
├── 🎓 TAB 1: INDEPENDENT PLANS MANAGER (Direct Students & Independent Teachers)
│     ├─ Section 1A: Student Plans & Live Pricing (Free · Junior 1–8 · Senior 9–12/Dropper)
│     ├─ Section 1B: Independent Teacher Plan & Live Pricing (Free vs Teacher Pro)
│     └─ Section 1C: Global 24-Feature Quotas & Units (Free vs Paid Defaults + Live Profit/Loss Guard)
│
└── 🏫 TAB 2: DEPENDENT (SCHOOL / INSTITUTE) MANAGER
      ├─ Section 2A: Standard School Slabs & Live Pricing (Fixed Global Slabs for All Schools)
      ├─ Section 2B: Custom School Builder & Seat Manager (Search `SC-INS-xxxx` → Plan C Custom Quotas + Seats)
      └─ Section 2C: Institute Usage X-Ray & Smart Offer Engine (Per-School Feature Utilization & Renewal Offers)
```

---

## 3. Track A: Independent Plans (Tab 1 — Live Editable Pricing)

Instead of confusing students with separate "Practice Pass" vs "AI Pass" tiers, Independent students get **1 Free Starter Plan** and **1 Unified "All-in-One Pro Pass"** (scoped by class band: Junior Class 1–8 vs Senior Class 9–12/Dropper). All prices, MRPs, badges, and quotas are **live-editable** from Tab 1.

**UI visibility rule (student dashboard):** paid-plan ads belong to **independent accounts only**. A dependent (school-linked) student's seat is bought by their school, so `PlanEntitlementBanner` never shows them the "Unlock 3-in-1 Pro Pass" CTA, the Pro Pass / AI Booster plan cards, the Class 8→9 upgrade upsell, or the Institute Plans (A/B/C) price grid — not even when their seat is on-hold or the school license is not running. They still see account facts (campus seat status, AI quota strip, BYOK key, frozen personal-pass bank, receipts). Independence is read from the live `institutionId` via `isIndependentAccount()` in `src/lib/trackRules.ts`, **not** the signup-time `accountType`: a student who joins a school later keeps `accountType: 'independent'`, and `'indep'` is a placeholder, not a school.

### 3.1 Independent Student Pricing (20–30% Low-Margin Defaults)

| Validity | 👶 Junior Pro Pass (Class 1 – 8)<br>*(69 Books + Boards + Mind Maps + AI + Calls)* | 🚀 Senior & Exam Pro Pass (Class 9 – 12 & Dropper)<br>*(69 Books + Board SQPs + 6-Tab PYQ + Custom CBT + AI)* | Est. Server/AI Cost vs Net Margin |
| :--- | :---: | :---: | :--- |
| **1 Month Pass** | **₹25** *(MRP ₹49)* | **₹35** *(MRP ₹69)* | Est. Cost ~₹24 → **Net +₹11 (~31%)** |
| **3 Months Pass** | **₹59** *(₹19/mo · MRP ₹119)* | **₹85** *(₹28/mo · MRP ₹169)* | Est. Cost ~₹60 → **Net +₹25 (~29%)** |
| **6 Months Pass** | **₹99** *(₹16/mo · MRP ₹199)* | **₹139** *(₹23/mo · MRP ₹279)* | Est. Cost ~₹98 → **Net +₹41 (~29%)** |
| **1 Year Master Pass** ⭐ | **₹149 / yr** *(₹12/mo · MRP ₹299)* | **₹199 / yr** *(₹16.5/mo · MRP ₹399)* | Est. Cost ~₹140 → **Net +₹59 (~30%)** |

* **AI Top-Up Booster (Optional Add-On):** **₹29** for `+100 Extra AI Generations` if a heavy user exhausts their monthly cap and prefers not to use their own free Gemini key.
* **Class 8 → Class 9–12 Upgrade Rule:** Junior Pass unlocks Class 1–8 content. Switching profile to Class 9–12/Dropper requires paying only the pro-rata difference (or auto-converting remaining days by value ratio) to unlock Senior Competitive PYQs.

### 3.2 Independent Teacher Plan (Section 1B — Live Editable)

| Feature | 🟢 Teacher Free (₹0) | 🔥 Teacher Pro (₹149/mo · ₹999/yr) |
| :--- | :---: | :---: |
| **Batches & Students** | `1 Batch` (Max `15 Students`) | `Up to 10 Batches` (Max `300 Students`) |
| **Classroom Tests & Server Scoring** | Max `3 Demo Tests Total` | `Up to 30 Tests / Batch / Month` |
| **PYQ Bank 1-Click Test Import** | ❌ Locked (Manual authoring only) | ✅ Full Question Bank Filter & Import |
| **AI Chatbot & AI Paper Generator** | `10 Chats/d` · `3 Tools/d` | `50 Chats/d (500/mo)` · `20 Tools/d (150/mo)` + BYOK |
| **1:1 & Group Audio/Video Doubt Calls** | Max `10 mins/day` | `30 mins/day` (Max 6 participants/call) |
| **Library Upload Storage (`LibraryManage`)** | `25 MB Total` | `1 GB Cloud Storage` |
| **Book Store Commission (`PLATFORM_FEE_PCT`)** | `15% Platform Fee` | **`10% Platform Fee`** (Teacher keeps 90%!) |

---

## 4. Track B & C: Dependent School / Institute Plans (Tab 2 — 3 Sections)

### 4.1 Section 2A: Standard School Slabs (Live Editable Global Defaults)
Applies by default to all schools unless overridden by a Custom Plan (Plan C) in Section 2B.

| Slab Name | Seat Range | 🏫 Track 1: Junior/Board School (Class 1–10)<br>*(Monthly / Yearly per Seat)* | 🎯 Track 2: Senior/JEE-NEET Coaching (Class 9–12)<br>*(Monthly / Yearly per Seat)* | Bundled Quotas (Per 50 Student Seats) |
| :--- | :---: | :---: | :---: | :--- |
| **🎁 7-Day Demo Trial** | Max `15 Seats`<br>(`7 Days`) | **₹0** | **₹0** | `1 Teacher` · `2 Demo Tests (15 Q max)` · `50 MB Storage` · Bulk Upload & Public Directory Locked |
| **Slab 1 (Small)** | `30 – 150 Seats` | **₹12/mo** · **₹129/yr** | **₹18/mo** · **₹179/yr** | `5 Free Teachers` *(Extra @ ₹249/yr)* · `25 Classroom Tests/Batch/Mo` · `400 MB Storage` |
| **Slab 2 (Medium)** | `151 – 500 Seats` | **₹10/mo** · **₹99/yr** | **₹15/mo** · **₹149/yr** | Same + **Verified Badge ✅** on `Explore Institutes` |
| **Slab 3 (Mega)** | `501+ Seats` | **₹8/mo** · **₹79/yr** | **₹12/mo** · **₹119/yr** | Same + **Featured Institute Badge ⭐** on `Explore Institutes` |

### 4.2 Section 2B: Custom School Plan Builder & Seat Manager (Plan C — By `SC-INS-xxxx` ID)
Allows Platform Admin to look up any institution by its unique `SC-INS-xxxx` code (e.g. `SC-INS-9001`) and configure:
1. **Plan Mode:** `Standard Global Slab` vs `Custom Override Plan (Plan C)`
2. **License Status:** `trial` | `active` | `grace_period` | `paused` | `expired`
3. **Seat Allocation & Mid-Session Top-Up:**
   * Total Purchased Seats (`e.g. 200`), Active Assigned (`170`), Pending/On-Hold (`10`), Vacant (`20`).
   * **Round-Month Mid-Session Top-Up:** Add extra seats (e.g. `+30 seats` for `6 remaining months`) without day-level math; new seats align with the institution's main expiry date.
   * **Offline Payment Ledger:** Record NEFT / RTGS / UPI / Cheque / Cash payments with UTR/Reference and notes into the audit trail.
4. **24-Feature Per-School Switchboard:** Toggle any of the 24 features `ON / OFF / FREE` and set custom numeric limits (`MB`, `AI runs`, `Tests`, `Swaps`) + custom per-student price with live cost & margin calculation.

### 4.3 Section 2C: Institute Usage X-Ray & Smart Offer Engine
Displays real utilization metrics for every institution across all paid services:
* **Utilization Bars:** Seats used %, Classroom Tests created %, PYQs solved, AI Chatbot/Tools used %, 69 Original Books read %, Audio/Video Call minutes, and Cloud Storage MB used %.
* **Cost vs Fee Analyzer:** Estimates actual monthly server/AI cost incurred by that school vs the fee collected.
* **Smart Offer Generator:** Automatically identifies under-utilized features (`<10% usage`, such as AI, Books, or Calls) and recommends a lower-cost Custom Plan (Plan C) or free storage top-up that retains the school while preserving a 25–40% profit margin, with a **1-Click Apply to Custom Builder** action.

---

## 5. Complete 24-Feature Master List & Limit Units

Every feature below can be configured globally (Free vs Paid) and overridden per school (`SC-INS-xxxx`):

| # | Feature Key | Feature Name | Measurement Unit | Default Free | Default Paid / School |
| :--- | :--- | :--- | :--- | :---: | :---: |
| **1** | `activeStudentSeats` | **Active Student Seats** | `Seats Count` | Trial: `15` | `30` – `5,000+` |
| **2** | `monthlySeatSwapPct` | **Monthly Seat Swap Cap** | `% of Total Seats / Month` | `0%` | `10% / Month` |
| **3** | `freeTeachersPer50Seats` | **Included Teacher Accounts** | `Teachers per 50 Seats` | `1 Teacher` | `5 per 50 Seats` *(Extra ₹249/yr)* |
| **4** | `maxBatches` | **Active Batches** | `Batches Count` | `1 Batch` | `10 Batches` |
| **5** | `maxDevicesPerUser` | **Logged-in Devices & Sessions** | `Devices / User` | `1 Device` | `2 Devices` *(1 Active Session)* |
| **6** | `ncertAndCoreHabitFree` | **NCERT Hub, Syllabus, Daily Goals, Community** | `Boolean (ON/OFF)` | `FREE (ON)` | `FREE (ON)` |
| **7** | `ownBooksChaptersPerSubj` | **69 Original Books (1,116 Chapters)** | `Chapters / Subject` | `2 Ch / Subj` | `All 1,116 Ch (Watermarked)` |
| **8** | `boardSqpPacksPerSubj` | **CBSE 2025-26 Board SQP & SST Mapwork** | `Papers / Subj` + `Key ON/OFF` | `1 Preview (No Key)` | `All Packs + Marking Scheme` |
| **9** | `pyqDailyQuestions` | **PYQ Explorer (`All Questions` Tab)** | `Free Ch/Subj` + `Q Checked/Day` | `2 Ch + 15 Q/Day` | `Unlimited Q/Day` |
| **10** | `pyqPremiumTabs` | **PYQ 5 Premium Tabs** (`Must Do`, `Topics`, `Mistakes`, `Analytics`, `More`) | `Tab-wise Boolean (ON/OFF)` | `OFF (Preview)` | `All 5 Tabs ON` |
| **11** | `pyqStructureFilters` | **PYQ Structure Filters & Session Resume** | `Boolean (ON/OFF)` | `OFF` | `ON` |
| **12** | `studySmartShelves` | **Unified Study & Library (8 Shelves + `✓ Official`)** | `Shelf-wise Boolean (ON/OFF)` | `Basic Books/Notes` | `All 8 Shelves ON` |
| **13** | `mindMapsAndFlashcards` | **Mind Maps & Spaced Flashcards** | `Maps/Subj` + `Max Cards` | `2 Maps + 20 Cards` | `Full Library + Unlimited Cards` |
| **14** | `reviseHubFull` | **Revise Hub** (`Mistake Re-test`, `Weak Pack`, `Rapid Drill`, `Formula`) | `Boolean (ON/OFF)` | `Count Preview Only` | `Full Unlock` |
| **15** | `bookmarkFolders` | **Bookmark Questions & Collections** | `Bookmarks` + `Folders Count` | `25 Q · 0 Folders` | `Unlimited Q · 20 Folders` |
| **16** | `customTestsPerMonth` | **Student Custom Test Builder** | `Tests/Month` + `Max Q/Test` | `1 Test (15 Q)` | `30 Tests/Mo (200 Q)` |
| **17** | `classroomTestsPerBatchMo` | **Teacher Classroom Tests (`?view=test-series`)** | `Tests/Batch/Mo` + `Bank Import` | `2 Demo Tests (15 Q)` | `25 Tests/Batch/Mo + Bank ON` |
| **18** | `analyticsHistoryDays` | **Study Analytics & Exam Readiness (`7/30/90d`)** | `Days Visible` + `Readiness` | `7 Days Basic` | `90 Days + Full Readiness` |
| **19** | `aiChatLimits` | **Connect AI Chatbot (Text Doubts)** | `Msgs/Day` & `Msgs/Month` | `10/d` · `50/mo` | `50/d` · `400/mo` *(+ BYOK)* |
| **20** | `aiStudyToolsLimits` | **10 AI Study Tools** (`Notes`, `Quiz`, `Solve`, `Cards`, etc.) | `Runs/Day` & `Runs/Month` | `3/d` · `15/mo` | `15/d` · `100/mo` *(+ BYOK)* |
| **21** | `aiPhotoDoubtLimits` | **Photo Doubt Solving (Vision AI)** | `Photos/Day` & `Photos/Month` | `0 (Locked)` | `4/d` · `30/mo` |
| **22** | `aiVoiceTtsLimits` | **AI Voice ("Sunen" TTS)** | `Clips/Day` & `Clips/Month` | `0 (Locked)` | `4/d` · `30/mo` |
| **23** | `callMinutesPerDay` | **1:1 & Group Audio/Video Calls (`CallOverlay`)** | `Mins/Day` + `Max Peers` | `10 Mins (1:1 Audio)` | `30 Mins/d · 6 Peers · 20m/call` |
| **24** | `cloudStorageAndParentAi` | **Cloud Storage + Parent AI + Directory Badge** | `MB/50 Seats` + `Reports/Wk` | `25–50 MB` · `0 AI` | `400 MB/50 Seats` · `2 Reports/Wk` |

---

## 6. The 13 Zero-Loss, Conflict-Resolution & Storage-Protection Rules

1. **Dual-Cap AI Meter (Daily Speed Limit + Monthly Cap):** Every AI feature has both a daily limit and a monthly ceiling, guaranteeing worst-case AI cost stays under ₹8–₹10/month even on a ₹25–₹35 pass.
2. **Global PYQ AI Solution Cache:** AI explanations for question bank items are cached by `questionId` so subsequent requests across the platform cost ₹0.00.
3. **Optional BYOK (Bring Your Own Gemini API Key):** Both individual students/teachers and schools (`Institution Settings`) can optionally save their own free Google Gemini API key to unlock unlimited AI at ₹0 platform cost.
4. **Auto-Freeze Personal Pass (Zero Conflict Between Independent & School Plans):** When an Independent student with remaining paid days (`e.g. 65 days`) receives an `Active` School Seat, their personal pass automatically **Freezes (Pauses)**. If the school puts their seat `On-Hold`, removes them, or the school license expires, their frozen personal pass days **Auto-Resume** immediately.
5. **Dependent Self-Unlock Fallback:** If a school puts a student's seat on `Pending/Hold` or the school plan expires, the student can activate a personal Independent Pass for self-study (which auto-freezes again once the school seat is restored).
6. **Institution Seat Roster Controls (`Active` / `Pending-Hold` / `Remove`) + 10% Monthly Swap Lock:** School admins can place fee-defaulting or absent students on `Pending/Hold` to free up seats, but monthly seat swaps are capped at `10%` of total seats to prevent rotating 50 seats across 300 students.
7. **Round-Month Mid-Session Seat Top-Up:** Mid-year seat additions are billed in whole months remaining until the school's expiry date—no messy day-level pro-rating.
8. **Class 8 → Class 9–12 Switch Lock:** Prevents buying a Junior Pass under Class 8 and switching profile to Class 12 JEE/NEET without upgrading.
9. **2-Device & Single Active Session Guard:** Stops 5 friends from sharing one paid account simultaneously.
10. **69 Books In-App Watermarked Reader:** Protects the 69 original books (1,116 chapters) from bulk PDF scraping and Telegram piracy.
11. **Parent Role Smart AI Lock:** Parents link for free, but AI Weekly Progress Reports require an active paid child plan and are capped at `2 reports/week`.
12. **30-Day Chat Media Auto-Clean & `<150 KB` Image Compression:** Keeps cloud storage lean automatically.
13. **90-Day Inactive Account Auto-Delete + Existing Buyer Grandfathering + Live Loss-Guard Warning:**
    * Free/expired accounts inactive for **90 days** (after an 80-day warning) are purged to save DB/storage cost; active paid accounts are never auto-deleted.
    * Live price edits in the Admin Console apply immediately to new checkouts while **grandfathering** existing active subscriptions until renewal.
    * The Admin Console calculates estimated monthly server/AI cost vs configured price and displays a **Loss Warning** if a quota edit would push margin below target.
