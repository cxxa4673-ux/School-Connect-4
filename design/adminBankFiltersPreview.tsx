/**
 * DESIGN PREVIEW — Admin Console → 📚 Question Bank + 🧪 Test Composer.
 *
 * Dev-only harness, NOT part of the app bundle: `vite build` only ever takes
 * `index.html` as an entry, so nothing under design/ ships. Open it with
 *   npx vite    →  http://localhost:5173/design/admin-bank-filters-preview.html
 *
 * Why it exists: both panels only render for a platform admin against a live
 * Supabase bank, so a layout change could not be LOOKED at before deploying.
 * This mounts the REAL components with a stubbed `fetch`, so the filter
 * cascade (exam → difficulty → subject → chapter → topic → year) and the
 * compacted picker header can be reviewed in a browser.
 *
 * The sample bank below is fixture data for this page only — it never reaches
 * Supabase, the app bundle or any test, so the zero-fake-data policy holds.
 */
import React from 'react';
import { createRoot } from 'react-dom/client';
import '../src/index.css';
import { PREVIEW_ADMIN } from './previewAppContext';
import { AdminQuestionBankPanel } from '../src/components/admin/AdminQuestionBankPanel';
import { AdminTestComposerPanel } from '../src/components/admin/AdminTestComposerPanel';

const ME = PREVIEW_ADMIN;

/* ── Fixture bank (preview only) ──────────────────────────────────────────── */

type Row = {
  id: string; examType: string; subject: string; chapter: string; topic: string;
  year: number; difficulty: string; questionText: string; authorId: string;
};

const SPEC: Array<[string, string, string, string[], number, string]> = [
  ['NEET UG', 'Biology', 'Cell: The Unit of Life', ['Cell Wall', 'Cell Organelles'], 2026, 'Medium'],
  ['NEET UG', 'Biology', 'Photosynthesis in Higher Plants', ['Pigments', 'Light Reaction'], 2026, 'Medium'],
  ['NEET UG', 'Biology', 'Human Reproduction', ['Gametogenesis'], 2025, 'Tough'],
  ['NEET UG', 'Chemistry', 'Classification of Elements and Periodicity in Properties', ['Valency', 'Atomic Radius'], 2026, 'Medium'],
  ['NEET UG', 'Chemistry', 'Chemical Bonding', ['VSEPR'], 2025, 'Easy'],
  ['NEET UG', 'Physics', 'Laws of Motion', ['Friction'], 2025, 'Medium'],
  ['JEE Main', 'Physics', 'Units and Measurements', ['Screw Gauge', 'Error Analysis'], 2026, 'Easy'],
  ['JEE Main', 'Physics', 'Mechanical Properties of Solids', ['Bulk Modulus'], 2026, 'Easy'],
  ['JEE Main', 'Chemistry', 'Thermodynamics', ['Heat Capacity', 'Entropy'], 2026, 'Medium'],
  ['JEE Main', 'Mathematics', 'Matrices and Determinants', ['Adjoint'], 2024, 'Tough'],
  ['JEE Advanced', 'Physics', 'Electrostatics', ['Gauss Law'], 2025, 'Tough'],
  ['CBSE Class 12', 'Biology', 'Principles of Inheritance', ['Mendel'], 2024, 'Easy'],
];

const BANK: Row[] = SPEC.flatMap(([examType, subject, chapter, topics, year, difficulty], si) =>
  topics.flatMap((topic, ti) =>
    Array.from({ length: 3 }, (_, k) => ({
      id: `q_${si}_${ti}_${k}`,
      examType, subject, chapter, topic, year, difficulty,
      questionText: `${topic} — sample question ${k + 1} (${chapter})`,
      authorId: (si + ti + k) % 3 === 0 ? ME.id : 'other-admin',
    }))
  )
);

/* ── Stubbed API ──────────────────────────────────────────────────────────── */

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.origin);
  const q = url.searchParams;

  const scoped = BANK.filter((r) => {
    if (q.get('authorId') && r.authorId !== q.get('authorId')) return false;
    if (q.get('exam') && r.examType !== q.get('exam')) return false;
    if (q.get('subject') && r.subject !== q.get('subject')) return false;
    if (q.get('chapter') && !r.chapter.toLowerCase().includes(q.get('chapter')!.toLowerCase())) return false;
    if (q.get('topic') && !r.topic.toLowerCase().includes(q.get('topic')!.toLowerCase())) return false;
    if (q.get('difficulty') && r.difficulty !== q.get('difficulty')) return false;
    if (q.get('year') && String(r.year) !== q.get('year')) return false;
    const term = (q.get('search') || '').toLowerCase();
    if (term && !`${r.questionText} ${r.subject} ${r.chapter} ${r.topic}`.toLowerCase().includes(term)) return false;
    return true;
  });

  if (url.pathname === '/api/platform-content/question-facets') {
    const byKey = new Map<string, Record<string, unknown>>();
    for (const r of scoped) {
      const key = `${r.examType}|${r.subject}|${r.chapter}|${r.topic}|${r.year}|${r.difficulty}`;
      const hit = byKey.get(key) as { n: number } | undefined;
      if (hit) hit.n += 1;
      else byKey.set(key, { exam: r.examType, subject: r.subject, chapter: r.chapter, topic: r.topic, year: r.year, difficulty: r.difficulty, n: 1 });
    }
    return json({ ok: true, scanned: scoped.length, truncated: false, combos: Array.from(byKey.values()) });
  }

  if (url.pathname === '/api/platform-content/questions') {
    const offset = Number(q.get('offset') || 0);
    const limit = Number(q.get('limit') || 25);
    return json({
      ok: true,
      total: scoped.length,
      // The real listing response returns this count in the same request. Keep
      // the preview honest so both explicit ownership choices (All / My
      // Uploads) and purge scope 1 can be reviewed visually.
      mineTotal: q.get('mineOf') ? scoped.filter((r) => r.authorId === q.get('mineOf')).length : undefined,
      questions: scoped.slice(offset, offset + limit).map((r) => ({ ...r, questionType: 'mcq', options: ['A', 'B', 'C', 'D'], correctOptionIndex: 1, explanation: '' })),
    });
  }

  if (url.pathname.startsWith('/api/')) return json({ ok: true });
  return realFetch(input as RequestInfo, init);
};

/* ── Mount ────────────────────────────────────────────────────────────────── */

const Preview: React.FC = () => (
  <>
    <div className="min-h-screen bg-slate-950 text-slate-200 p-5">
      <div className="max-w-5xl mx-auto space-y-8">
        <header>
          <h1 className="text-lg font-extrabold text-slate-100">Design preview — Admin Console bank filters</h1>
          <p className="text-xs text-slate-400 mt-1">
            Real components, fixture bank, stubbed API. Filters cascade top-down:
            <b className="text-slate-200"> Exam → Difficulty → Subject → Chapter → Topic → Year</b>. Har dropdown me sirf
            wahi values aati hain jo bank me hain, saath me row count.
          </p>
        </header>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">📚 Question Bank</h2>
          <AdminQuestionBankPanel />
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">🧪 Test Composer</h2>
          <AdminTestComposerPanel />
        </section>
      </div>
    </div>
  </>
);

createRoot(document.getElementById('root')!).render(<Preview />);
