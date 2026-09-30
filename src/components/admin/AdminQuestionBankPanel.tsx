/**
 * ADMIN CONSOLE → 📚 Question Bank.
 *
 * ExamGoal-model ka core: platform KHUD hazaaron PYQs bank karta hai. Teen
 * kaam — (1) Bulk Import: Excel/Notion me banaya CSV ya JSON yahan paste karo,
 * (2) Single add, (3) Edit/Withdraw. Har question pe exam/subject/chapter/
 * year/difficulty tags — PYQ Explorer ke filters inhi pe chalte hain, isliye
 * bank bharte hi poora practice system jag ho jata hai.
 *
 * FIX for "Maine koi data upload nahi kiya fir bhi data dikh raha hai":
 * - Bank platform-wide hai: sabhi admins ke uploads dikhte hain
 * - "My Uploads" filter se sirf aapke uploads dekhein
 * - Clear messaging jab aapne 0 upload kiya ho lekin bank me data ho
 */
import React from 'react';
import { Upload, Plus, RefreshCw, Trash2, Pencil, FileUp, Search, CheckCircle2, AlertCircle, Info, User, Trash } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AdminNeetPaperCatalog, neetPaperReferences } from './AdminNeetPaperCatalog';
import { datedNeetPyqError } from '../../lib/neetPyqQuestionFormat';
import { Button } from '../ui/Button';
import {
  listPlatformQuestions,
  uploadPlatformQuestions,
  updatePlatformQuestion,
  withdrawPlatformQuestion,
  parseBulkImport,
  purgeQuestionBank,
  type PlatformQuestion,
  type QuestionDraft,
} from '../../services/platformContentService';

const inputCls =
  'w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-indigo-500';

// Blank format only — a fabricated example question must never be imported as a real PYQ.
const NEET_QUESTION_CSV_HEADER = 'questionText,optionA,optionB,optionC,optionD,correctOption,examType,subject,chapter,topic,year,shiftOrSet,difficulty,explanation';

