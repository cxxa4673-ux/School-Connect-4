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
import { Button } from '../ui/Button';
import { useApp } from '../../context/AppContext';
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

const EXAM_OPTIONS = [
  'JEE Main',
  'JEE Advanced',
  'NEET UG',
  'CBSE Class 12',
  'CBSE Class 11',
  'CBSE Class 10',
  'SSC CGL',
  'UPSC CSE',
];

const DIFFICULTY_OPTIONS = ['Easy', 'Moderate', 'Medium', 'Tough', 'Hard'];

const SAMPLE_CSV = `questionText,optionA,optionB,optionC,optionD,correctOption,examType,subject,chapter,topic,year,difficulty,explanation
"A body is projected with speed u at angle 45°. Max height?","u²/2g","u²/4g","u²/8g","u²/g",B,JEE Main,Physics,Kinematics,Projectile Motion,2023,Moderate,"H = u²sin²θ/2g = u²/4g at 45°"`;

export const AdminQuestionBankPanel: React.FC = () => {
  const { currentUser } = useApp();
  const me = React.useMemo(() => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }), [currentUser.id, currentUser.email, currentUser.role]);

  const [questions, setQuestions] = React.useState<PlatformQuestion[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [filterExam, setFilterExam] = React.useState('');
  const [filterSubject, setFilterSubject] = React.useState('');
  const [filterChapter, setFilterChapter] = React.useState('');
  const [filterTopic, setFilterTopic] = React.useState('');
  const [filterYear, setFilterYear] = React.useState('');
  const [filterDifficulty, setFilterDifficulty] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [showOnlyMine, setShowOnlyMine] = React.useState(false);
  const [page, setPage] = React.useState(0);
  const pageSize = 25;
  const [myTotal, setMyTotal] = React.useState(0);
  const loadRequestRef = React.useRef(0);

  // Single-add form
  const [showAdd, setShowAdd] = React.useState(false);
  const [draft, setDraft] = React.useState<QuestionDraft>({
    questionText: '', options: ['', '', '', ''], correctOptionIndex: 0,
    examType: 'JEE Main', subject: 'Physics', chapter: '', topic: '', difficulty: 'Moderate', explanation: '',
  });

  // Bulk import
  const [showBulk, setShowBulk] = React.useState(false);
  const [rawPaste, setRawPaste] = React.useState('');
  const [parsed, setParsed] = React.useState<ReturnType<typeof parseBulkImport> | null>(null);
  const [uploading, setUploading] = React.useState(false);

  // Edit
  const [editId, setEditId] = React.useState('');
  const [editDraft, setEditDraft] = React.useState<QuestionDraft>({
    questionText: '',
    options: ['', '', '', ''],
    correctOptionIndex: 0,
    examType: 'JEE Main',
    subject: 'Physics',
    chapter: '',
    topic: '',
    difficulty: 'Moderate',
    explanation: '',
  });
  const [purging, setPurging] = React.useState(false);

  const flash = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    setTimeout(() => setMsg(null), 6000);
  };

  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = React.useCallback(async () => {
    const requestId = ++loadRequestRef.current;
    setLoading(true);
    const commonFilters = {
      exam: filterExam || undefined,
      subject: filterSubject || undefined,
      chapter: filterChapter || undefined,
      topic: filterTopic || undefined,
      year: filterYear ? Number(filterYear) : undefined,
      difficulty: filterDifficulty || undefined,
      search: debouncedSearch.trim() || undefined,
      limit: pageSize,
      offset: page * pageSize,
    };
    const res = await listPlatformQuestions(
      { ...commonFilters, authorId: showOnlyMine ? currentUser.id : undefined },
      me,
    );
    // Keep the small badge accurate even while browsing All (the visible page
    // is intentionally only 25 rows, so counting the page would be wrong).
    const mineRes = showOnlyMine
      ? res
      : await listPlatformQuestions({ ...commonFilters, authorId: currentUser.id, limit: 1, offset: 0 }, me);
    if (requestId !== loadRequestRef.current) return;
    if (res.ok && res.data) {
      // A delete/withdraw can make the current page disappear. Move back to
      // the last valid page instead of leaving an apparently broken empty list.
      const lastPage = Math.max(0, Math.ceil(res.data.total / pageSize) - 1);
      if (page > lastPage) {
        setPage(lastPage);
        setLoading(false);
        return;
      }
      setQuestions(res.data.questions);
      setTotal(res.data.total);
      setMyTotal(mineRes.ok && mineRes.data ? mineRes.data.total : 0);
    } else {
      const isEmptyError = (res.message || '').toLowerCase().includes('bank load');
      if (!isEmptyError) flash(false, res.message || 'Bank load nahi hua.');
      setQuestions([]);
      setTotal(0);
      setMyTotal(0);
    }
    setLoading(false);
  }, [filterExam, filterSubject, filterChapter, filterTopic, filterYear, filterDifficulty, debouncedSearch, page, showOnlyMine, currentUser.id, me]);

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
  }, [load]);

  const submitSingle = async () => {
    if (!draft.questionText.trim() || draft.options.filter((o) => o.trim()).length < 2 || !draft.chapter.trim()) {
      flash(false, 'Question, kam se kam 2 options aur chapter zaroori hain.');
      return;
    }
    setUploading(true);
    const res = await uploadPlatformQuestions(
      { ...draft, options: draft.options.filter((o) => o.trim()) },
      me
    );
    setUploading(false);
    if (res.ok) {
      flash(true, res.message || 'Question add ho gaya.');
      setShowAdd(false);
      setDraft({ ...draft, questionText: '', chapter: '', topic: '', explanation: '' });
      load();
    } else flash(false, res.message || 'Add fail hua.');
  };

  const runParse = () => setParsed(parseBulkImport(rawPaste));

  const submitBulk = async () => {
    if (!parsed?.items.length) return;
    setUploading(true);
    const res = await uploadPlatformQuestions(parsed.items, me);
    setUploading(false);
    if (res.ok) {
      flash(true, `${res.data?.inserted ?? parsed.items.length} questions import ho gaye!${parsed.errors.length ? ` (${parsed.errors.length} parse warnings)` : ''}`);
      setShowBulk(false);
      setRawPaste('');
      setParsed(null);
      load();
    } else flash(false, res.message || 'Import fail hua.');
  };

  const startEdit = (q: PlatformQuestion) => {
    setEditId(q.id);
    const opts = Array.isArray(q.options) && q.options.length > 0 ? [...q.options] : ['', '', '', ''];
    while (opts.length < 4) {
      opts.push('');
    }
    setEditDraft({
      questionText: q.questionText || '',
      options: opts,
      correctOptionIndex: typeof q.correctOptionIndex === 'number' ? q.correctOptionIndex : 0,
      examType: q.examType || 'JEE Main',
      subject: q.subject || '',
      chapter: q.chapter || '',
      topic: q.topic || '',
      year: q.year || undefined,
      difficulty: q.difficulty || 'Moderate',
      explanation: q.explanation || '',
    });
  };

  const saveEdit = async (q: PlatformQuestion) => {
    const trimmedText = editDraft.questionText.trim();
    if (!trimmedText) {
      flash(false, 'Question ka text zaroori hai.');
      return;
    }
    const filteredOptions = editDraft.options.map((o) => o.trim()).filter(Boolean);
    if (filteredOptions.length < 2) {
      flash(false, 'Kam se kam 2 options zaroori hain.');
      return;
    }
    if (!editDraft.chapter.trim()) {
      flash(false, 'Chapter zaroori hai.');
      return;
    }
    if (!editDraft.subject.trim()) {
      flash(false, 'Subject zaroori hai.');
      return;
    }

    const chosenOptionText = editDraft.options[editDraft.correctOptionIndex]?.trim();
    let finalCorrectIndex = filteredOptions.indexOf(chosenOptionText);
    if (finalCorrectIndex === -1) {
      finalCorrectIndex = Math.min(Math.max(0, editDraft.correctOptionIndex), filteredOptions.length - 1);
    }

    setUploading(true);
    const res = await updatePlatformQuestion(
      q.id,
      {
        questionText: trimmedText,
        options: filteredOptions,
        correctOptionIndex: finalCorrectIndex,
        examType: editDraft.examType.trim() || 'JEE Main',
        subject: editDraft.subject.trim(),
        chapter: editDraft.chapter.trim(),
        topic: editDraft.topic?.trim() || '',
        year: editDraft.year || undefined,
        difficulty: editDraft.difficulty?.trim() || 'Moderate',
        explanation: editDraft.explanation?.trim() || '',
      },
      me
    );
    setUploading(false);
    if (res.ok) {
      flash(true, 'Question update ho gaya.');
      setEditId('');
      load();
    } else {
      flash(false, res.message || 'Update fail hua.');
    }
  };

  const withdraw = async (q: PlatformQuestion) => {
    const res = await withdrawPlatformQuestion(q.id, me);
    if (res.ok) {
      flash(true, `"${q.questionText.slice(0, 40)}…" withdraw ho gaya.`);
      load();
    } else flash(false, res.message || 'Withdraw fail hua.');
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const visible = questions;

  return (
    <div className="space-y-4">
      {/* ZERO-FAKE POLICY */}
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 flex gap-2">
        <Info className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
        <div className="text-[11px] text-slate-400 leading-relaxed">
          <b className="text-slate-200">Zero fake data policy:</b> Naye deploy pe bank 0 se start hota hai. Demo seed kabhi Supabase me nahi jata.
          {total > 0 ? (
            <>
              {' '}Abhi bank me <b className="text-slate-200">{total}</b> questions hain — ye purane test rows hain. Aapke uploads: <b className="text-emerald-300">{myTotal}</b>.
              {myTotal === 0 && total > 0 && <span className="text-amber-300"> Isliye bina upload ke data dikh raha hai — Purge se zero kar sakte ho.</span>}
            </>
          ) : (
            <span className="text-emerald-300"> Abhi bank khali hai — sahi hai, koi fake data nahi.</span>
          )}
        </div>
      </div>

            {/* Header actions */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="font-bold text-slate-100 text-sm">📚 Question Bank (PYQ + Practice)</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Bank me <b className="text-indigo-300">{total}</b> questions hain · Aapke uploads: <b className="text-emerald-300">{myTotal}</b> · fresh deploy = 0.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => { setShowBulk(true); setParsed(null); }} className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 text-white text-xs font-bold inline-flex items-center gap-1.5">
            <FileUp className="w-3.5 h-3.5" /> Bulk Import
          </button>
          <button onClick={() => setShowAdd(!showAdd)} className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Single Add
          </button>
          <button onClick={load} className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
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

      {/* SINGLE ADD */}
      {showAdd && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2.5">
          <textarea value={draft.questionText} onChange={(e) => setDraft((d) => ({ ...d, questionText: e.target.value }))} rows={2} placeholder="Question ka text…" className={inputCls} />
          <div className="grid sm:grid-cols-2 gap-2">
            {draft.options.map((o, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, correctOptionIndex: i }))}
                  title="Sahi option chuno"
                  className={`w-7 h-7 rounded-full border text-[11px] font-bold flex-shrink-0 transition ${draft.correctOptionIndex === i ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-slate-800 border-slate-600 text-slate-400 hover:border-slate-500'}`}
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
              {EXAM_OPTIONS.map((x) => <option key={x}>{x}</option>)}
            </select>
            <input value={draft.subject} onChange={(e) => setDraft((d) => ({ ...d, subject: e.target.value }))} placeholder="Subject" className={inputCls} />
            <input value={draft.chapter} onChange={(e) => setDraft((d) => ({ ...d, chapter: e.target.value }))} placeholder="Chapter *" className={inputCls} />
            <input value={draft.topic} onChange={(e) => setDraft((d) => ({ ...d, topic: e.target.value }))} placeholder="Topic" className={inputCls} />
            <input value={draft.year ?? ''} onChange={(e) => setDraft((d) => ({ ...d, year: Number(e.target.value.replace(/\D/g, '')) || undefined }))} placeholder="Year (jaise 2023)" inputMode="numeric" className={inputCls} />
            <select value={draft.difficulty} onChange={(e) => setDraft((d) => ({ ...d, difficulty: e.target.value }))} className={inputCls}>
              {DIFFICULTY_OPTIONS.map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
          <textarea value={draft.explanation} onChange={(e) => setDraft((d) => ({ ...d, explanation: e.target.value }))} rows={2} placeholder="Solution / explanation (students ko yahi dikhega)" className={inputCls} />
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
            <button onClick={() => setRawPaste(SAMPLE_CSV)} className="text-[11px] text-indigo-300 hover:text-indigo-200 underline">
              Sample CSV format dikhein
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            Excel me banao → rows copy → yahan paste → Parse. Header row zaroori:
            <code className="ml-1 text-[10px] text-slate-300">questionText, optionA..E, correctOption(A-D), examType, subject, chapter, topic, year, difficulty, explanation</code>
          </p>
          <textarea value={rawPaste} onChange={(e) => setRawPaste(e.target.value)} rows={6} placeholder="Ya JSON array paste karein: [{ questionText, options:[…], correctOptionIndex, examType, subject, chapter, … }]" className={`${inputCls} font-mono text-xs`} />
          <div className="flex gap-2">
            <button onClick={runParse} className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold">Parse karein</button>
            {parsed && (
              <button onClick={submitBulk} disabled={uploading || !parsed.items.length} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold">
                {uploading ? 'Import ho raha…' : `${parsed.items.length} questions import karein`}
              </button>
            )}
          </div>
          {parsed && (
            <div className="text-xs space-y-1">
              <p className={parsed.items.length ? 'text-emerald-300' : 'text-rose-300'}>
                {parsed.items.length} valid question{parsed.items.length !== 1 ? 's' : ''} mile
              </p>
              {parsed.errors.slice(0, 5).map((e, i) => <p key={i} className="text-amber-300">⚠ {e}</p>)}
              {parsed.items.slice(0, 3).map((q, i) => (
                <p key={i} className="text-slate-400 truncate">• {q.questionText.slice(0, 80)}… [{q.examType} · {q.subject} · {q.chapter}]</p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Filters: every field is sent to the server, so search and filters cover the full bank. */}
      <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3 space-y-2">
        <div className="flex gap-2 flex-wrap items-center">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="Question, subject, chapter ya topic search…" className={`${inputCls} pl-8 text-xs`} />
          </div>
          <select value={filterExam} onChange={(e) => { setFilterExam(e.target.value); setPage(0); }} className={`${inputCls} w-auto text-xs`}>
            <option value="">Sab exams</option>
            {EXAM_OPTIONS.map((x) => <option key={x}>{x}</option>)}
          </select>
          <select value={filterDifficulty} onChange={(e) => { setFilterDifficulty(e.target.value); setPage(0); }} className={`${inputCls} w-auto text-xs`}>
            <option value="">All difficulty</option>
            {DIFFICULTY_OPTIONS.map((x) => <option key={x}>{x}</option>)}
          </select>
          <button onClick={() => { setShowOnlyMine(!showOnlyMine); setPage(0); }} className={`px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border transition ${showOnlyMine ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'}`}>
            <User className="w-3.5 h-3.5" /> {showOnlyMine ? `My Uploads (${myTotal})` : `All (${total})`}
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          <input value={filterSubject} onChange={(e) => { setFilterSubject(e.target.value); setPage(0); }} placeholder="Subject" className={`${inputCls} text-xs`} />
          <input value={filterChapter} onChange={(e) => { setFilterChapter(e.target.value); setPage(0); }} placeholder="Chapter" className={`${inputCls} text-xs`} />
          <input value={filterTopic} onChange={(e) => { setFilterTopic(e.target.value); setPage(0); }} placeholder="Topic" className={`${inputCls} text-xs`} />
          <input value={filterYear} onChange={(e) => { setFilterYear(e.target.value.replace(/\D/g, '').slice(0, 4)); setPage(0); }} placeholder="Year" inputMode="numeric" className={`${inputCls} text-xs`} />
          <Button size="sm" variant="secondary" onClick={() => { setFilterExam(''); setFilterSubject(''); setFilterChapter(''); setFilterTopic(''); setFilterYear(''); setFilterDifficulty(''); setSearch(''); setShowOnlyMine(false); setPage(0); }}>Clear filters</Button>
        </div>
      </div>

      {/* My uploads zero but total >0 banner */}
      {myTotal === 0 && total > 0 && !showOnlyMine && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex gap-2">
          <Info className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-amber-200">
            Aapne abhi <b>0 questions</b> upload kiye hain, lekin bank me <b>{total} questions</b> pehle se hain (dusre admins ya seed data). Apne uploads dekhne ke liye "My Uploads" filter dabayein — wahan 0 dikhega, jo sahi hai kyunki aapne abhi upload nahi kiya.
          </p>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 rounded-xl bg-slate-900 border border-slate-800 animate-pulse" />)}</div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-8 text-center">
          <p className="text-slate-200 font-semibold text-sm">
            {showOnlyMine ? 'Aapne abhi koi question upload nahi kiya' : 'Bank me abhi questions nahi hain'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {showOnlyMine 
              ? 'Ye normal hai — aap naye admin hain. "All" filter pe jayein to platform ka total data dikhega, ya Bulk Import se shuruaat karein.'
              : 'Bulk Import se shuruaat karein — ek baar me 50-100 questions aa sakte hain.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map((q) => (
            <div key={q.id} className="rounded-xl bg-slate-900 border border-slate-800 p-3.5">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="flex-1 min-w-[220px]">
                  <p className="text-sm text-slate-100">{q.questionText.slice(0, 140)}{q.questionText.length > 140 ? '…' : ''}</p>
                  <p className="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-x-2">
                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">{q.examType}</span>
                    <span>{q.subject}</span><span>· {q.chapter}</span>
                    {q.year ? <span>· {q.year}</span> : null}
                    {q.difficulty ? <span>· {q.difficulty}</span> : null}
                    <span className="text-emerald-500/70">✓ {String.fromCharCode(65 + q.correctOptionIndex)}</span>
                    {q.authorId === currentUser.id && <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px]">MY UPLOAD</span>}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {editId === q.id ? (
                    <>
                      <button onClick={() => saveEdit(q)} disabled={uploading} className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-bold">
                        {uploading ? 'Saving…' : 'Save'}
                      </button>
                      <button onClick={() => setEditId('')} className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-300 text-[11px]">
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => startEdit(q)} title="Edit" className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-white">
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
                <div className="mt-3 pt-3 border-t border-slate-800 space-y-2.5">
                  <textarea
                    value={editDraft.questionText}
                    onChange={(e) => setEditDraft((d) => ({ ...d, questionText: e.target.value }))}
                    rows={2}
                    placeholder="Question ka text…"
                    className={inputCls}
                  />
                  <div className="grid sm:grid-cols-2 gap-2">
                    {editDraft.options.map((o, i) => (
                      <div key={i} className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditDraft((d) => ({ ...d, correctOptionIndex: i }))}
                          title="Sahi option chuno"
                          className={`w-7 h-7 rounded-full border text-[11px] font-bold flex-shrink-0 transition ${
                            editDraft.correctOptionIndex === i
                              ? 'bg-emerald-600 border-emerald-500 text-white'
                              : 'bg-slate-800 border-slate-600 text-slate-400 hover:border-slate-500'
                          }`}
                        >
                          {String.fromCharCode(65 + i)}
                        </button>
                        <input
                          value={o}
                          onChange={(e) =>
                            setEditDraft((d) => {
                              const options = [...d.options];
                              options[i] = e.target.value;
                              return { ...d, options };
                            })
                          }
                          placeholder={`Option ${String.fromCharCode(65 + i)}`}
                          className={inputCls}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="grid sm:grid-cols-3 gap-2">
                    <select
                      value={editDraft.examType}
                      onChange={(e) => setEditDraft((d) => ({ ...d, examType: e.target.value }))}
                      className={inputCls}
                    >
                      {EXAM_OPTIONS.includes(editDraft.examType) ? null : (
                        <option value={editDraft.examType}>{editDraft.examType}</option>
                      )}
                      {EXAM_OPTIONS.map((x) => (
                        <option key={x} value={x}>
                          {x}
                        </option>
                      ))}
                    </select>
                    <input
                      value={editDraft.subject}
                      onChange={(e) => setEditDraft((d) => ({ ...d, subject: e.target.value }))}
                      placeholder="Subject"
                      className={inputCls}
                    />
                    <input
                      value={editDraft.chapter}
                      onChange={(e) => setEditDraft((d) => ({ ...d, chapter: e.target.value }))}
                      placeholder="Chapter *"
                      className={inputCls}
                    />
                    <input
                      value={editDraft.topic}
                      onChange={(e) => setEditDraft((d) => ({ ...d, topic: e.target.value }))}
                      placeholder="Topic"
                      className={inputCls}
                    />
                    <input
                      value={editDraft.year ?? ''}
                      onChange={(e) =>
                        setEditDraft((d) => ({
                          ...d,
                          year: Number(e.target.value.replace(/\D/g, '')) || undefined,
                        }))
                      }
                      placeholder="Year (jaise 2023)"
                      inputMode="numeric"
                      className={inputCls}
                    />
                    <select
                      value={editDraft.difficulty}
                      onChange={(e) => setEditDraft((d) => ({ ...d, difficulty: e.target.value }))}
                      className={inputCls}
                    >
                      {DIFFICULTY_OPTIONS.includes(editDraft.difficulty || '') ? null : (
                        <option value={editDraft.difficulty}>{editDraft.difficulty}</option>
                      )}
                      {DIFFICULTY_OPTIONS.map((x) => (
                        <option key={x} value={x}>
                          {x}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    value={editDraft.explanation}
                    onChange={(e) => setEditDraft((d) => ({ ...d, explanation: e.target.value }))}
                    rows={2}
                    placeholder="Solution / explanation (students ko yahi dikhega)"
                    className={inputCls}
                  />
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => saveEdit(q)}
                      disabled={uploading}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
                    >
                      {uploading ? 'Save ho raha…' : 'Save changes'}
                    </button>
                    <button
                      onClick={() => setEditId('')}
                      className="px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {total > 0 && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-900 border border-slate-800 px-3 py-2">
          <p className="text-[11px] text-slate-400">
            {page * pageSize + 1}–{Math.min((page + 1) * pageSize, total)} of {total} questions
          </p>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>Previous</Button>
            <span className="text-xs text-slate-400">Page {page + 1} / {totalPages}</span>
            <Button size="sm" variant="secondary" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
};
