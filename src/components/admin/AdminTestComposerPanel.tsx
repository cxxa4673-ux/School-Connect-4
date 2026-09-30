/**
 * ADMIN CONSOLE → 🧪 Test Composer.
 *
 * Do raaste, ek hi jagah:
 *
 *  A. PYQ PAPER AUTO-BUILD (naya) — bank me jo asli papers pade hain (exam +
 *     year + shift), unhe ek click me publishable test bana do. Pehle iska
 *     matlab tha har paper ke 75 checkbox haath se ticks karna — 176 papers ke
 *     liye namumkin. Ab: exam/year chuno → Preview → Build. Paper ka id
 *     exam+year+shift se banta hai, isliye dobara build karna duplicate nahi,
 *     refresh hai. Order bhi asli paper jaisa (Physics → Chemistry → Maths,
 *     numericals section B me) aur marking scheme us saal ki.
 *
 *  B. CUSTOM PYQ TEST (naya) — asli shift ki jagah SYLLABUS se test: years +
 *     subjects + chapters/topics + difficulty chuno, kitne questions chahiye
 *     wo batao, aur ek test ban jata hai. Questions chapters par round-robin
 *     se chune jate hain (ek hi chapter ka dhera nahi), aur unka original
 *     paper chhedcha nahi jata — `test_id` wahi rehta hai.
 *
 *  C. MANUAL COMPOSE — mixed mock ke liye bank se questions chuno. Ab picker
 *     server-side filter + pagination pe chalta hai (pehle sirf pehle 200 rows
 *     load hote the aur search unhi me chalta tha), aur "select all on page"
 *     bhi hai.
 *
 * Pricing jaan-boojh kar door hai: koi tier nahi, koi paywall nahi.
 */
import React from 'react';
import { Play, RefreshCw, CheckCircle2, AlertCircle, Search, Info, User, Layers, ChevronLeft, ChevronRight, ListChecks, Wand2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  listPlatformQuestions,
  publishPlatformTest,
  buildPyqPapers,
  buildCustomPyqTest,
  fetchBankFacets,
  type PlatformQuestion,
  type BankFacets,
  type CustomTestResult,
} from '../../services/platformContentService';

const inputCls =
  'w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-indigo-500';
const btnGhost =
  'px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold hover:bg-slate-700 disabled:opacity-40';

const EXAMS = ['JEE Main', 'JEE Advanced', 'NEET UG', 'CBSE Class 12', 'CBSE Class 11', 'CBSE Class 10', 'SSC CGL', 'UPSC CSE'];

