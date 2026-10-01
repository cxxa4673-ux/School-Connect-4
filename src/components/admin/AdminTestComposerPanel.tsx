/**
 * ADMIN CONSOLE → 🧪 Test Composer.
 *
 * Bank se questions chuno → meta bharo → publish. Test sab students ke
 * Test Series me "School-Connect Official" author ke saath dikhta hai —
 * independent candidates isko FREE practice ki tarah use karte hain. Pricing
 * jaan-boojh kar yahan se door hai: koi tier nahi, koi paywall nahi.
 *
 * Layout rules this screen learned the hard way:
 * - The picker's title ("Bank se questions … selected · … visible") is ONE
 *   compact strip with chips, sharing its row with the bulk-select and
 *   refresh controls. It used to own a whole empty line while the toolbar
 *   wrapped below it.
 * - Filtering uses the same dropdowns as 📚 Question Bank
 *   (`QuestionFilterBar`), in upload order: exam → difficulty → subject →
 *   chapter → topic → year. Free-text filter boxes are gone.
 */
import React from 'react';
import { Play, RefreshCw, CheckCircle2, AlertCircle, Info, ListChecks } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';
import { QuestionFilterBar } from './QuestionFilterBar';
import { useQuestionFilters } from './questionFilters';
import {
  listPlatformQuestions,
  publishPlatformTest,
  type PlatformQuestion,
} from '../../services/platformContentService';

const inputCls =
  'w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-indigo-500';

const EXAM_CHOICES = ['JEE Main', 'JEE Advanced', 'NEET UG', 'CBSE Class 12', 'CBSE Class 11', 'CBSE Class 10', 'SSC CGL', 'UPSC CSE'];

const chipCls = 'px-1.5 py-0.5 rounded-md text-[10px] font-bold';

