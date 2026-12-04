## 📝 Pull Request Change Note (Compulsory Checklist)

### 📌 Summary of Changes (Kya badlav kiya gaya hai?)
- <!-- Write concise bullet points explaining what was changed in this PR -->

### 🎯 Motivation & Context (Kyu badlav kiya gaya?)
- <!-- Explain the issue or feature request this PR solves -->

### 🛠️ Architecture & Affected Areas (Kaun-kaun se components/tables affect huye?)
- [ ] Database Schema / Migrations (`supabase/migrations/`)
- [ ] Syllabus Tracker / Revision Hub (`src/components/syllabus/`, `src/components/study/`)
- [ ] Admin Console & Bulk Upload (`src/components/admin/`)
- [ ] Global Context / State Management (`src/context/`)
- [ ] Test Cases / Mocks (`src/lib/__tests__/`)

### 🔒 Security Check (`security-audit` skill — `.agents/skills/security-audit/SKILL.md`)
- [ ] No secrets, third-party BYOK keys, or cross-tenant data exposed to clients
- [ ] Every new/modified route enforces auth, role/tenant authorization (fail closed), and rate limiting
- [ ] Payment/exam/storage changes preserve replay protection, `scheduled_at` embargoes, short signed-URL TTLs, and CSRF/re-auth guards
- [ ] Any SQL migration is additive, preserves strict RLS, and is synced to `supabase/dashboard_setup.sql` (`npm run check:schema`)
- [ ] `npm run check:security` passed

### 🧪 Verification & Testing (Kaise test kiya gaya?)
- [ ] `npm test` / `vitest` unit tests passed (List tests run):
- [ ] `npm run build` / `vite build` production build passed with 0 errors
- [ ] Verified locally in both Supabase and Local Demo modes

### ⚠️ Breaking Changes / Rollback Plan
- <!-- Note if any database migration or schema update requires manual action in Supabase SQL editor -->