export const AdminTestComposerPanel: React.FC = () => {
  const { currentUser } = useApp();
  const me = React.useMemo(
    () => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }),
    [currentUser.id, currentUser.email, currentUser.role]
  );

  const [bank, setBank] = React.useState<PlatformQuestion[]>([]);
  const [bankTotal, setBankTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [publishing, setPublishing] = React.useState(false);
  const [facets, setFacets] = React.useState<BankFacets | null>(null);

  // picker filters (server-side)
  const [qSearchInput, setQSearchInput] = React.useState('');
  const [qSearch, setQSearch] = React.useState('');
  const [qExam, setQExam] = React.useState('');
  const [qYear, setQYear] = React.useState('');
  const [qShift, setQShift] = React.useState('');
  const [showOnlyMine, setShowOnlyMine] = React.useState(false);
  const [page, setPage] = React.useState(0);
  const PAGE_SIZE = 50;

  // manual test meta
  const [title, setTitle] = React.useState('');
  const [exam, setExam] = React.useState('JEE Main');
  const [testType, setTestType] = React.useState('Full Mock');
  const [subject, setSubject] = React.useState('All');
  const [duration, setDuration] = React.useState('180');
  const [difficulty, setDifficulty] = React.useState('Moderate');

  // auto-build
  const [buildExam, setBuildExam] = React.useState('JEE Main');
  const [buildYear, setBuildYear] = React.useState('');
  const [buildShift, setBuildShift] = React.useState('');
  const [building, setBuilding] = React.useState(false);

  // custom PYQ test (syllabus-wise)
  const [cExam, setCExam] = React.useState('JEE Main');
  const [cYears, setCYears] = React.useState<string[]>([]);
  const [cSubjects, setCSubjects] = React.useState<string[]>([]);
  const [cChapters, setCChapters] = React.useState<string[]>([]);
  const [cTopics, setCTopics] = React.useState<string[]>([]);
  const [cDifficulty, setCDifficulty] = React.useState('');
  const [cType, setCType] = React.useState('');
  const [cCount, setCCount] = React.useState('30');
  const [cTitle, setCTitle] = React.useState('');
  const [cBusy, setCBusy] = React.useState(false);
  const [cPreview, setCPreview] = React.useState<CustomTestResult | null>(null);
  const [preview, setPreview] = React.useState<Array<{ year: number | null; shift: string; questions: number }> | null>(null);

  const flash = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    window.setTimeout(() => setMsg(null), 7000);
  };

  React.useEffect(() => {
    const t = window.setTimeout(() => { setQSearch(qSearchInput.trim()); setPage(0); }, 400);
    return () => window.clearTimeout(t);
  }, [qSearchInput]);

  const load = React.useCallback(async () => {
    setLoading(true);
    const res = await listPlatformQuestions(
      {
        exam: qExam || undefined,
        year: qYear ? Number(qYear) : undefined,
        shift: qShift || undefined,
        q: qSearch || undefined,
        mine: showOnlyMine || undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      },
      me
    );
    if (res.ok && res.data) {
      setBank(res.data.questions);
      setBankTotal(res.data.total);
    } else {
      setBank([]);
      setBankTotal(0);
      const quiet = (res.message || '').toLowerCase().includes('bank load') || (res.message || '').toLowerCase().includes('load nahi');
      if (!quiet) flash(false, res.message || 'Bank load nahi hua.');
    }
    setLoading(false);
  }, [qExam, qYear, qShift, qSearch, showOnlyMine, page, me]);

  const loadFacets = React.useCallback(async () => {
    const res = await fetchBankFacets({}, me);
    if (res.ok && res.data) setFacets(res.data);
  }, [me]);

  React.useEffect(() => { void load(); }, [load]);
  React.useEffect(() => { void loadFacets(); }, [loadFacets]);

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const selectPage = () =>
    setSelected((s) => {
      const next = new Set(s);
      bank.forEach((q) => next.add(q.id));
      return next;
    });

  const publish = async () => {
    if (!title.trim()) return flash(false, 'Test ka title do.');
    if (!selected.size) return flash(false, 'Bank se kam se kam 1 question chuno.');
    if (selected.size > 300) return flash(false, 'Ek test me max 300 questions — PYQ paper ke liye auto-build use karein.');
    setPublishing(true);
    const res = await publishPlatformTest(
      {
        title: title.trim(),
        targetExam: exam,
        testType,
        subject,
        durationMinutes: Number(duration) || 180,
        difficulty,
        questionIds: Array.from(selected),
      },
      me
    );
    setPublishing(false);
    if (res.ok) {
      flash(true, res.message || 'Test publish ho gaya!');
      setTitle('');
      setSelected(new Set());
      void load();
    } else flash(false, res.message || 'Publish fail hua.');
  };

  const runBuild = async (dryRun: boolean) => {
    // Build publishes PUBLIC papers to every student in one click. Preview is
    // free; publishing gets a confirmation with what is about to go live.
    if (!dryRun) {
      const scope = [buildExam, buildYear || 'sab years', buildShift].filter(Boolean).join(' · ');
      const count = preview?.length;
      const what = count ? `${count} paper${count === 1 ? '' : 's'}` : 'is scope ke saare papers';
      if (!window.confirm(`${what} (${scope}) sab students ke liye publish honge. Aage badhein?`)) return;
    }
    setBuilding(true);
    const res = await buildPyqPapers(
      {
        examType: buildExam,
        year: buildYear ? Number(buildYear) : undefined,
        shift: buildShift || undefined,
        dryRun,
      },
      me
    );
    setBuilding(false);
    if (!res.ok) { setPreview(null); flash(false, res.message || 'Build fail hua.'); return; }
    if (dryRun) {
      setPreview((res.data?.papers || []).map((p) => ({ year: p.year, shift: p.shift, questions: p.questions })));
      flash(true, res.message || 'Preview ready.');
    } else {
      setPreview(null);
      flash(true, res.message || 'Papers publish ho gaye.');
      void loadFacets();
    }
  };

  const runCustom = async (dryRun: boolean) => {
    const spec = {
      examType: cExam,
      years: cYears.map(Number).filter(Number.isFinite),
      subjects: cSubjects,
      chapters: cChapters,
      topics: cTopics,
      difficulties: cDifficulty ? [cDifficulty] : [],
      questionTypes: cType ? [cType] : [],
      count: Number(cCount) || 30,
      title: cTitle.trim() || undefined,
      dryRun,
    };
    // Publishing makes the test visible to every student, so the same
    // confirmation discipline as the paper auto-build applies.
    if (!dryRun) {
      const n = cPreview?.selected ?? spec.count;
      if (!window.confirm(`${n} questions ka custom test sab students ke liye publish hoga. Aage badhein?`)) return;
    }
    setCBusy(true);
    const res = await buildCustomPyqTest(spec, me);
    setCBusy(false);
    if (!res.ok) { setCPreview(null); flash(false, res.message || 'Custom test fail hua.'); return; }
    if (dryRun) {
      setCPreview(res.data ?? null);
      flash(true, res.message || 'Preview ready.');
    } else {
      setCPreview(null);
      flash(true, res.message || 'Custom test publish ho gaya.');
      void loadFacets();
    }
  };

  /** Facet years for the custom builder — from the `years` facet when the
   *  server sends it, else derived from the paper list (older servers). */
  const customYears = React.useMemo(() => {
    if (facets?.years?.length) return facets.years.map((y) => y.year);
    const set = new Set<number>();
    (facets?.papers || []).forEach((p) => { if (p.year && p.examType === cExam) set.add(p.year); });
    return [...set].sort((a, b) => b - a);
  }, [facets, cExam]);

  const customChapters = React.useMemo(
    () => (facets?.chapters || []).filter((c) => !cSubjects.length || cSubjects.includes(c.subject)),
    [facets, cSubjects]
  );

  const customTopics = React.useMemo(
    () => (facets?.topics || []).filter(
      (t) => (!cSubjects.length || cSubjects.includes(t.subject)) && (!cChapters.length || cChapters.includes(t.chapter))
    ),
    [facets, cSubjects, cChapters]
  );

  const customHasFilter = Boolean(
    cYears.length || cSubjects.length || cChapters.length || cTopics.length || cDifficulty || cType
  );

  const years = React.useMemo(() => {
    const set = new Set<number>();
    (facets?.papers || []).forEach((p) => { if (p.year && (!buildExam || p.examType === buildExam)) set.add(p.year); });
    return [...set].sort((a, b) => b - a);
  }, [facets, buildExam]);

  const buildShifts = React.useMemo(
    () => (facets?.papers || []).filter(
      (p) => p.examType === buildExam && (!buildYear || p.year === Number(buildYear)) && p.shiftOrSet
    ),
    [facets, buildExam, buildYear]
  );

  const pickerYears = React.useMemo(() => {
    const set = new Set<number>();
    (facets?.papers || []).forEach((p) => { if (p.year && (!qExam || p.examType === qExam)) set.add(p.year); });
    return [...set].sort((a, b) => b - a);
  }, [facets, qExam]);

  const pickerShifts = React.useMemo(
    () => (facets?.papers || []).filter(
      (p) => (!qExam || p.examType === qExam) && (!qYear || p.year === Number(qYear)) && p.shiftOrSet
    ),
    [facets, qExam, qYear]
  );

  const pages = Math.max(1, Math.ceil(bankTotal / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 flex gap-2">
        <Info className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
        <div className="text-[11px] text-slate-400 leading-relaxed">
          <b className="text-slate-200">Zero fake policy:</b> fresh deploy pe bank 0 hota hai.{' '}
          {facets && facets.total === 0
            ? <span className="text-emerald-300">Abhi khali hai — sahi hai.</span>
            : <>Bank me <b className="text-slate-200">{facets?.total ?? bankTotal}</b> questions aur <b className="text-slate-200">{facets?.papers.length ?? 0}</b> asli papers hain.</>}
        </div>
      </div>

      <div>
        <h3 className="font-bold text-slate-100 text-sm">🧪 Official Test Composer</h3>
        <p className="text-xs text-slate-400 mt-0.5">
          Test sab students ko Test Series me <span className="text-indigo-300 font-semibold">School-Connect Official</span> ke naam se dikhega.
        </p>
      </div>

      {msg && (
        <p className={`text-xs rounded-xl px-3 py-2 border inline-flex items-center gap-1.5 ${msg.ok ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30' : 'text-rose-300 bg-rose-500/10 border-rose-500/30'}`}>
          {msg.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />} {msg.text}
        </p>
      )}

      {/* A — PYQ PAPER AUTO-BUILD */}
      <div className="rounded-2xl bg-slate-900 border border-emerald-500/30 p-4 space-y-3">
        <div>
          <h4 className="font-bold text-slate-100 text-sm inline-flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-emerald-400" /> PYQ Paper auto-build
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Bank ke questions unke <b className="text-slate-200">year + shift</b> se group hokar seedha paper ban jate hain — 75 checkbox ticks karne ki zaroorat nahi.
            Dobara build karna safe hai: wahi paper refresh hota hai, naya duplicate nahi banta.
          </p>
        </div>
        <div className="grid sm:grid-cols-3 gap-2">
          <select value={buildExam} onChange={(e) => { setBuildExam(e.target.value); setBuildYear(''); setBuildShift(''); setPreview(null); }} className={inputCls}>
            {(facets?.exams.length ? facets.exams.map((x) => x.name) : EXAMS).map((x) => <option key={x}>{x}</option>)}
          </select>
          <select value={buildYear} onChange={(e) => { setBuildYear(e.target.value); setBuildShift(''); setPreview(null); }} className={inputCls}>
            <option value="">Sab years (max 20 papers)</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select value={buildShift} onChange={(e) => { setBuildShift(e.target.value); setPreview(null); }} className={inputCls}>
            <option value="">Us year ke sab shifts</option>
            {buildShifts.map((p) => <option key={p.shiftOrSet} value={p.shiftOrSet}>{p.shiftOrSet} ({p.count})</option>)}
          </select>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => runBuild(true)} disabled={building} className={btnGhost}>
            {building ? '…' : 'Preview (kuch publish nahi hoga)'}
          </button>
          <button onClick={() => runBuild(false)} disabled={building} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5">
            <Play className="w-3.5 h-3.5" /> {building ? 'Build ho raha…' : 'Papers build karein'}
          </button>
        </div>
        {preview && (
          <div className="rounded-xl border border-slate-800 divide-y divide-slate-800 max-h-56 overflow-auto">
            {preview.length === 0 ? (
              <p className="text-xs text-slate-500 p-3">Is scope me koi paper nahi.</p>
            ) : preview.map((p) => (
              <div key={`${p.year}-${p.shift}`} className="flex items-center justify-between px-3 py-2 text-xs">
                <span className="text-slate-200 truncate">{p.shift || `${p.year} paper`}</span>
                <span className="text-slate-500">{p.questions} Qs</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* B — CUSTOM PYQ TEST (syllabus-wise) */}
      <div className="rounded-2xl bg-slate-900 border border-amber-500/30 p-4 space-y-3">
        <div>
          <h4 className="font-bold text-slate-100 text-sm inline-flex items-center gap-1.5">
            <Wand2 className="w-4 h-4 text-amber-400" /> Custom PYQ test banao
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Asli shift ki jagah <b className="text-slate-200">syllabus se</b>: year, subject, chapter/topic,
            difficulty chuno aur kitne questions chahiye batao. Questions chapters par baant kar chune jate hain,
            aur unka original paper waise ka waisa rehta hai. Wahi filters dobara = wahi test refresh.
          </p>
        </div>

        <div className="grid sm:grid-cols-3 gap-2">
          <select value={cExam} onChange={(e) => { setCExam(e.target.value); setCPreview(null); }} className={inputCls}>
            {(facets?.exams.length ? facets.exams.map((x) => x.name) : EXAMS).map((x) => <option key={x}>{x}</option>)}
          </select>
          <select value={cDifficulty} onChange={(e) => { setCDifficulty(e.target.value); setCPreview(null); }} className={inputCls}>
            <option value="">Har difficulty</option>
            {['Easy', 'Medium', 'Moderate', 'Hard', 'Tough'].map((d) => <option key={d}>{d}</option>)}
          </select>
          <select value={cType} onChange={(e) => { setCType(e.target.value); setCPreview(null); }} className={inputCls}>
            <option value="">Har type</option>
            <option value="single_correct">MCQ (single correct)</option>
            <option value="numerical">Numerical / NAT</option>
            <option value="assertion_reason">Assertion–Reason</option>
          </select>
        </div>

        <div className="grid sm:grid-cols-3 gap-2">
          <label className="text-[10px] text-slate-500 space-y-1">
            Years (ek se zyada chun sakte ho)
            <select
              multiple
              size={4}
              value={cYears}
              onChange={(e) => { setCYears([...e.target.selectedOptions].map((o) => o.value)); setCPreview(null); }}
              className={`${inputCls} h-auto`}
            >
              {customYears.map((y) => <option key={y} value={String(y)}>{y}</option>)}
            </select>
          </label>
          <label className="text-[10px] text-slate-500 space-y-1">
            Subjects
            <select
              multiple
              size={4}
              value={cSubjects}
              onChange={(e) => { setCSubjects([...e.target.selectedOptions].map((o) => o.value)); setCChapters([]); setCTopics([]); setCPreview(null); }}
              className={`${inputCls} h-auto`}
            >
              {(facets?.subjects || []).map((x) => <option key={x.name} value={x.name}>{x.name} ({x.count})</option>)}
            </select>
          </label>
          <label className="text-[10px] text-slate-500 space-y-1">
            Chapters {facets?.chaptersTruncated && <span className="text-amber-400">(top 400)</span>}
            <select
              multiple
              size={4}
              value={cChapters}
              onChange={(e) => { setCChapters([...e.target.selectedOptions].map((o) => o.value)); setCTopics([]); setCPreview(null); }}
              className={`${inputCls} h-auto`}
            >
              {customChapters.map((c) => <option key={`${c.subject}|${c.name}`} value={c.name}>{c.name} ({c.count})</option>)}
            </select>
          </label>
        </div>

        {customTopics.length > 0 && (
          <label className="text-[10px] text-slate-500 space-y-1 block">
            Topics (optional — chapter ke andar aur baarik)
            <select
              multiple
              size={3}
              value={cTopics}
              onChange={(e) => { setCTopics([...e.target.selectedOptions].map((o) => o.value)); setCPreview(null); }}
              className={`${inputCls} h-auto`}
            >
              {customTopics.slice(0, 200).map((t) => <option key={`${t.chapter}|${t.name}`} value={t.name}>{t.name} ({t.count})</option>)}
            </select>
          </label>
        )}

        <div className="grid sm:grid-cols-3 gap-2">
          <input
            value={cTitle}
            onChange={(e) => { setCTitle(e.target.value); setCPreview(null); }}
            placeholder="Title (khali chhodo to apne aap banega)"
            className={`${inputCls} sm:col-span-2`}
          />
          <input
            value={cCount}
            onChange={(e) => { setCCount(e.target.value.replace(/\D/g, '').slice(0, 3)); setCPreview(null); }}
            placeholder="Kitne questions (max 200)"
            inputMode="numeric"
            className={inputCls}
          />
        </div>

        {!customHasFilter && (
          <p className="text-[11px] text-amber-300/90">
            Kam se kam ek filter chuniye — warna ye poore bank ka random slice ban jayega.
          </p>
        )}

        <div className="flex gap-2 flex-wrap">
          <button onClick={() => runCustom(true)} disabled={cBusy || !customHasFilter} className={btnGhost}>
            {cBusy ? '…' : 'Preview (kuch publish nahi hoga)'}
          </button>
          <button
            onClick={() => runCustom(false)}
            disabled={cBusy || !customHasFilter}
            className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5" /> {cBusy ? 'Ban raha…' : 'Custom test banao'}
          </button>
        </div>

        {cPreview && (
          <div className="rounded-xl border border-slate-800 p-3 space-y-2">
            <p className="text-xs text-slate-200 font-semibold">{cPreview.title}</p>
            <p className="text-[11px] text-slate-400">
              Pool me {cPreview.pool} · chune {cPreview.selected ?? cPreview.questions} · {cPreview.duration} min · {cPreview.totalMarks} marks
            </p>
            {[['Subject', cPreview.bySubject], ['Chapter', cPreview.byChapter], ['Year', cPreview.byYear]].map(([label, rows]) => (
              <div key={String(label)} className="flex flex-wrap gap-1">
                <span className="text-[10px] text-slate-500 mr-1">{String(label)}:</span>
                {(rows as Array<{ name: string; count: number }>).slice(0, 10).map((r) => (
                  <span key={r.name} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                    {r.name} · {r.count}
                  </span>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* C — MANUAL COMPOSE */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2.5">
        <h4 className="text-xs font-bold text-slate-300">Manual compose (mixed mock / chapter test)</h4>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Test title — jaise 'JEE Main 2026 Full Mock — 01'" className={inputCls} />
        <div className="grid sm:grid-cols-3 gap-2">
          <select value={exam} onChange={(e) => setExam(e.target.value)} className={inputCls}>
            {EXAMS.map((x) => <option key={x}>{x}</option>)}
          </select>
          <select value={testType} onChange={(e) => setTestType(e.target.value)} className={inputCls}>
            {['Full Mock', 'Chapter Test', 'PYQ Paper', 'Sectional Test', 'Booster Drill'].map((x) => <option key={x}>{x}</option>)}
          </select>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject (All)" className={inputCls} />
          <input value={duration} onChange={(e) => setDuration(e.target.value.replace(/\D/g, ''))} placeholder="Duration (minutes)" inputMode="numeric" className={inputCls} />
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className={inputCls}>
            {['Easy', 'Moderate', 'Tough'].map((x) => <option key={x}>{x}</option>)}
          </select>
          <div className="flex items-center justify-center rounded-lg bg-indigo-500/10 border border-indigo-500/40 text-xs text-indigo-200 font-bold">
            {selected.size} chune · {selected.size * 4} marks
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={publish} disabled={publishing} className="px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 hover:opacity-90 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5">
            <Play className="w-3.5 h-3.5" /> {publishing ? 'Publish ho raha…' : 'Publish karein'}
          </button>
          {selected.size > 0 && <button onClick={() => setSelected(new Set())} className={btnGhost}>Selection clear</button>}
        </div>
      </div>

      {/* Question picker */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
          <h4 className="text-xs font-bold text-slate-300">
            Bank se questions chuno ({selected.size} selected · filter me {bankTotal})
          </h4>
          <div className="flex gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input value={qSearchInput} onChange={(e) => setQSearchInput(e.target.value)} placeholder="Poore bank me search…" className={`${inputCls} pl-8 py-1.5 text-xs w-52`} />
            </div>
            <select value={qExam} onChange={(e) => { setQExam(e.target.value); setQYear(''); setQShift(''); setPage(0); }} className={`${inputCls} w-auto py-1.5 text-xs`}>
              <option value="">Sab exams</option>
              {(facets?.exams.length ? facets.exams.map((x) => x.name) : EXAMS).map((x) => <option key={x}>{x}</option>)}
            </select>
            <select value={qYear} onChange={(e) => { setQYear(e.target.value); setQShift(''); setPage(0); }} className={`${inputCls} w-auto py-1.5 text-xs`}>
              <option value="">Sab years</option>
              {pickerYears.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <select value={qShift} onChange={(e) => { setQShift(e.target.value); setPage(0); }} className={`${inputCls} w-auto py-1.5 text-xs max-w-[200px]`}>
              <option value="">Sab shifts</option>
              {pickerShifts.map((p) => <option key={p.shiftOrSet} value={p.shiftOrSet}>{p.shiftOrSet}</option>)}
            </select>
            <button
              onClick={() => { setShowOnlyMine(!showOnlyMine); setPage(0); }}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border ${showOnlyMine ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-300'}`}
            >
              <User className="w-3 h-3" /> Mine
            </button>
            <button onClick={selectPage} disabled={!bank.length} className={btnGhost} title="Is page ke sab select karein">
              <ListChecks className="w-3.5 h-3.5" />
            </button>
            <button onClick={load} className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-white">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-2">{[0, 1].map((i) => <div key={i} className="h-12 rounded-xl bg-slate-800/60 animate-pulse" />)}</div>
        ) : bank.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            Is filter me koi question nahi — filter badlein ya Question Bank tab se import karein.
          </p>
        ) : (
          <>
            <div className="space-y-1.5 max-h-80 overflow-y-auto custom-scrollbar">
              {bank.map((q) => (
                <button
                  key={q.id}
                  onClick={() => toggle(q.id)}
                  className={`w-full text-left p-2.5 rounded-lg border text-xs transition ${
                    selected.has(q.id) ? 'bg-indigo-500/15 border-indigo-500/60' : 'bg-slate-800/40 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <p className="text-slate-200 truncate">
                    {q.questionText.slice(0, 110)} {q.authorId === currentUser.id && <span className="text-emerald-400 text-[10px]">(MY)</span>}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {q.examType} · {q.subject} · {q.chapter}
                    {q.shiftOrSet ? ` · ${q.shiftOrSet}` : q.year ? ` · ${q.year}` : ''}
                    {q.questionType === 'numerical' ? ' · NAT' : ''}
                  </p>
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between mt-3">
              <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0 || loading} className={btnGhost}>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] text-slate-400">Page {page + 1} / {pages}</span>
              <button onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page + 1 >= pages || loading} className={btnGhost}>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
