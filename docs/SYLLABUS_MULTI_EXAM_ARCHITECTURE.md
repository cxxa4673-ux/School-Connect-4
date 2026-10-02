# 📚 Multi-Class & Multi-Exam Syllabus Architecture Guide
> **Language:** Hindi (Hinglish) & English  
> **Target Audience:** Developers, Platform Administrators, Content Editors, and Institution Staff.  
> **Version:** 2.0 (Post Migration 046 & Dynamic Class Scoping)

---

## 🎯 1. Overview (Yeh System Kya Karta Hai?)

Yeh system **School-Connect** me different classes (Class 6, 7, 8, 9, 10, 11, 12, Dropper) aur different exams (JEE Main, JEE Advanced, NEET UG, CBSE Board, CUET, State Boards, Foundation) ke syllabus aur revision tracking ko smoothly handle karta hai.

### Core Problems Jo Yeh System Solve Karta Hai:
1. **Har Class aur Exam ka Alag Syllabus:** Class 11 ke student ko sirf Class 11 ka syllabus aur formulas dikhte hain; Class 12 ko Class 12; aur Droppers ko 11th + 12th combined.
2. **Multi-Exam Common Chapters (Zero Duplication):** Thermodynamics CBSE, JEE aur NEET teeno me hai. Database me ye sirf **1 baar** store hota hai aur tags ke zariye sabhi exams me render hota hai. Storage bloat **0%** rehta hai.
3. **Micro-Topic Level Differences:** Agar koi topic JEE me hai par NEET/Board me nahi hai (jaise Carnot Engine reduced in JEE), toh topic ke aage `⚠️ Reduced` ya `⚠️ Out of Syllabus` ka badge dikhta hai.
4. **Zero Progress Loss on Exam Switch:** Agar student JEE se NEET par switch karta hai, toh Physics/Chemistry ke common topics ka tick-mark (progress) bilkul safe rehta hai.

---

## 🏗️ 2. The 4-Layer Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│                   4-LAYER SMART SYLLABUS ENGINE                        │
├────────────────────┬───────────────────────────┬───────────────────────┤
│ Layer 1: Database  │ Layer 2: Scoping &        │ Layer 3: Student UI   │
│ Master Catalog     │ Auto-Filters              │ 1-Tap Switchers       │
│ (Single Source)    │ (Class + Exam Matching)   │ (Class & Exam Aware)  │
└────────────────────┴───────────────────────────┴───────────────────────┘
```

### Layer 1: Master Database Catalog (`syllabus_chapters`)
Database table `syllabus_chapters` me master chapters store hote hain:
* `id`: Unique identifier (e.g., `ch_phy_11_thermo`)
* `standard_class`: `'Class 9'`, `'Class 10'`, `'Class 11'`, `'Class 12'`, `'Dropper'`, etc.
* `subject`: `'Physics'`, `'Chemistry'`, `'Mathematics'`, `'Biology'`
* `target_exam`: Primary target exam (e.g. `'JEE Main'`, `'NEET UG'`)
* `weightage_percent`: Chapter weightage percentage (e.g. `8%`)
* `is_high_yield`: `true` / `false` (🔥 High-Yield indicator)
* `topics`: JSON array of micro-topics:
  ```json
  [
    {
      "id": "top_thm_1",
      "name": "First Law of Thermodynamics & PV Work",
      "difficulty": "Medium",
      "weightageLevel": "High",
      "syllabusStatus": "in"
    },
    {
      "id": "top_thm_3",
      "name": "Carnot Engine & Efficiency",
      "difficulty": "Hard",
      "weightageLevel": "High",
      "syllabusStatus": "reduced"
    }
  ]
  ```

---

### Layer 2: Scoping & Filter Engine (`subjectScope.ts` & `AppContext.tsx`)
* **Auto Subject Scoping:**
  * `JEE Main / Advanced` ➡️ `Physics, Chemistry, Mathematics`
  * `NEET UG` ➡️ `Physics, Chemistry, Biology`
  * `CBSE / CUET / Foundation` ➡️ `All Subjects`
* **Student Class Matching:**
  * Student ki profile class ke basis par chapters automatically filter ho jate hain.

---

### Layer 3: Student Experience (`SyllabusTracker.tsx` & `RevisionHub.tsx`)
* **1-Tap Class Scope Selector:** `[🌐 All Classes | 📚 Class 11 | 📚 Class 12]`
* **1-Tap Exam Selector:** Dropdown to switch between `JEE Main`, `NEET UG`, `CBSE Class 12`, `CUET UG`.
* **Dynamic Preparedness Bar:** Active selection ke basis par real-time progress calculate hota hai.
* **Micro-Topic Difficulty Badges:** `Easy` (Green), `Medium` (Amber), `Hard` (Rose).
* **High-Yield Indicators:** `🔥 High-Yield` badge on major score-boosting chapters.

---

### Layer 4: Admin Management & Bulk Upload (`BulkContentUpload.tsx`)
* Admin Console me **"Syllabus (CSV / JSON)"** tab available hai.
* Ek sample CSV template download karein, usme new class/exam ke chapters aur topics daal kar drop karein, aur 1-click me publish karein!

---

## 📋 3. Naya Syllabus Add Kaise Karein? (How-To Guide)

### Method A: Admin Console (No-Code CSV Upload — Recommended)
1. Go to **Admin Console ➡️ Upload Content ➡️ Syllabus Tab**.
2. Click **Download CSV template** (`school-connect-syllabus-template.csv`).
3. Fill your rows:
   ```csv
   standardClass,subject,chapter,topic,weightagePercent,difficulty,isHighYield,targetExam
   Class 11,Physics,Thermodynamics & KTG,First Law of Thermodynamics & PV Work,7,Medium,true,JEE Main
   Class 11,Physics,Thermodynamics & KTG,Carnot Engine & Second Law,7,Hard,true,JEE Main
   ```
4. Choose file and click **Publish Syllabus**. Done!

---

### Method B: Direct Supabase SQL Editor
Run an `INSERT INTO syllabus_chapters ... ON CONFLICT (id) DO UPDATE ...` query using the migration pattern in `supabase/migrations/046_syllabus_class_scoping_and_master_catalog.sql`.

---

## 🛡️ 4. Multi-Exam Tagging Matrix

| Exam Name | Subjects Included | Mathematics | Biology |
| :--- | :--- | :---: | :---: |
| **JEE Main** | Physics, Chemistry, Mathematics | ✅ Visible | ❌ Hidden |
| **NEET UG** | Physics, Chemistry, Biology | ❌ Hidden | ✅ Visible |
| **CBSE Class 12 / 10** | All Enrolled Subjects | ✅ Visible | ✅ Visible |
| **CUET UG** | Domain Subjects | ✅ Visible | ✅ Visible |

---

## 🔍 5. Troubleshooting & FAQ

* **Q: Class change karne par syllabus blank dikhe toh?**
  * Check karein ki us class ke chapters `syllabus_chapters` database me ya mock data me maujood hain. Agar nahi hain, toh Admin CSV upload se upload karein.
* **Q: Kya student ka purana progress delete hota hai exam change karne par?**
  * **Nahi!** Student ka completion tick-mark `studentSyllabusRecords` me topic ID se map hota hai, isliye exam switch karne par zero progress loss hota hai.
