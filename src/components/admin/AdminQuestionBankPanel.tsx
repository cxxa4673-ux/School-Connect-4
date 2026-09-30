/**
 * ADMIN CONSOLE → 📚 Question Bank.
 *
 * ExamGoal-model ka core: platform KHUD hazaaron PYQs bank karta hai, year →
 * date → shift ke hisaab se, aur wahi bank PYQ Explorer + CBT engine ko feed
 * karta hai.
 *
 * Ye panel pehle ek 100-row window tha: sirf newest 100 questions dikhte the,
 * search bhi unhi 100 me chalta tha, edit sirf text/solution ka hota tha, aur
 * delete ka matlab tha "poora bank uda do". 15,000 questions ka bank us UI se
 * chalana namumkin tha. Ab:
 *
 *  1. SERVER-SIDE filters + pagination — exam / year / shift / subject / type /
 *     status ke saath poore bank me search, page by page.
 *  2. IMPORT — file (.csv/.json) ya paste; bada import apne aap chunks me jata
 *     hai (progress bar ke saath), aur ids content se bante hain isliye dobara
 *     import karna DUPLICATE nahi, UPDATE hai.
 *  3. FULL EDIT — options, sahi answer, numerical answer/tolerance, shift,
 *     subject, exam, tags — sab kuch, sirf text/solution nahi.
 *  4. WITHDRAW ⇄ RESTORE — galti se hata diya to wapas aa jata hai. Permanent
 *     delete alag, confirm ke saath.
 *  5. SCOPED BULK DELETE — "2019 ke sab hatao" ab filter se hota hai; poora
 *     bank udane ke liye alag se PURGE likhna padta hai.
 *  6. PAPERS — bank me maujood har real paper (year + shift) ek click me
 *     publishable test ban jata hai, original paper order aur us saal ki
 *     marking scheme ke saath.
 */
import React from 'react';
import {
  Upload, Plus, RefreshCw, Trash2, Pencil, FileUp, Search, CheckCircle2, AlertCircle, Info,
  User, Trash, ChevronLeft, ChevronRight, Undo2, Layers, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  listPlatformQuestions,
  uploadPlatformQuestions,
  updatePlatformQuestion,
  withdrawPlatformQuestion,
  restorePlatformQuestions,
  bulkDeleteQuestions,
  buildPyqPapers,
  fetchBankFacets,
  parseBulkImport,
  purgeQuestionBank,
  type PlatformQuestion,
  type QuestionDraft,
  type QuestionFilters,
  type BankFacets,
} from '../../services/platformContentService';

const inputCls =
  'w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-indigo-500';
const btnGhost =
  'px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold hover:bg-slate-700 disabled:opacity-40';

const EXAMS = ['JEE Main', 'JEE Advanced', 'NEET UG', 'CBSE Class 12', 'CBSE Class 11', 'CBSE Class 10', 'SSC CGL', 'UPSC CSE'];
const DIFFICULTIES = ['Easy', 'Moderate', 'Tough'];
const PAGE_SIZES = [25, 50, 100, 200];

const SAMPLE_CSV = `questionText,optionA,optionB,optionC,optionD,correctOption,examType,subject,chapter,topic,year,shift,type,numericalAnswer,tolerance,difficulty,explanation
"A body is projected with speed u at angle 45°. Max height?","u²/2g","u²/4g","u²/8g","u²/g",B,JEE Main,Physics,Kinematics,Projectile Motion,2023,2023 Jan 24 Shift 1,single_correct,,,Moderate,"H = u²sin²θ/2g = u²/4g at 45°"
"If 2x + 3 = 11, find x.",,,,,,JEE Main,Mathematics,Linear Equations,Basics,2024,2024 Jan 27 Shift 2,numerical,4,0.01,Easy,"2x = 8 ⇒ x = 4"`;

const emptyDraft = (): QuestionDraft => ({
  questionText: '',
  options: ['', '', '', ''],
  correctOptionIndex: 0,
  examType: 'JEE Main',
  subject: 'Physics',
  chapter: '',
  topic: '',
  year: undefined,
  shiftOrSet: '',
  questionType: 'single_correct',
  difficulty: 'Moderate',
  explanation: '',
});

