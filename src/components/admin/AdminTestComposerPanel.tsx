/**
 * ADMIN CONSOLE → 🧪 Test Composer.
 *
 * Bank se questions chuno → meta bharo → publish. Test sab students ke
 * Test Series me "School-Connect Official" author ke saath dikhta hai —
 * independent candidates isko FREE practice ki tarah use karte hain. Pricing
 * jaan-boojh kar yahan se door hai: koi tier nahi, koi paywall nahi.
 *
 * Clarification for empty-upload case:
 * - Bank me questions platform-wide hain, isliye yahan bhi dikhenge bina upload ke
 * - Agar aapne 0 questions upload kiye hain to bank me jo hai wo dusre admins ka hai
 */
import React from 'react';
import { Play, RefreshCw, CheckCircle2, AlertCircle, Search, Info, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  listPlatformQuestions,
  publishPlatformTest,
  type PlatformQuestion,
} from '../../services/platformContentService';

const inputCls =
  'w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-indigo-500';

export const AdminTestComposerPanel: React.FC = () => {
  const { currentUser } = useApp();
  const me = React.useMemo(() => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }), [currentUser.id, currentUser.email, currentUser.role]);

  const [bank, setBank] = React.useState<PlatformQuestion[]>([]);
  const [total, setTotal] = React.useState(0);
  const [myTotal, setMyTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [qSearch, setQSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [qExam, setQExam] = React.useState('');
  const [qSubject, setQSubject] = React.useState('');
  const [qChapter, setQChapter] = React.useState('');
  const [qTopic, setQTopic] = React.useState('');
  const [qYear, setQYear] = React.useState('');
  const [qDifficulty, setQDifficulty] = React.useState('');
  const [showOnlyMine, setShowOnlyMine] = React.useState(false);
  const [page, setPage] = React.useState(0);
  const pageSize = 25;
  const loadRequestRef = React.useRef(0);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [publishing, setPublishing] = React.useState(false);

  const [title, setTitle] = React.useState('');
  const [exam, setExam] = React.useState('JEE Main');
  const [testType, setTestType] = React.useState('Full Mock');
  const [subject, setSubject] = React.useState('All');
  const [duration, setDuration] = React.useState('180');
  const [difficulty, setDifficulty] = React.useState('Moderate');

  const flash = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    setTimeout(() => setMsg(null), 6000);
  };

  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(qSearch), 300);
    return () => window.clearTimeout(timer);
  }, [qSearch]);

  const load = React.useCallback(async () => {
    const requestId = ++loadRequestRef.current;
    setLoading(true);
    const filters = {
      exam: qExam || undefined,
      subject: qSubject || undefined,
      chapter: qChapter || undefined,
      topic: qTopic || undefined,
      year: qYear ? Number(qYear) : undefined,
      difficulty: qDifficulty || undefined,
      search: debouncedSearch.trim() || undefined,
      authorId: showOnlyMine ? currentUser.id : undefined,
      limit: pageSize,
      offset: page * pageSize,
    };
    const res = await listPlatformQuestions(filters, me);
    const mineRes = showOnlyMine ? res : await listPlatformQuestions({ ...filters, authorId: currentUser.id, limit: 1, offset: 0 }, me);
    if (requestId !== loadRequestRef.current) return;
    if (res.ok && res.data) {
      const lastPage = Math.max(0, Math.ceil(res.data.total / pageSize) - 1);
      if (page > lastPage) {
        setPage(lastPage);
        setLoading(false);
        return;
      }
      setBank(res.data.questions);
      setTotal(res.data.total);
      setMyTotal(mineRes.ok && mineRes.data ? mineRes.data.total : 0);
    } else {
      const errorText = (res.message || '').toLowerCase();
      if (!errorText.includes('bank load') && !errorText.includes('load nahi')) flash(false, res.message || 'Bank load nahi hua.');
      setBank([]);
      setTotal(0);
      setMyTotal(0);
    }
    setLoading(false);
  }, [qExam, qSubject, qChapter, qTopic, qYear, qDifficulty, debouncedSearch, showOnlyMine, page, currentUser.id, me]);

  React.useEffect(() => { load(); }, [load]);

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const publish = async () => {
    if (!title.trim()) return flash(false, 'Test ka title do.');
    if (!selected.size) return flash(false, 'Bank se kam se kam 1 question chuno.');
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
    } else flash(false, res.message || 'Publish fail hua.');
  };

  const visible = bank;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 flex gap-2">
        <Info className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
        <div className="text-[11px] text-slate-400 leading-relaxed">
          <b className="text-slate-200">Zero fake policy:</b> Fresh deploy pe bank 0 hota hai. {total === 0 ? <span className="text-emerald-300">Abhi khali hai — sahi hai.</span> : <>Yahan {total} questions me se {myTotal} aapke hain. Test banane ke liye kisi bhi question ko add kar sakte ho.</>}
        </div>
      </div>

      <div>
        <h3 className="font-bold text-slate-100 text-sm">🧪 Official Test Composer</h3>
        <p className="text-xs text-slate-400 mt-0.5">
          Bank se questions chuno — test sab students ko Test Series me{" "}
          <span className="text-indigo-300 font-semibold">School-Connect Official</span> ke naam se dikhega.
          <span className="text-[10px] text-slate-500 ml-1">({total} total · {myTotal} aapke)</span>
        </p>
      </div>

      {msg && (
        <p className={`text-xs rounded-xl px-3 py-2 border inline-flex items-center gap-1.5 ${msg.ok ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30' : 'text-rose-300 bg-rose-500/10 border-rose-500/30'}`}>
          {msg.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />} {msg.text}
        </p>
      )}

      {/* Meta */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2.5">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Test title — jaise 'JEE Main 2026 Full Mock — 01'" className={inputCls} />
        <div className="grid sm:grid-cols-3 gap-2">
          <select value={exam} onChange={(e) => setExam(e.target.value)} className={inputCls}>
            {['JEE Main', 'JEE Advanced', 'NEET UG', 'CBSE Class 12', 'CBSE Class 11', 'CBSE Class 10', 'SSC CGL', 'UPSC CSE'].map((x) => <option key={x}>{x}</option>)}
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
        <button onClick={publish} disabled={publishing} className="px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 hover:opacity-90 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5">
          <Play className="w-3.5 h-3.5" /> {publishing ? 'Publish ho raha…' : 'Publish karein'}
        </button>
      </div>

      {/* Question picker */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-bold text-slate-300">Bank se questions add karo ({selected.size} selected · {visible.length} visible)</h4>
            {visible.length > 0 && <button onClick={() => setSelected((s) => { const next = new Set(s); const allAdded = visible.every((q) => next.has(q.id)); visible.forEach((q) => allAdded ? next.delete(q.id) : next.add(q.id)); return next; })} className="px-2 py-1 rounded-md bg-indigo-600/20 border border-indigo-500/40 text-indigo-200 text-[10px] font-bold">{visible.every((q) => selected.has(q.id)) ? 'Remove visible' : 'Add visible'}</button>}
          </div>
          <div className="flex gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input value={qSearch} onChange={(e) => { setQSearch(e.target.value); setPage(0); }} placeholder="Question search…" className={`${inputCls} pl-8 py-1.5 text-xs w-44`} />
            </div>
            <select value={qExam} onChange={(e) => { setQExam(e.target.value); setPage(0); }} className={`${inputCls} w-auto py-1.5 text-xs`}>
              <option value="">Sab exams</option>
              {['JEE Main', 'JEE Advanced', 'NEET UG', 'CBSE Class 12', 'CBSE Class 11', 'CBSE Class 10', 'SSC CGL', 'UPSC CSE'].map((x) => <option key={x}>{x}</option>)}
            </select>
            <button onClick={() => { setShowOnlyMine(!showOnlyMine); setPage(0); }} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border ${showOnlyMine ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-300'}`}>
              <User className="w-3 h-3" /> {showOnlyMine ? `Mine (${myTotal})` : `All (${total})`}
            </button>
            <button onClick={() => { setQExam(''); setQSubject(''); setQChapter(''); setQTopic(''); setQYear(''); setQDifficulty(''); setQSearch(''); setShowOnlyMine(false); setPage(0); }} className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-[11px] text-slate-300">Clear filters</button>
            <button onClick={load} className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-white" title="Refresh question bank">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mb-3">
          <input value={qSubject} onChange={(e) => { setQSubject(e.target.value); setPage(0); }} placeholder="Subject" className={`${inputCls} text-xs`} />
          <input value={qChapter} onChange={(e) => { setQChapter(e.target.value); setPage(0); }} placeholder="Chapter" className={`${inputCls} text-xs`} />
          <input value={qTopic} onChange={(e) => { setQTopic(e.target.value); setPage(0); }} placeholder="Topic" className={`${inputCls} text-xs`} />
          <input value={qYear} onChange={(e) => { setQYear(e.target.value.replace(/\D/g, '').slice(0, 4)); setPage(0); }} placeholder="Year" inputMode="numeric" className={`${inputCls} text-xs`} />
          <select value={qDifficulty} onChange={(e) => { setQDifficulty(e.target.value); setPage(0); }} className={`${inputCls} text-xs`}>
            <option value="">All difficulty</option><option>Easy</option><option>Moderate</option><option>Tough</option>
          </select>
        </div>
        {loading ? (
          <div className="space-y-2">{[0, 1].map((i) => <div key={i} className="h-12 rounded-xl bg-slate-800/60 animate-pulse" />)}</div>
        ) : visible.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            {showOnlyMine ? 'Aapne abhi koi question upload nahi kiya — ye normal hai. "All" pe jayein to platform ke questions dikhenge.' : 'Bank khali hai — pehle Question Bank tab se questions import karein.'}
          </p>
        ) : (
          <div className="space-y-1.5 max-h-80 overflow-y-auto custom-scrollbar">
            {visible.map((q) => (
              <button
                key={q.id}
                onClick={() => toggle(q.id)}
                className={`w-full text-left p-2.5 rounded-lg border text-xs transition ${
                  selected.has(q.id) ? 'bg-indigo-500/15 border-indigo-500/60' : 'bg-slate-800/40 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-slate-200 truncate">{q.questionText.slice(0, 110)} {q.authorId === currentUser.id && <span className="text-emerald-400 text-[10px]">(MY)</span>}</p>
                  <span className={`shrink-0 px-2 py-1 rounded-md text-[10px] font-bold ${selected.has(q.id) ? 'bg-emerald-600 text-white' : 'bg-indigo-600/80 text-indigo-50'}`}>{selected.has(q.id) ? '✓ Added' : '+ Add'}</span>
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">{q.examType} · {q.subject} · {q.chapter}{q.year ? ` · ${q.year}` : ''}</p>
              </button>
            ))}
          </div>
        )}
        {total > 0 && (
          <div className="flex items-center justify-between gap-2 mt-3 pt-2 border-t border-slate-800">
            <span className="text-[10px] text-slate-500">{page * pageSize + 1}–{Math.min((page + 1) * pageSize, total)} of {total}</span>
            <div className="flex items-center gap-2">
              <button disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))} className="px-2 py-1 rounded-md bg-slate-800 border border-slate-700 text-slate-300 text-[10px] disabled:opacity-40">Previous</button>
              <span className="text-[10px] text-slate-500">Page {page + 1} / {totalPages}</span>
              <button disabled={page + 1 >= totalPages} onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} className="px-2 py-1 rounded-md bg-slate-800 border border-slate-700 text-slate-300 text-[10px] disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