export const AdminTestComposerPanel: React.FC = () => {
  const { currentUser } = useApp();
  const me = React.useMemo(() => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }), [currentUser.id, currentUser.email, currentUser.role]);

  const [bank, setBank] = React.useState<PlatformQuestion[]>([]);
  const [total, setTotal] = React.useState(0);
  const [myTotal, setMyTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [page, setPage] = React.useState(0);
  const pageSize = 25;
  const loadRequestRef = React.useRef(0);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [publishing, setPublishing] = React.useState(false);
  const [showWhy, setShowWhy] = React.useState(false);

  const resetPage = React.useCallback(() => setPage(0), []);
  const f = useQuestionFilters(me, { onChange: resetPage });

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

  const { apiFilters, onlyMine, ingestQuestions, reloadFacets } = f;

  const load = React.useCallback(async () => {
    const requestId = ++loadRequestRef.current;
    setLoading(true);
    const filters = {
      ...apiFilters,
      authorId: onlyMine ? currentUser.id : undefined,
      limit: pageSize,
      offset: page * pageSize,
    };
    const res = await listPlatformQuestions(filters, me);
    const mineRes = onlyMine ? res : await listPlatformQuestions({ ...filters, authorId: currentUser.id, limit: 1, offset: 0 }, me);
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
      ingestQuestions(res.data.questions);
    } else {
      const errorText = (res.message || '').toLowerCase();
      if (!errorText.includes('bank load') && !errorText.includes('load nahi')) flash(false, res.message || 'Bank load nahi hua.');
      setBank([]);
      setTotal(0);
      setMyTotal(0);
    }
    setLoading(false);
  }, [apiFilters, onlyMine, page, currentUser.id, me, ingestQuestions]);

  React.useEffect(() => { load(); }, [load]);

  const refresh = React.useCallback(() => {
    load();
    reloadFacets();
  }, [load, reloadFacets]);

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
  const allVisibleAdded = visible.length > 0 && visible.every((q) => selected.has(q.id));

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between flex-wrap gap-2">
        <div className="min-w-[220px]">
          <h3 className="font-bold text-slate-100 text-sm">🧪 Official Test Composer</h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Bank se questions chuno — test sab students ko <span className="text-indigo-300 font-semibold">School-Connect Official</span> ke naam se dikhega.
            {' '}<span className="text-slate-500">{total} total · {myTotal} aapke</span>
            <button onClick={() => setShowWhy((v) => !v)} className="ml-1.5 text-indigo-300 hover:text-indigo-200 underline underline-offset-2">
              {showWhy ? 'band karein' : 'ye kyun?'}
            </button>
          </p>
        </div>
      </div>

      {showWhy && (
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 flex gap-2">
          <Info className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
          <div className="text-[11px] text-slate-400 leading-relaxed">
            <b className="text-slate-200">Zero fake policy:</b> Fresh deploy pe bank 0 hota hai.{' '}
            {total === 0 ? <span className="text-emerald-300">Abhi khali hai — sahi hai.</span> : <>Yahan {total} questions me se {myTotal} aapke hain. Baaki dusre admins ke hain — test banane ke liye kisi bhi question ko add kar sakte ho.</>}
          </div>
        </div>
      )}

      {msg && (
        <p className={`text-xs rounded-xl px-3 py-2 border inline-flex items-center gap-1.5 ${msg.ok ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30' : 'text-rose-300 bg-rose-500/10 border-rose-500/30'}`}>
          {msg.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />} {msg.text}
        </p>
      )}

      {/* Meta */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Test title — jaise 'JEE Main 2026 Full Mock — 01'" className={inputCls} />
        <div className="grid sm:grid-cols-3 gap-2">
          <select value={exam} onChange={(e) => setExam(e.target.value)} className={inputCls}>
            {EXAM_CHOICES.map((x) => <option key={x}>{x}</option>)}
          </select>
          <select value={testType} onChange={(e) => setTestType(e.target.value)} className={inputCls}>
            {['Full Mock', 'Chapter Test', 'PYQ Paper', 'Sectional Test', 'Booster Drill'].map((x) => <option key={x}>{x}</option>)}
          </select>
          {/* Same vocabulary as the bank: pick a real subject or type your own. */}
          <input list="composer-subjects" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject (All)" className={inputCls} />
          <datalist id="composer-subjects">
            <option value="All" />
            {f.knownValues.subject.map((v) => <option key={v} value={v} />)}
          </datalist>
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
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3 space-y-2">
        {/* One strip: what this list is, what is picked, and the bulk actions. */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <h4 className="text-xs font-bold text-slate-200 inline-flex items-center gap-1.5">
            <ListChecks className="w-3.5 h-3.5 text-indigo-400" /> Bank se questions chuno
          </h4>
          <span className={`${chipCls} bg-indigo-500/15 text-indigo-200`}>{selected.size} selected</span>
          <span className={`${chipCls} bg-slate-800 text-slate-400`}>{visible.length} visible</span>
          {visible.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setSelected((s) => {
                const next = new Set(s);
                visible.forEach((q) => (allVisibleAdded ? next.delete(q.id) : next.add(q.id)));
                return next;
              })}
            >
              {allVisibleAdded ? 'Remove visible' : 'Add visible'}
            </Button>
          )}
          {selected.size > 0 && (
            <Button size="sm" variant="secondary" onClick={() => setSelected(new Set())}>Selection clear</Button>
          )}
          <Button size="sm" variant="secondary" onClick={refresh} aria-label="Refresh question bank" title="Refresh question bank" className="ml-auto">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        <QuestionFilterBar
          filters={f.filters}
          options={f.options}
          onFilterChange={f.setFilter}
          search={f.search}
          onSearchChange={f.setSearch}
          onlyMine={f.onlyMine}
          onToggleMine={f.toggleOnlyMine}
          onClear={f.clearAll}
          activeCount={f.activeCount}
          total={total}
          myTotal={myTotal}
          facetsLoading={f.facetsLoading}
          truncated={f.facetsTruncated}
        />

        {loading ? (
          <div className="space-y-2">{[0, 1].map((i) => <div key={i} className="h-12 rounded-xl bg-slate-800/60 animate-pulse" />)}</div>
        ) : visible.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            {f.activeCount > 0
              ? 'In filters pe koi question nahi mila — Clear dabayein ya dusra chapter/topic chunein.'
              : f.onlyMine
                ? 'Aapne abhi koi question upload nahi kiya — ye normal hai. "All" pe jayein to platform ke questions dikhenge.'
                : 'Bank khali hai — pehle Question Bank tab se questions import karein.'}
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
                <p className="text-[10px] text-slate-500 mt-0.5">{q.examType} · {q.subject} · {q.chapter}{q.topic ? ` · ${q.topic}` : ''}{q.year ? ` · ${q.year}` : ''}{q.difficulty ? ` · ${q.difficulty}` : ''}</p>
              </button>
            ))}
          </div>
        )}
        {total > 0 && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
            <span className="text-[10px] text-slate-500">{page * pageSize + 1}–{Math.min((page + 1) * pageSize, total)} of {total}</span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>Previous</Button>
              <span className="text-[10px] text-slate-500">Page {page + 1} / {totalPages}</span>
              <Button size="sm" variant="secondary" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}>Next</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