const fromQuestion = (q: PlatformQuestion): QuestionDraft => ({
  id: q.id,
  questionText: q.questionText,
  options: q.options.length ? [...q.options] : ['', '', '', ''],
  correctOptionIndex: q.correctOptionIndex ?? 0,
  examType: q.examType,
  subject: q.subject,
  chapter: q.chapter,
  topic: q.topic || '',
  year: q.year,
  shiftOrSet: q.shiftOrSet || '',
  questionType: (q.questionType as QuestionDraft['questionType']) || 'single_correct',
  numericalAnswer: q.numericalAnswer,
  numericalTolerance: q.numericalTolerance,
  difficulty: q.difficulty || 'Moderate',
  explanation: q.explanation || '',
  tags: q.tags,
});

export const AdminQuestionBankPanel: React.FC = () => {
  const { currentUser } = useApp();
  const me = React.useMemo(
    () => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }),
    [currentUser.id, currentUser.email, currentUser.role]
  );

  const [questions, setQuestions] = React.useState<PlatformQuestion[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = React.useState(false);

  // ── filters (server-side) ───────────────────────────────────────────────
  const [exam, setExam] = React.useState('');
  const [subject, setSubject] = React.useState('');
  const [year, setYear] = React.useState('');
  const [shift, setShift] = React.useState('');
  const [qType, setQType] = React.useState('');
  const [status, setStatus] = React.useState<'live' | 'withdrawn' | 'all'>('live');
  const [searchInput, setSearchInput] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [onlyMine, setOnlyMine] = React.useState(false);
  const [page, setPage] = React.useState(0);
  const [pageSize, setPageSize] = React.useState(50);

  // ── panels ──────────────────────────────────────────────────────────────
  const [showAdd, setShowAdd] = React.useState(false);
  const [showBulk, setShowBulk] = React.useState(false);
  const [showPapers, setShowPapers] = React.useState(false);
  const [draft, setDraft] = React.useState<QuestionDraft>(emptyDraft());
  const [rawPaste, setRawPaste] = React.useState('');
  const [fileName, setFileName] = React.useState('');
  const [parsed, setParsed] = React.useState<ReturnType<typeof parseBulkImport> | null>(null);
  const [progress, setProgress] = React.useState<{ done: number; total: number } | null>(null);
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  // ── edit ────────────────────────────────────────────────────────────────
  const [editId, setEditId] = React.useState('');
  const [editDraft, setEditDraft] = React.useState<QuestionDraft>(emptyDraft());

  // ── facets (papers / years / subjects that really exist) ────────────────
  const [facets, setFacets] = React.useState<BankFacets | null>(null);

  const flash = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    window.setTimeout(() => setMsg(null), 7000);
  };

  const filters: QuestionFilters = React.useMemo(
    () => ({
      exam: exam || undefined,
      subject: subject || undefined,
      year: year ? Number(year) : undefined,
      shift: shift || undefined,
      type: qType || undefined,
      q: search || undefined,
      mine: onlyMine || undefined,
      status,
    }),
    [exam, subject, year, shift, qType, search, onlyMine, status]
  );

  // Debounce the search box so typing does not fire a request per keystroke.
  React.useEffect(() => {
    const t = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(0);
    }, 400);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const load = React.useCallback(async () => {
    setLoading(true);
    const res = await listPlatformQuestions({ ...filters, limit: pageSize, offset: page * pageSize }, me);
    if (res.ok && res.data) {
      setQuestions(res.data.questions);
      setTotal(res.data.total);
    } else {
      setQuestions([]);
      setTotal(0);
      const quiet = (res.message || '').toLowerCase().includes('bank load');
      if (!quiet) flash(false, res.message || 'Bank load nahi hua.');
    }
    setLoading(false);
  }, [filters, page, pageSize, me]);

  const loadFacets = React.useCallback(async (refresh = false) => {
    const res = await fetchBankFacets({ refresh }, me);
    if (res.ok && res.data) setFacets(res.data);
  }, [me]);

  React.useEffect(() => { void load(); }, [load]);
  React.useEffect(() => { void loadFacets(); }, [loadFacets]);

  const refreshAll = async () => {
    await Promise.all([load(), loadFacets(true)]);
  };

  /* ── import ───────────────────────────────────────────────────────────── */

  const runParse = (text: string) => {
    const result = parseBulkImport(text);
    setParsed(result);
    return result;
  };

  const onFile = async (file: File | null) => {
    if (!file) return;
    setFileName(file.name);
    // 25 MB of text is ~8 000 questions; beyond that the browser tab suffers
    // long before the server does, so say so instead of freezing.
    if (file.size > 25 * 1024 * 1024) {
      flash(false, 'File 25 MB se badi hai — please chhote parts me todein.');
      return;
    }
    const text = await file.text();
    setRawPaste(text.length > 400_000 ? '' : text); // huge files: keep out of the textarea
    const result = runParse(text);
    flash(result.items.length > 0, `${result.items.length} questions parse hue${result.errors.length ? `, ${result.errors.length} warnings` : ''}.`);
  };

  const submitBulk = async () => {
    if (!parsed?.items.length) return;
    setBusy(true);
    setProgress({ done: 0, total: parsed.items.length });
    const res = await uploadPlatformQuestions(parsed.items, me, (p) => setProgress({ done: p.done, total: p.total }));
    setBusy(false);
    setProgress(null);
    if (res.ok) {
      flash(true, res.message || 'Import ho gaya.');
      setShowBulk(false);
      setRawPaste('');
      setFileName('');
      setParsed(null);
      if (fileRef.current) fileRef.current.value = '';
      void refreshAll();
    } else flash(false, res.message || 'Import fail hua.');
  };

  const submitSingle = async () => {
    const isNum = draft.questionType === 'numerical';
    if (!draft.questionText.trim() || !draft.chapter.trim() || !draft.subject.trim()) {
      flash(false, 'Question, subject aur chapter zaroori hain.');
      return;
    }
    if (isNum && (draft.numericalAnswer === undefined || Number.isNaN(draft.numericalAnswer))) {
      flash(false, 'Numerical question me answer chahiye.');
      return;
    }
    if (!isNum && draft.options.filter((o) => o.trim()).length < 2) {
      flash(false, 'Kam se kam 2 options chahiye.');
      return;
    }
    setBusy(true);
    const res = await uploadPlatformQuestions(
      { ...draft, options: isNum ? [] : draft.options.filter((o) => o.trim()) },
      me
    );
    setBusy(false);
    if (res.ok) {
      flash(true, res.message || 'Question add ho gaya.');
      setShowAdd(false);
      setDraft({ ...emptyDraft(), examType: draft.examType, subject: draft.subject, year: draft.year, shiftOrSet: draft.shiftOrSet });
      void refreshAll();
    } else flash(false, res.message || 'Add fail hua.');
  };

  /* ── row actions ──────────────────────────────────────────────────────── */

  const saveEdit = async () => {
    const isNum = editDraft.questionType === 'numerical';
    const payload: Partial<QuestionDraft> = {
      ...editDraft,
      options: isNum ? [] : editDraft.options.filter((o) => o.trim()),
    };
    delete (payload as { id?: string }).id;
    setBusy(true);
    const res = await updatePlatformQuestion(editId, payload, me);
    setBusy(false);
    if (res.ok) {
      flash(true, 'Update ho gaya.');
      setEditId('');
      void load();
    } else flash(false, res.message || 'Update fail hua.');
  };

  const withdraw = async (q: PlatformQuestion) => {
    const res = await withdrawPlatformQuestion(q.id, me);
    if (res.ok) {
      flash(true, `Withdraw ho gaya — "Withdrawn" filter se Restore kar sakte ho.`);
      void refreshAll();
    } else flash(false, res.message || 'Withdraw fail hua.');
  };

  const restoreOne = async (q: PlatformQuestion) => {
    const res = await restorePlatformQuestions({ ids: [q.id] }, me);
    if (res.ok) {
      flash(true, 'Question wapas live hai.');
      void refreshAll();
    } else flash(false, res.message || 'Restore fail hua.');
  };

  const hardDeleteOne = async (q: PlatformQuestion) => {
    if (!window.confirm('Ye question PERMANENTLY delete hoga (undo nahi). OK?')) return;
    const res = await withdrawPlatformQuestion(q.id, me, { hard: true });
    if (res.ok) {
      flash(true, 'Permanently delete ho gaya.');
      void refreshAll();
    } else flash(false, res.message || 'Delete fail hua.');
  };

  /* ── scoped bulk actions ──────────────────────────────────────────────── */

  // Mirrors the server's scope test (`hasAnyScope`). Viewing "Withdrawn" is a
  // scope as well — "restore everything I just withdrew" is a real workflow.
  const hasScope = Boolean(exam || subject || year || shift || qType || search || onlyMine || status !== 'live');

  const scopeLabel = [
    exam || null,
    year ? `Year ${year}` : null,
    shift || null,
    subject || null,
    qType || null,
    search ? `"${search}"` : null,
    onlyMine ? 'My uploads' : null,
  ].filter(Boolean).join(' · ') || 'poora bank';

  const bulkWithdraw = async () => {
    if (!hasScope) { flash(false, 'Pehle koi filter lagao — bina scope ke bulk withdraw allowed nahi.'); return; }
    if (!window.confirm(`${total} questions withdraw karein? (${scopeLabel})\n\nYe reversible hai — Restore se wapas aa jayenge.`)) return;
    setBusy(true);
    const res = await bulkDeleteQuestions({ filters, mode: 'withdraw' }, me);
    setBusy(false);
    if (res.ok) { flash(true, res.message || 'Withdraw ho gaya.'); void refreshAll(); }
    else flash(false, res.message || 'Withdraw fail hua.');
  };

  const bulkRestore = async () => {
    // No scope at all = "bring back every question I ever withdrew", which is
    // rarely what someone means. Ask before doing it.
    if (!hasScope && !window.confirm('Bank ke SAARE withdrawn questions wapas live kar dein?')) return;
    setBusy(true);
    const res = await restorePlatformQuestions({ filters, confirm: hasScope ? undefined : 'ALL' }, me);
    setBusy(false);
    if (res.ok) { flash(true, res.message || 'Restore ho gaya.'); void refreshAll(); }
    else flash(false, res.message || 'Restore fail hua.');
  };

  const bulkHardDelete = async () => {
    if (!hasScope) { flash(false, 'Bina filter ke permanent delete allowed nahi — "Purge All" alag button hai.'); return; }
    const typed = window.prompt(`PERMANENT delete: ${scopeLabel} (${total} questions).\n\nConfirm karne ke liye DELETE likhein:`);
    if (typed !== 'DELETE') { flash(false, 'Cancel — kuch delete nahi hua.'); return; }
    setBusy(true);
    const res = await bulkDeleteQuestions({ filters, mode: 'hard', confirm: 'DELETE' }, me);
    setBusy(false);
    if (res.ok) { flash(true, res.message || 'Delete ho gaya.'); void refreshAll(); }
    else flash(false, res.message || 'Delete fail hua.');
  };

  const handlePurgeAll = async () => {
    const typed = window.prompt('POORA bank permanently delete hoga. Undo nahi hota.\n\nConfirm karne ke liye PURGE likhein:');
    if (typed !== 'PURGE') { flash(false, 'Cancel — kuch delete nahi hua.'); return; }
    setBusy(true);
    const res = await purgeQuestionBank(me);
    setBusy(false);
    if (res.ok) { flash(true, res.message || 'Bank khali ho gaya.'); void refreshAll(); }
    else flash(false, res.message || 'Purge fail hua.');
  };

  /* ── paper builder ────────────────────────────────────────────────────── */

  const buildPapers = async (opts: { examType: string; year?: number; shift?: string }) => {
    setBusy(true);
    const res = await buildPyqPapers(opts, me);
    setBusy(false);
    if (res.ok) { flash(true, res.message || 'Papers ban gaye.'); void refreshAll(); }
    else flash(false, res.message || 'Paper build fail hua.');
  };

  /* ── derived ──────────────────────────────────────────────────────────── */

  const years = React.useMemo(() => {
    const set = new Set<number>();
    (facets?.papers || []).forEach((p) => { if (p.year) set.add(p.year); });
    return [...set].sort((a, b) => b - a);
  }, [facets]);

  const shiftsForFilter = React.useMemo(() => {
    const list = (facets?.papers || []).filter(
      (p) => (!exam || p.examType === exam) && (!year || p.year === Number(year))
    );
    return list.filter((p) => p.shiftOrSet);
  }, [facets, exam, year]);

  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);

  const resetFilters = () => {
    setExam(''); setSubject(''); setYear(''); setShift(''); setQType('');
    setStatus('live'); setSearchInput(''); setSearch(''); setOnlyMine(false); setPage(0);
  };

  /* ── render ───────────────────────────────────────────────────────────── */

  const draftEditor = (d: QuestionDraft, set: (patch: Partial<QuestionDraft>) => void) => {
    const isNum = d.questionType === 'numerical';
    return (
      <div className="space-y-2.5">
        <textarea
          value={d.questionText}
          onChange={(e) => set({ questionText: e.target.value })}
          rows={3}
          placeholder="Question ka text (LaTeX $…$ chalega)…"
          className={inputCls}
        />

        <div className="grid sm:grid-cols-3 gap-2">
          <select value={d.questionType} onChange={(e) => set({ questionType: e.target.value as QuestionDraft['questionType'] })} className={inputCls}>
            <option value="single_correct">MCQ — single correct</option>
            <option value="numerical">Numerical (Section B)</option>
            <option value="assertion_reason">Assertion–Reason</option>
          </select>
          <select value={d.examType} onChange={(e) => set({ examType: e.target.value })} className={inputCls}>
            {EXAMS.map((x) => <option key={x}>{x}</option>)}
          </select>
          <select value={d.difficulty} onChange={(e) => set({ difficulty: e.target.value })} className={inputCls}>
            {DIFFICULTIES.map((x) => <option key={x}>{x}</option>)}
          </select>
        </div>

        {isNum ? (
          <div className="grid sm:grid-cols-2 gap-2">
            <input
              value={d.numericalAnswer ?? ''}
              onChange={(e) => set({ numericalAnswer: e.target.value === '' ? undefined : Number(e.target.value) })}
              placeholder="Numerical answer *"
              inputMode="decimal"
              className={inputCls}
            />
            <input
              value={d.numericalTolerance ?? ''}
              onChange={(e) => set({ numericalTolerance: e.target.value === '' ? undefined : Number(e.target.value) })}
              placeholder="Tolerance (0 = exact)"
              inputMode="decimal"
              className={inputCls}
            />
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-2">
            {d.options.map((o, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => set({ correctOptionIndex: i })}
                  title="Sahi option chuno"
                  className={`w-7 h-7 rounded-full border text-[11px] font-bold flex-shrink-0 ${
                    d.correctOptionIndex === i ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-slate-800 border-slate-600 text-slate-400'
                  }`}
                >
                  {String.fromCharCode(65 + i)}
                </button>
                <input
                  value={o}
                  onChange={(e) => { const options = [...d.options]; options[i] = e.target.value; set({ options }); }}
                  placeholder={`Option ${String.fromCharCode(65 + i)}`}
                  className={inputCls}
                />
              </div>
            ))}
          </div>
        )}

        <div className="grid sm:grid-cols-3 gap-2">
          <input value={d.subject} onChange={(e) => set({ subject: e.target.value })} placeholder="Subject *" className={inputCls} />
          <input value={d.chapter} onChange={(e) => set({ chapter: e.target.value })} placeholder="Chapter *" className={inputCls} />
          <input value={d.topic || ''} onChange={(e) => set({ topic: e.target.value })} placeholder="Topic" className={inputCls} />
          <input
            value={d.year ?? ''}
            onChange={(e) => set({ year: e.target.value ? Number(e.target.value.replace(/\D/g, '')) : undefined })}
            placeholder="Year (2024)"
            inputMode="numeric"
            className={inputCls}
          />
          <input
            value={d.shiftOrSet || ''}
            onChange={(e) => set({ shiftOrSet: e.target.value })}
            placeholder="Shift — jaise 2024 Jan 27 Shift 1"
            className={`${inputCls} sm:col-span-2`}
          />
        </div>

        <textarea
          value={d.explanation || ''}
          onChange={(e) => set({ explanation: e.target.value })}
          rows={3}
          placeholder="Solution / explanation (students ko yahi dikhega)"
          className={inputCls}
        />
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 flex gap-2">
        <Info className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
        <div className="text-[11px] text-slate-400 leading-relaxed">
          <b className="text-slate-200">Zero fake data policy:</b> naye deploy pe bank 0 se start hota hai; demo seed kabhi Supabase me nahi jata.
          {facets ? (
            <>
              {' '}Bank me <b className="text-slate-200">{facets.total}</b> questions ·{' '}
              <b className="text-slate-200">{facets.papers.length}</b> papers ·{' '}
              <b className="text-amber-300">{facets.withdrawn}</b> withdrawn.
              {facets.truncated && <span className="text-amber-300"> (Count 40k rows tak scan hota hai.)</span>}
            </>
          ) : null}
          {' '}Import dobara chalane se duplicate nahi banta — wahi question <b className="text-emerald-300">update</b> ho jata hai.
        </div>
      </div>

      {/* Header actions */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="font-bold text-slate-100 text-sm">📚 Question Bank (PYQ + Practice)</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Filter me <b className="text-indigo-300">{total}</b> questions · page {page + 1}/{pages}
            {total > 0 && <> · dikh rahe hain {from}–{to}</>}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => { setShowBulk(true); setShowPapers(false); setParsed(null); }} className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 text-white text-xs font-bold inline-flex items-center gap-1.5">
            <FileUp className="w-3.5 h-3.5" /> Bulk Import
          </button>
          <button onClick={() => { setShowPapers(!showPapers); setShowBulk(false); }} className="px-3 py-1.5 rounded-lg bg-slate-800 border border-indigo-500/40 text-indigo-200 text-xs font-bold inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" /> Papers ({facets?.papers.length ?? 0})
          </button>
          <button onClick={() => { setShowAdd(!showAdd); setDraft(emptyDraft()); }} className={btnGhost}>
            <Plus className="w-3.5 h-3.5 inline mr-1" /> Single Add
          </button>
          <button onClick={refreshAll} className={btnGhost} title="Refresh">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {(facets?.total ?? 0) > 0 && (
            <button onClick={handlePurgeAll} disabled={busy} className="px-3 py-1.5 rounded-lg bg-red-500/20 border border-red-500/40 text-red-200 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40">
              <Trash className="w-3.5 h-3.5" /> Purge All
            </button>
          )}
        </div>
      </div>

      {msg && (
        <p className={`text-xs rounded-xl px-3 py-2 border inline-flex items-center gap-1.5 ${msg.ok ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30' : 'text-rose-300 bg-rose-500/10 border-rose-500/30'}`}>
          {msg.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />} {msg.text}
        </p>
      )}

      {/* PAPERS — year → shift → one-click publish */}
      {showPapers && (
        <div className="rounded-2xl bg-slate-900 border border-indigo-500/40 p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h4 className="font-bold text-slate-100 text-sm inline-flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-indigo-400" /> Bank ke real papers (year · shift)
            </h4>
            <button onClick={() => setShowPapers(false)} className={btnGhost}><X className="w-3.5 h-3.5" /></button>
          </div>
          <p className="text-[11px] text-slate-400">
            Har row ek asli paper hai. <b className="text-slate-200">Build paper</b> dabao → Test Series me wahi paper publish ho jayega:
            original order (Physics → Chemistry → Maths, numericals baad me), us saal ki marking scheme, aur dobara dabane par
            duplicate nahi — refresh.
          </p>
          {!facets?.papers.length ? (
            <p className="text-xs text-slate-500">Abhi bank khali hai — pehle import karein.</p>
          ) : (
            <div className="max-h-80 overflow-auto rounded-xl border border-slate-800 divide-y divide-slate-800">
              {facets.papers.slice(0, 200).map((p) => (
                <div key={`${p.examType}|${p.year}|${p.shiftOrSet}`} className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-slate-800/40">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-200 truncate">
                      {p.shiftOrSet || `${p.year ?? '—'} ${p.examType}`}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {p.examType} · {p.year ?? '—'} · {p.count} Qs
                      {p.withdrawn > 0 && <span className="text-amber-400"> · {p.withdrawn} withdrawn</span>}
                      {p.linked > 0 && <span className="text-emerald-400"> · paper linked</span>}
                    </p>
                  </div>
                  <div className="flex gap-1.5 flex-shrink-0">
                    <button
                      onClick={() => { setExam(p.examType); setYear(p.year ? String(p.year) : ''); setShift(p.shiftOrSet); setPage(0); setShowPapers(false); }}
                      className={btnGhost}
                    >
                      Open
                    </button>
                    <button
                      onClick={() => buildPapers({ examType: p.examType, year: p.year ?? undefined, shift: p.shiftOrSet })}
                      disabled={busy}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-40"
                    >
                      Build paper
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {years.length > 0 && (
            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="text-[11px] text-slate-400">Poora saal ek click me:</span>
              {years.slice(0, 16).map((y) => (
                <button
                  key={y}
                  onClick={() => buildPapers({ examType: exam || facets?.exams[0]?.name || 'JEE Main', year: y })}
                  disabled={busy}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-bold hover:bg-slate-700 disabled:opacity-40"
                >
                  {y}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SINGLE ADD */}
      {showAdd && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
          {draftEditor(draft, (patch) => setDraft((d) => ({ ...d, ...patch })))}
          <div className="flex gap-2">
            <button onClick={submitSingle} disabled={busy} className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold">
              {busy ? 'Save ho raha…' : 'Bank me add karein'}
            </button>
            <button onClick={() => setShowAdd(false)} className={btnGhost}>Cancel</button>
          </div>
        </div>
      )}

      {/* BULK IMPORT */}
      {showBulk && (
        <div className="rounded-2xl bg-slate-900 border border-indigo-500/40 p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h4 className="font-bold text-slate-100 text-sm inline-flex items-center gap-1.5">
              <Upload className="w-4 h-4 text-indigo-400" /> Bulk Import — file ya paste
            </h4>
            <div className="flex gap-2">
              <button onClick={() => { setRawPaste(SAMPLE_CSV); runParse(SAMPLE_CSV); }} className="text-[11px] text-indigo-300 hover:text-indigo-200 underline">
                Sample format
              </button>
              <button onClick={() => setShowBulk(false)} className={btnGhost}><X className="w-3.5 h-3.5" /></button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => fileRef.current?.click()} className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5">
              <FileUp className="w-3.5 h-3.5" /> .csv / .json file chunein
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.json,text/csv,application/json,text/plain"
              onChange={(e) => onFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            {fileName && <span className="text-[11px] text-slate-400">{fileName}</span>}
          </div>

          <p className="text-[11px] text-slate-400">
            Columns (order matter nahi karta):{' '}
            <code className="text-[10px] text-slate-300">
              questionText, optionA..E, correctOption, examType, subject, chapter, topic, year, <b className="text-emerald-300">shift</b>,{' '}
              <b className="text-emerald-300">type</b>, <b className="text-emerald-300">numericalAnswer</b>, tolerance, difficulty, explanation, tags
            </code>
            . Bada import apne aap chunks me jayega.
          </p>

          <textarea
            value={rawPaste}
            onChange={(e) => setRawPaste(e.target.value)}
            rows={6}
            placeholder="Ya seedha CSV/JSON paste karein…"
            className={`${inputCls} font-mono text-xs`}
          />

          <div className="flex gap-2 flex-wrap">
            <button onClick={() => runParse(rawPaste)} className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold">Parse karein</button>
            {parsed && parsed.items.length > 0 && (
              <button onClick={submitBulk} disabled={busy} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold">
                {busy ? 'Import ho raha…' : `${parsed.items.length} questions import karein`}
              </button>
            )}
          </div>

          {progress && (
            <div className="space-y-1">
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-emerald-500 transition-all" style={{ width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%` }} />
              </div>
              <p className="text-[11px] text-slate-400">{progress.done} / {progress.total} bheje ja chuke hain…</p>
            </div>
          )}

          {parsed && (
            <div className="text-xs space-y-1">
              <p className={parsed.items.length ? 'text-emerald-300' : 'text-rose-300'}>
                {parsed.items.length} valid question{parsed.items.length !== 1 ? 's' : ''} mile
                {parsed.errors.length > 0 && <span className="text-amber-300"> · {parsed.errors.length} skip</span>}
              </p>
              {parsed.errors.slice(0, 5).map((e, i) => <p key={i} className="text-amber-300">⚠ {e}</p>)}
              {parsed.items.slice(0, 3).map((q, i) => (
                <p key={i} className="text-slate-400 truncate">
                  • {q.questionText.slice(0, 70)}… [{q.examType} · {q.subject} · {q.shiftOrSet || q.year || '—'} · {q.questionType}]
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* FILTERS */}
      <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-3 space-y-2">
        <div className="flex gap-2 flex-wrap items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Poore bank me search (question / chapter / topic)…"
              className={`${inputCls} pl-8 text-xs`}
            />
          </div>
          <select value={exam} onChange={(e) => { setExam(e.target.value); setShift(''); setPage(0); }} className={`${inputCls} w-auto text-xs`}>
            <option value="">Sab exams</option>
            {(facets?.exams.length ? facets.exams.map((x) => x.name) : EXAMS).map((x) => <option key={x}>{x}</option>)}
          </select>
          <select value={year} onChange={(e) => { setYear(e.target.value); setShift(''); setPage(0); }} className={`${inputCls} w-auto text-xs`}>
            <option value="">Sab years</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select value={shift} onChange={(e) => { setShift(e.target.value); setPage(0); }} className={`${inputCls} w-auto text-xs max-w-[220px]`}>
            <option value="">Sab shifts</option>
            {shiftsForFilter.map((p) => <option key={p.shiftOrSet} value={p.shiftOrSet}>{p.shiftOrSet} ({p.count})</option>)}
          </select>
          <select value={subject} onChange={(e) => { setSubject(e.target.value); setPage(0); }} className={`${inputCls} w-auto text-xs`}>
            <option value="">Sab subjects</option>
            {(facets?.subjects || []).map((s) => <option key={s.name} value={s.name}>{s.name} ({s.count})</option>)}
          </select>
          <select value={qType} onChange={(e) => { setQType(e.target.value); setPage(0); }} className={`${inputCls} w-auto text-xs`}>
            <option value="">Sab types</option>
            <option value="single_correct">MCQ</option>
            <option value="numerical">Numerical</option>
            <option value="assertion_reason">Assertion–Reason</option>
          </select>
          <select value={status} onChange={(e) => { setStatus(e.target.value as 'live' | 'withdrawn' | 'all'); setPage(0); }} className={`${inputCls} w-auto text-xs`}>
            <option value="live">Live</option>
            <option value="withdrawn">Withdrawn</option>
            <option value="all">Live + Withdrawn</option>
          </select>
          <button
            onClick={() => { setOnlyMine(!onlyMine); setPage(0); }}
            className={`px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border transition ${
              onlyMine ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <User className="w-3.5 h-3.5" /> My uploads
          </button>
          {hasScope && <button onClick={resetFilters} className={btnGhost}>Clear</button>}
        </div>

        {/* Scoped bulk actions */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800">
          <span className="text-[11px] text-slate-500">Scope: <b className="text-slate-300">{scopeLabel}</b> · {total} Qs</span>
          <button onClick={bulkWithdraw} disabled={busy || !hasScope || total === 0} className={btnGhost}>
            <Trash2 className="w-3.5 h-3.5 inline mr-1" /> Withdraw scope
          </button>
          <button onClick={bulkRestore} disabled={busy || !hasScope} className={btnGhost}>
            <Undo2 className="w-3.5 h-3.5 inline mr-1" /> Restore scope
          </button>
          <button onClick={bulkHardDelete} disabled={busy || !hasScope || total === 0} className="px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-semibold hover:bg-red-500/20 disabled:opacity-40">
            Delete permanently
          </button>
        </div>
      </div>

      {/* LIST */}
      {loading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 rounded-xl bg-slate-900 border border-slate-800 animate-pulse" />)}</div>
      ) : questions.length === 0 ? (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-8 text-center">
          <p className="text-slate-200 font-semibold text-sm">Is filter me koi question nahi</p>
          <p className="text-xs text-slate-500 mt-1">
            {hasScope ? 'Filter badal kar dekhein ya Clear dabayein.' : 'Bulk Import se shuruaat karein — file ya paste, dono chalega.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {questions.map((q) => (
            <div key={q.id} className={`rounded-xl bg-slate-900 border p-3.5 ${q.withdrawnAt ? 'border-amber-500/30' : 'border-slate-800'}`}>
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="flex-1 min-w-[220px]">
                  <p className="text-sm text-slate-100">{q.questionText.slice(0, 160)}{q.questionText.length > 160 ? '…' : ''}</p>
                  <p className="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-x-2 gap-y-1 items-center">
                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">{q.examType}</span>
                    <span>{q.subject}</span>
                    <span>· {q.chapter}</span>
                    {q.year ? <span>· {q.year}</span> : null}
                    {q.shiftOrSet ? <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">{q.shiftOrSet}</span> : <span className="text-amber-400/80">· shift missing</span>}
                    {q.questionType === 'numerical'
                      ? <span className="text-sky-300">· NAT = {q.numericalAnswer ?? '—'}{q.numericalTolerance ? ` ±${q.numericalTolerance}` : ''}</span>
                      : <span className="text-emerald-500/70">· ✓ {String.fromCharCode(65 + (q.correctOptionIndex || 0))}</span>}
                    {q.difficulty ? <span>· {q.difficulty}</span> : null}
                    {q.testId && <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px]">IN PAPER</span>}
                    {q.withdrawnAt && <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px]">WITHDRAWN</span>}
                    {q.authorId === currentUser.id && <span className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 text-[10px]">MY UPLOAD</span>}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {editId === q.id ? (
                    <>
                      <button onClick={saveEdit} disabled={busy} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold disabled:opacity-40">Save</button>
                      <button onClick={() => setEditId('')} className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-[11px]">Cancel</button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => { setEditId(q.id); setEditDraft(fromQuestion(q)); }} title="Edit (sab fields)" className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-white">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {q.withdrawnAt ? (
                        <button onClick={() => restoreOne(q)} title="Restore" className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-emerald-300 hover:bg-emerald-500/10">
                          <Undo2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button onClick={() => withdraw(q)} title="Withdraw (reversible)" className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-amber-300 hover:bg-amber-500/10">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button onClick={() => hardDeleteOne(q)} title="Permanently delete" className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-rose-400 hover:bg-rose-500/10">
                        <Trash className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              {editId === q.id && (
                <div className="mt-3 pt-3 border-t border-slate-800">
                  {draftEditor(editDraft, (patch) => setEditDraft((d) => ({ ...d, ...patch })))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* PAGINATION */}
      {total > 0 && (
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0 || loading} className={btnGhost}>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs text-slate-400">Page <b className="text-slate-200">{page + 1}</b> / {pages}</span>
            <button onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page + 1 >= pages || loading} className={btnGhost}>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-500">Per page</span>
            <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }} className={`${inputCls} w-auto text-xs py-1`}>
              {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
