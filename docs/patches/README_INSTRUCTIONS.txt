# School-Connect Fix — Zip Instructions

Is ZIP mein **22 changed files** hain jo Vercel build fix + real AI + math library
(KaTeX) ke liye chahiye. Har file **sahi path pe** hai, isliye seedha extract karke
commit kar do.

============================================================
TAREEQA 1 — Extract karke commit (recommended)
============================================================

1. Apne computer pe ek **nayi branch** banao (ya seedha main pe kaam karo):
   git checkout -b fix-build

2. Is ZIP ko extract karo — **repo ke ROOT folder** ke andar.
   (Saari files apne sahi paths pe aa jayengi, purani files overwrite ho jayengi)

3. Terminal kholo aur repo root pe ye chalao:
   git add -A
   git commit -m "Fix build + real Gemini AI + KaTeX math"

4. Push karo:
   git push origin fix-build

5. GitHub pe jaake Pull Request kholo (fix-build -> main) aur merge kar do.

6. Vercel dashboard -> Redeploy (ya auto deploy ho jayega).

============================================================
TAREEQA 2 — Patch file se (advanced)
============================================================

Is ZIP mein `fix.patch` bhi hai. Agar git aata hai to:

   git apply docs/patches/fix.patch

Ye saare changes ek saath laga dega. Phir commit + push karo.

============================================================
KYA-KYA BADLA HAI
============================================================

NAYI FILES (13):
  src/vite-env.d.ts
  src/types.ts
  src/services/authService.ts
  src/services/dataService.ts
  src/services/uploadService.ts
  src/utils/cleanFormatter.tsx
  src/utils/mathTokenizer.ts
  src/utils/mathRenderer.tsx
  src/lib/__tests__/mathRenderer.test.ts
  src/server/logger.ts
  src/server/queue.ts
  src/server/validation.ts
  src/server/features/data/data.service.ts

BADLI HUYI FILES (9):
  package.json            (+ katex, @types/katex)
  package-lock.json       (katex ke entries — auto-generated)
  server.ts               (parseAiJson, /api/ai/status, LaTeX prompts)
  src/services/aiService.ts
  src/services/freeaiService.ts
  src/components/chat/DoubtChatSystem.tsx
  src/components/syllabus/SyllabusTracker.tsx
  src/context/AppContext.tsx
  src/components/pyq/PYQExplorer.tsx

============================================================
COMMIT KE BAAD VERIFY KARO (optional)
============================================================

  npm install
  npx tsc --noEmit     # 0 errors
  npm run build        # success
  npx vitest run       # 144 tests pass

============================================================
ZAROORI NOTE
============================================================

- Ye fix `main` branch ke COMMIT 524f9a9 ke UPAR ka hai.
- Purana Vercel log commit 524f9a9 dikhata hai — usliye fail tha.
- In files ke commit ke baad Vercel pe REDEPLOY karna mat bhoolna.
- Real Gemini answers ke liye Vercel settings mein GEMINI_API_KEY add karo.

---
NOTE (2026-09-08): the zip instructions above are ARCHIVAL (an older Vercel/AI
patch drop). Current work happens directly on branch
`arena/01a0815d-school-connect-4` — see ../reports/HANDOFF.md for today's state. Do not
re-apply any zip.