export const AdminQuestionBankPanel: React.FC = () => {
  const { currentUser } = useApp();
  const me = React.useMemo(() => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }), [currentUser.id, currentUser.email, currentUser.role]);

  const [questions, setQuestions] = React.useState<PlatformQuestion[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [filterExam, setFilterExam] = React.useState('');
  const [filterPaper, setFilterPaper] = React.useState('');
  const [pageOffset, setPageOffset] = React.useState(0);
  const [search, setSearch] = React.useState('');
  const [showOnlyMine, setShowOnlyMine] = React.useState(false);

  // Single-add form
  const [showAdd, setShowAdd] = React.useState(false);
  const [draft, setDraft] = React.useState<QuestionDraft>({
    questionText: '', options: ['', '', '', ''], correctOptionIndex: -1,
    examType: 'NEET UG', subject: 'Physics', chapter: '', topic: '', difficulty: 'Medium', explanation: '',
  });

  // Bulk import
  const [showBulk, setShowBulk] = React.useState(false);
  const [rawPaste, setRawPaste] = React.useState('');
  const [parsed, setParsed] = React.useState<ReturnType<typeof parseBulkImport> | null>(null);
  const [uploading, setUploading] = React.useState(false);

  // Edit
  const [editId, setEditId] = React.useState('');
  const [editDraft, setEditDraft] = React.useState<{
    questionText: string; options: string[]; correctOptionIndex: number;
    subject: string; chapter: string; topic: string; year?: number;
    shiftOrSet: string; difficulty: string; explanation: string;
  }>({
    questionText: '', options: [], correctOptionIndex: -1,
    subject: '', chapter: '', topic: '', shiftOrSet: '', difficulty: 'Medium', explanation: '',
  });
  const [purging, setPurging] = React.useState(false);
  const loadVersion = React.useRef(0);

  const flash = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    setTimeout(() => setMsg(null), 6000);
  };

  const load = React.useCallback(async () => {
    const version = ++loadVersion.current;
    setLoading(true);
    const res = await listPlatformQuestions({ exam: filterExam || undefined, paper: filterPaper || undefined, limit: 100, offset: pageOffset }, me);
    if (version !== loadVersion.current) return; // paper/page changed while an older request was in flight
    if (res.ok && res.data) {
      setLoadError(null);
      if (pageOffset > 0 && !res.data.questions.length && res.data.total > 0) {
        setPageOffset(Math.floor((res.data.total - 1) / 100) * 100);
      }
      setQuestions(res.data.questions);
      setTotal(res.data.total);
    } else {
      // A failed read is NOT an empty bank. Don't hide server/auth/DB errors
      // behind "0 questions": the actual count is unknown until retry succeeds.
      setLoadError(res.message || 'Bank load nahi hua.');
      setQuestions([]);
      setTotal(0);
    }
    setLoading(false);
  }, [filterExam, filterPaper, pageOffset, me]);

  const handlePurgeAll = async () => {
    if (!confirm('Saare questions delete karne hain? Ye action undo nahi hota. OK dabao.')) return;
    setPurging(true);
    const res = await purgeQuestionBank(me);
    setPurging(false);
    if (res.ok) {
      flash(true, (res.data as any)?.message || `${(res.data as any)?.deleted || 0} questions delete ho gaye. Ab bank 0 se start hoga.`);
      load();
    } else flash(false, res.message || 'Purge fail hua.');
  };

  React.useEffect(() => {
    load();
    return () => { loadVersion.current++; };
  }, [load]);

  const submitSingle = async () => {
    const filledOptions = draft.options.filter((o) => o.trim());
    if (!draft.questionText.trim() || filledOptions.length < 2 || !draft.chapter.trim()) {
      flash(false, 'Question, kam se kam 2 options aur chapter zaroori hain.');
      return;
    }
    if (!draft.options[draft.correctOptionIndex]?.trim() || !draft.options.slice(0, filledOptions.length).every((o) => o.trim())) {
      flash(false, 'Options bina gap ke bharein aur sahi answer wala option chunen.');
      return;
    }
    const neetError = datedNeetPyqError({ ...draft, options: filledOptions });
    if (neetError) { flash(false, neetError); return; }
    setUploading(true);
    const res = await uploadPlatformQuestions(
      { ...draft, options: filledOptions },
      me
    );
    setUploading(false);
    if (res.ok) {
      flash(true, res.message || 'Question add ho gaya.');
      setShowAdd(false);
      setDraft({ ...draft, questionText: '', options: ['', '', '', ''], correctOptionIndex: -1, chapter: '', topic: '', explanation: '' });
      load();
    } else flash(false, res.message || 'Add fail hua.');
  };

  const runParse = () => setParsed(parseBulkImport(rawPaste));

  const choosePaper = (paper: { year: number; shiftOrSet: string }) => {
    setFilterExam('NEET UG');
    setFilterPaper(paper.shiftOrSet);
    setPageOffset(0);
    setDraft((d) => ({
      ...d, questionText: '', options: ['', '', '', ''], correctOptionIndex: -1,
      chapter: '', topic: '', explanation: '', examType: 'NEET UG',
      year: paper.year, shiftOrSet: paper.shiftOrSet,
    }));
    setShowAdd(true);
  };

  const submitBulk = async () => {
    if (!parsed?.items.length || parsed.errors.length) return;
    setUploading(true);
    const res = await uploadPlatformQuestions(parsed.items, me);
    setUploading(false);
    if (res.ok) {
      const skipped = res.data?.skipped?.length ?? 0;
      flash(!skipped, `${res.data?.inserted ?? 0} questions import hue.${skipped ? ` ${skipped} rows server ne reject kiye — sahi karke dobara add karein.` : ''}`);
      setShowBulk(false);
      setRawPaste('');
      setParsed(null);
      load();
    } else flash(false, res.message || 'Import fail hua.');
  };

  const saveEdit = async (q: PlatformQuestion) => {
    if (!editDraft.questionText.trim() || !editDraft.subject.trim() || !editDraft.chapter.trim()) {
      flash(false, 'Question, subject aur chapter zaroori hain.'); return;
    }
    const neetError = datedNeetPyqError({ ...editDraft, examType: q.examType });
    if (neetError) { flash(false, neetError); return; }
    if (editDraft.options.length < 2 || editDraft.options.some((o) => !o.trim()) ||
      editDraft.correctOptionIndex < 0 || editDraft.correctOptionIndex >= editDraft.options.length) {
      flash(false, 'Options aur correct answer theek se bharein.'); return;
    }
    const res = await updatePlatformQuestion(q.id, editDraft, me);
    if (res.ok) {
      flash(true, 'Update ho gaya.');
      setEditId('');
      load();
    } else flash(false, res.message || 'Update fail hua.');
  };

  const withdraw = async (q: PlatformQuestion) => {
    const res = await withdrawPlatformQuestion(q.id, me);
    if (res.ok) {
      flash(true, `"${q.questionText.slice(0, 40)}…" withdraw ho gaya.`);
      load();
    } else flash(false, res.message || 'Withdraw fail hua.');
  };

  const myQuestions = questions.filter(q => q.authorId === currentUser.id);
  const filteredByMine = showOnlyMine ? myQuestions : questions;

  const visible = filteredByMine.filter((q) => {
    if (!search.trim()) return true;
    const hay = `${q.questionText} ${q.chapter} ${q.topic || ''} ${q.subject} ${q.year || ''} ${q.shiftOrSet || ''}`.toLowerCase();
    return hay.includes(search.trim().toLowerCase());
  });

  return (
    <div className="space-y-4">
      {/* ZERO-FAKE POLICY */}
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 flex gap-2">
        <Info className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
        <div className="text-[11px] text-slate-400 leading-relaxed">
          <b className="text-slate-200">Zero fake data policy:</b> Naye deploy pe bank 0 se start hota hai. Demo seed kabhi Supabase me nahi jata.
          {loading ? <span> Bank load ho raha hai...</span>
            : loadError ? <span className="text-rose-300"> Bank ka count verify nahi hua — read fail hua. Error neeche dekhein.</span>
              : total > 0 ? (
                <>
                  {' '}Is filter mein <b className="text-slate-200">{total}</b> questions hain. Is page par aapke uploads: <b className="text-emerald-300">{myQuestions.length}</b>.
                  {myQuestions.length === 0 && <span className="text-amber-300"> Bank platform-wide hai; doosre admins ya pichhle pages par bhi questions ho sakte hain.</span>}
                </>
              ) : <span className="text-emerald-300"> {filterExam || filterPaper ? 'Is filter mein abhi koi question nahi.' : 'Abhi bank khali hai — sahi hai, koi fake data nahi.'}</span>}
        </div>
      </div>

            {/* Header actions */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="font-bold text-slate-100 text-sm">📚 Question Bank (PYQ + Practice)</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Is filter mein <b className="text-indigo-300">{loading ? '...' : loadError ? 'unknown (read failed)' : total}</b> questions · Is page par aapke uploads: <b className="text-emerald-300">{loadError ? 'unknown' : myQuestions.length}</b> · fresh deploy = 0.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button size="sm" variant="primary" onClick={() => { setShowBulk(true); setParsed(null); }}>
            <FileUp className="w-3.5 h-3.5" /> Bulk Import
          </Button>
          <Button size="sm" onClick={() => setShowAdd(!showAdd)}>
            <Plus className="w-3.5 h-3.5" /> Single Add
          </Button>
          <Button size="sm" onClick={load} aria-label="Refresh question bank">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
          {total > 0 && (
            <button onClick={handlePurgeAll} disabled={purging} className="px-3 py-1.5 rounded-lg bg-red-500/20 border border-red-500/40 text-red-200 text-xs font-bold inline-flex items-center gap-1.5">
              <Trash className="w-3.5 h-3.5" /> {purging ? '...' : 'Purge All'}
            </button>
          )}
        </div>
      </div>

      {msg && (
        <p className={`text-xs rounded-xl px-3 py-2 border inline-flex items-center gap-1.5 ${msg.ok ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30' : 'text-rose-300 bg-rose-500/10 border-rose-500/30'}`}>
          {msg.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />} {msg.text}
        </p>
      )}
      {loadError && !loading && (
        <p role="alert" className="text-xs rounded-xl px-3 py-2 border text-rose-200 bg-rose-500/10 border-rose-500/30">
          Question Bank read failed: {loadError} Actual question count unknown. Refresh karke retry karein;
          zarurat ho to admin session aur database connection check karein.
        </p>
      )}

      <AdminNeetPaperCatalog onSelectPaper={choosePaper} />

      {/* SINGLE ADD */}
      {showAdd && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2.5">
          <textarea value={draft.questionText} onChange={(e) => setDraft((d) => ({ ...d, questionText: e.target.value }))} rows={2} placeholder="Question ka text…" className={inputCls} />
          <div className="grid sm:grid-cols-2 gap-2">
            {draft.options.map((o, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <button
                  onClick={() => setDraft((d) => ({ ...d, correctOptionIndex: i }))}
                  title="Sahi option chuno"
                  className={`w-7 h-7 rounded-full border text-[11px] font-bold flex-shrink-0 ${draft.correctOptionIndex === i ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-slate-800 border-slate-600 text-slate-400'}`}
                >
                  {String.fromCharCode(65 + i)}
                </button>
                <input
                  value={o}
                  onChange={(e) => setDraft((d) => { const options = [...d.options]; options[i] = e.target.value; return { ...d, options }; })}
                  placeholder={`Option ${String.fromCharCode(65 + i)}`}
                  className={inputCls}
                />
              </div>
            ))}
          </div>
          <div className="grid sm:grid-cols-3 gap-2">
            <select value={draft.examType} onChange={(e) => setDraft((d) => ({ ...d, examType: e.target.value }))} className={inputCls}>
              {['JEE Main', 'JEE Advanced', 'NEET UG', 'CBSE Class 12', 'CBSE Class 11', 'CBSE Class 10', 'SSC CGL', 'UPSC CSE'].map((x) => <option key={x}>{x}</option>)}
            </select>
            <input value={draft.subject} onChange={(e) => setDraft((d) => ({ ...d, subject: e.target.value }))} placeholder="Subject" className={inputCls} />
            <input value={draft.chapter} onChange={(e) => setDraft((d) => ({ ...d, chapter: e.target.value }))} placeholder="Chapter *" className={inputCls} />
            <input value={draft.topic} onChange={(e) => setDraft((d) => ({ ...d, topic: e.target.value }))} placeholder="Topic * (NEET PYQ filter ke liye)" className={inputCls} />
            <input value={draft.year ?? ''} onChange={(e) => setDraft((d) => ({ ...d, year: Number(e.target.value.replace(/\D/g, '')) || undefined }))} placeholder="Year (jaise 2023)" inputMode="numeric" className={inputCls} />
            <input value={draft.shiftOrSet || ''} onChange={(e) => setDraft((d) => ({ ...d, shiftOrSet: e.target.value }))} maxLength={120} placeholder="Paper/sitting (catalog ka shiftOrSet)" className={inputCls} />
            <select value={draft.difficulty} onChange={(e) => setDraft((d) => ({ ...d, difficulty: e.target.value }))} className={inputCls}>
              {['Easy', 'Medium', 'Hard'].map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
          <div className="text-xs text-slate-400">
            Sahi answer: {draft.correctOptionIndex < 0 ? <span className="text-amber-300">A/B/C/D mein se ek option select karein</span> : <span className="text-emerald-300">{String.fromCharCode(65 + draft.correctOptionIndex)} — {draft.options[draft.correctOptionIndex]}</span>}
          </div>
          <label className="block text-xs text-slate-300 space-y-1">
            <span>Detailed explanation * (NEET paper ke liye zaroori): concept, step-by-step reasoning, aur zarurat ho to dusre options kyun galat hain. Markdown/maths likh sakte hain.</span>
            <textarea value={draft.explanation} onChange={(e) => setDraft((d) => ({ ...d, explanation: e.target.value }))} rows={8} maxLength={10000} placeholder="Concept: …\nStep 1: …\nStep 2: …\nCorrect option kyun? …" className={inputCls} />
          </label>
          <button onClick={submitSingle} disabled={uploading} className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold">
            {uploading ? 'Save ho raha…' : 'Bank me add karein'}
          </button>
        </div>
      )}

      {/* BULK IMPORT */}
      {showBulk && (
        <div className="rounded-2xl bg-slate-900 border border-indigo-500/40 p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h4 className="font-bold text-slate-100 text-sm inline-flex items-center gap-1.5">
              <Upload className="w-4 h-4 text-indigo-400" /> Bulk Import — CSV ya JSON paste karein
            </h4>
            <button onClick={() => { setRawPaste(NEET_QUESTION_CSV_HEADER); setParsed(null); }} className="text-[11px] text-indigo-300 hover:text-indigo-200 underline">
              Blank NEET CSV header dikhein
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            Excel me banao → rows copy → yahan paste → Parse. Header row zaroori:
            <code className="ml-1 text-[10px] text-slate-300">questionText, optionA..D, correctOption(A-D), examType, subject, chapter, topic, year, shiftOrSet, difficulty, explanation</code>
          </p>
          <textarea value={rawPaste} onChange={(e) => { setRawPaste(e.target.value); setParsed(null); }} rows={6} placeholder="Ya JSON array paste karein: [{ questionText, options:[…], correctOptionIndex, examType, subject, chapter, year, shiftOrSet, … }]" className={`${inputCls} font-mono text-xs`} />
          <div className="flex gap-2">
            <button onClick={runParse} className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold">Parse karein</button>
            {parsed && (
              <button onClick={submitBulk} disabled={uploading || !parsed.items.length || parsed.errors.length > 0} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold">
                {uploading ? 'Import ho raha…' : `${parsed.items.length} questions import karein`}
              </button>
            )}
          </div>
          {parsed && (
            <div className="text-xs space-y-1">
              <p className={parsed.items.length ? 'text-emerald-300' : 'text-rose-300'}>
                {parsed.items.length} valid question{parsed.items.length !== 1 ? 's' : ''} mile
              </p>
              {parsed.errors.length > 0 && <p className="text-amber-300">Sabhi errors theek karein; tabhi import hoga. Galat answer ko A maan kar save nahi karenge.</p>}
              {parsed.errors.slice(0, 5).map((e, i) => <p key={i} className="text-amber-300">⚠ {e}</p>)}
              {parsed.items.slice(0, 3).map((q, i) => (
                <div key={i} className="text-slate-400 border-t border-slate-800 pt-1.5 space-y-0.5">
                  <p>• {q.questionText.slice(0, 120)} [{q.examType} · {q.subject} · {q.chapter} · {q.topic || 'topic missing'} · {q.year || 'year missing'}]</p>
                  <p>Paper: {q.shiftOrSet || 'unspecified'} · Answer: {String.fromCharCode(65 + q.correctOptionIndex)} ({q.options[q.correctOptionIndex]})</p>
                  <p>Solution: {q.explanation?.trim().slice(0, 140) || '⚠ Not provided'}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-2 flex-wrap items-center">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search this bank page" placeholder="Is page me search…" className={`${inputCls} pl-8 text-xs`} />
        </div>
        <select value={filterExam} aria-label="Filter bank by exam" onChange={(e) => { setFilterExam(e.target.value); setFilterPaper(''); setPageOffset(0); }} className={`${inputCls} w-auto text-xs`}>
          <option value="">Sab exams</option>
          {['JEE Main', 'JEE Advanced', 'NEET UG', 'CBSE Class 12', 'CBSE Class 11', 'CBSE Class 10', 'SSC CGL', 'UPSC CSE'].map((x) => <option key={x}>{x}</option>)}
        </select>
        {filterExam === 'NEET UG' && (
          <select value={filterPaper} aria-label="Filter bank by NEET paper" onChange={(e) => { setFilterPaper(e.target.value); setPageOffset(0); }} className={`${inputCls} w-auto max-w-[260px] text-xs`}>
            <option value="">Sab NEET papers & practice</option>
            {neetPaperReferences.map((paper) => <option key={paper.shiftOrSet} value={paper.shiftOrSet}>{paper.shiftOrSet}</option>)}
          </select>
        )}
        <button
          onClick={() => setShowOnlyMine(!showOnlyMine)}
          className={`px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border transition ${
            showOnlyMine ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <User className="w-3.5 h-3.5" /> {showOnlyMine ? `My Uploads (this page: ${loadError ? '?' : myQuestions.length})` : `All (${loadError ? '?' : total})`}
        </button>
      </div>

      {/* My uploads zero but total >0 banner */}
      {myQuestions.length === 0 && total > 0 && !showOnlyMine && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex gap-2">
          <Info className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-amber-200">
            Is page par aapke uploads nahi dikh rahe. Is filter mein <b>{total} questions</b> hain; apne purane uploads dekhne ke liye page badlein ya paper select karein. "My Uploads" button sirf current page par filter lagata hai.
          </p>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 rounded-xl bg-slate-900 border border-slate-800 animate-pulse" />)}</div>
      ) : loadError ? null : questions.length === 0 && total === 0 ? (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-8 text-center">
          <p className="text-slate-200 font-semibold text-sm">Is filter mein abhi questions nahi hain.</p>
          <p className="text-xs text-slate-500 mt-1">Bulk Import se shuruaat karein — ek baar me 50-100 questions aa sakte hain.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {total > 100 && (
            <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-slate-400">
              <span>Bank rows {pageOffset + 1}–{Math.min(pageOffset + questions.length, total)} of {total}{search && ' · search sirf is page mein'}</span>
              <div className="flex gap-2">
                <button disabled={pageOffset === 0} onClick={() => setPageOffset((n) => Math.max(0, n - 100))} className="px-2.5 py-1.5 rounded-lg bg-slate-800 disabled:opacity-40">Previous 100</button>
                <button disabled={pageOffset + 100 >= total} onClick={() => setPageOffset((n) => n + 100)} className="px-2.5 py-1.5 rounded-lg bg-slate-800 disabled:opacity-40">Next 100</button>
              </div>
            </div>
          )}
          {visible.length === 0 && (
            <p className="rounded-xl bg-slate-900 border border-slate-800 p-4 text-xs text-slate-400">
              Is page par {showOnlyMine ? 'aapke uploads' : 'search results'} nahi mile. Doosra page ya filter dekhein.
            </p>
          )}
          {visible.map((q) => (
            <div key={q.id} className="rounded-xl bg-slate-900 border border-slate-800 p-3.5">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="flex-1 min-w-[220px]">
                  <p className="text-sm text-slate-100">{q.questionText.slice(0, 140)}{q.questionText.length > 140 ? '…' : ''}</p>
                  <p className="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-x-2">
                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">{q.examType}</span>
                    <span>{q.subject}</span><span>· {q.chapter}</span>
                    {q.topic ? <span>· {q.topic}</span> : null}
                    {q.year ? <span>· {q.year}</span> : null}
                    {q.shiftOrSet ? <span>· {q.shiftOrSet}</span> : null}
                    {q.difficulty ? <span>· {q.difficulty}</span> : null}
                    {q.correctOptionIndex >= 0 && q.correctOptionIndex < q.options.length
                      ? <span className="text-emerald-300">✓ {String.fromCharCode(65 + q.correctOptionIndex)}: {q.options[q.correctOptionIndex]}</span>
                      : <span className="text-amber-300">⚠ Answer key missing/invalid</span>}
                    <span>{q.explanation?.trim() ? 'Detailed solution added' : '⚠ Solution missing'}</span>
                    {q.authorId === currentUser.id && <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px]">MY UPLOAD</span>}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {editId === q.id ? (
                    <>
                      <button onClick={() => saveEdit(q)} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">Save</button>
                      <button onClick={() => setEditId('')} className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-[11px]">Cancel</button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => { setEditId(q.id); setEditDraft({
                        questionText: q.questionText, options: [...q.options], correctOptionIndex: q.correctOptionIndex,
                        subject: q.subject, chapter: q.chapter, topic: q.topic || '', year: q.year,
                        explanation: q.explanation || '', shiftOrSet: q.shiftOrSet || '',
                        difficulty: q.difficulty === 'Tough' ? 'Hard' : q.difficulty === 'Moderate' ? 'Medium' : (q.difficulty || 'Medium'),
                      }); }} title="Edit" className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-white">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => withdraw(q)} title="Withdraw" className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-rose-300 hover:bg-rose-500/10">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              {editId === q.id && (
                <div className="mt-2.5 space-y-2">
                  <textarea value={editDraft.questionText} onChange={(e) => setEditDraft((d) => ({ ...d, questionText: e.target.value }))} rows={2} aria-label="Edit question text" className={inputCls} />
                  <div className="grid sm:grid-cols-2 gap-2">
                    {editDraft.options.map((o, i) => (
                      <div key={i} className="flex items-center gap-1.5">
                        <button onClick={() => setEditDraft((d) => ({ ...d, correctOptionIndex: i }))}
                          aria-label={`Set correct answer ${String.fromCharCode(65 + i)}`}
                          className={`w-7 h-7 rounded-full border text-[11px] font-bold flex-shrink-0 ${editDraft.correctOptionIndex === i ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-slate-800 border-slate-600 text-slate-400'}`}>
                          {String.fromCharCode(65 + i)}
                        </button>
                        <input aria-label={`Edit option ${String.fromCharCode(65 + i)}`} value={o}
                          onChange={(e) => setEditDraft((d) => { const options = [...d.options]; options[i] = e.target.value; return { ...d, options }; })}
                          className={inputCls} />
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-emerald-300">Correct answer: {editDraft.correctOptionIndex < 0 ? 'Choose A–D' : `${String.fromCharCode(65 + editDraft.correctOptionIndex)} — ${editDraft.options[editDraft.correctOptionIndex]}`}</p>
                  <div className="grid sm:grid-cols-3 gap-2">
                    <input value={editDraft.subject} onChange={(e) => setEditDraft((d) => ({ ...d, subject: e.target.value }))} maxLength={60} aria-label="Edit subject" placeholder="Subject" className={inputCls} />
                    <input value={editDraft.chapter} onChange={(e) => setEditDraft((d) => ({ ...d, chapter: e.target.value }))} maxLength={120} aria-label="Edit chapter" placeholder="Chapter" className={inputCls} />
                    <input value={editDraft.topic} onChange={(e) => setEditDraft((d) => ({ ...d, topic: e.target.value }))} maxLength={120} aria-label="Edit topic" placeholder="Topic" className={inputCls} />
                    <input value={editDraft.year ?? ''} onChange={(e) => setEditDraft((d) => ({ ...d, year: Number(e.target.value.replace(/\D/g, '')) || undefined }))} aria-label="Edit year" placeholder="Year" inputMode="numeric" className={inputCls} />
                    <input value={editDraft.shiftOrSet} onChange={(e) => setEditDraft((d) => ({ ...d, shiftOrSet: e.target.value }))} maxLength={120} aria-label="Edit paper or sitting" placeholder="Paper/sitting" className={inputCls} />
                    <select value={editDraft.difficulty} onChange={(e) => setEditDraft((d) => ({ ...d, difficulty: e.target.value }))} aria-label="Edit difficulty" className={inputCls}>
                      {['Easy', 'Medium', 'Hard'].map((x) => <option key={x}>{x}</option>)}
                    </select>
                  </div>
                  <textarea value={editDraft.explanation} onChange={(e) => setEditDraft((d) => ({ ...d, explanation: e.target.value }))} rows={8} maxLength={10000} aria-label="Edit detailed explanation" placeholder="Detailed step-by-step solution" className={inputCls} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
