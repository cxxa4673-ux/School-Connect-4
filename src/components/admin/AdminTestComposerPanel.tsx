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
import { Play, RefreshCw, CheckCircle2, AlertCircle, Info, ListChecks, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { QuestionFilterBar } from './QuestionFilterBar';
import { useQuestionFilters } from './questionFilters';
import {
  listPlatformQuestions,
  publishPlatformTest,
  fetchQuestionBankHealth,
  restoreWithdrawnQuestions,
  type PlatformQuestion,
  type QuestionBankHealth,
} from '../../services/platformContentService';
import { BankHealthNotice } from './BankHealthNotice';
import {
  TEST_DIFFICULTIES,
  markingFor,
  markingSchemeLine,
  mergeExamChoices,
} from '../../lib/questionTaxonomy';

const inputCls =
  'w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-indigo-500';

const chipCls = 'px-1.5 py-0.5 rounded-md text-[10px] font-bold';

export const AdminTestComposerPanel: React.FC = () => {
  const { currentUser } = useApp();
  const me = React.useMemo(() => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }), [currentUser.id, currentUser.email, currentUser.role]);

  const [bank, setBank] = React.useState<PlatformQuestion[]>([]);
  const [total, setTotal] = React.useState(0);
  const [myTotal, setMyTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  // The full ROW is kept, not just the id: selections have to survive paging
  // and filtering, and a selected question from page 1 is otherwise
  // unreviewable (and unremovable) once you move to page 2.
  const [selected, setSelected] = React.useState<Map<string, PlatformQuestion>>(new Map());
  const [showSelectedOnly, setShowSelectedOnly] = React.useState(false);
  const [page, setPage] = React.useState(0);
  const pageSize = 25;
  const loadRequestRef = React.useRef(0);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [publishing, setPublishing] = React.useState(false);
  /** Set when the server reports that some picked questions no longer exist,
   *  so the admin can choose to shrink the paper instead of it happening
   *  silently. */
  const [missingWarning, setMissingWarning] = React.useState('');
  const [showWhy, setShowWhy] = React.useState(false);
  /** Raw table counts, so "bank khali hai" can say WHY (see BankHealthNotice). */
  const [health, setHealth] = React.useState<QuestionBankHealth | null>(null);
  const [restoring, setRestoring] = React.useState(false);

  const resetPage = React.useCallback(() => setPage(0), []);
  const f = useQuestionFilters(me, { onChange: resetPage });

  const [title, setTitle] = React.useState('');
  const [exam, setExam] = React.useState('JEE Main');
  const [testType, setTestType] = React.useState('Full Mock');
  const [subject, setSubject] = React.useState('All');
  const [duration, setDuration] = React.useState('180');
  const [difficulty, setDifficulty] = React.useState('Moderate');
  // Marking was hardcoded to +4/-1 for every exam. Defaults now follow the
  // chosen exam's real paper (SSC CGL +2/-0.5, CBSE +1/none, …) and stay
  // editable, because a chapter test rarely uses the full-paper scheme.
  const [marksPerQuestion, setMarksPerQuestion] = React.useState('4');
  const [negativeMarks, setNegativeMarks] = React.useState('1');
  const [markingTouched, setMarkingTouched] = React.useState(false);

  // Switching exam re-applies that exam's defaults until the admin overrides
  // them by hand — after that their numbers are never silently replaced.
  React.useEffect(() => {
    if (markingTouched) return;
    const scheme = markingFor(exam);
    setMarksPerQuestion(String(scheme.marksPerQuestion));
    setNegativeMarks(String(scheme.negativeMarks));
  }, [exam, markingTouched]);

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
    // One request: the server returns the filtered page AND this admin's
    // count under the same filters (`mineOf`).
    const res = await listPlatformQuestions({ ...filters, mineOf: currentUser.id }, me);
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
      setMyTotal(res.data.mineTotal ?? (onlyMine ? res.data.total : 0));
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

  const loadHealth = React.useCallback(async () => {
    // A partially-mocked module (older tests, older bundles) throws while an
    // absent named export is read — the console must still render.
    let fn: typeof fetchQuestionBankHealth | undefined;
    try { fn = fetchQuestionBankHealth; } catch { fn = undefined; }
    if (typeof fn !== 'function') { setHealth(null); return; }
    const res = await fn(me);
    setHealth(res.ok && res.data ? res.data : null);
  }, [me]);

  React.useEffect(() => { loadHealth(); }, [loadHealth]);

  const refresh = React.useCallback(() => {
    load();
    loadHealth();
    reloadFacets();
  }, [load, loadHealth, reloadFacets]);

  const handleRestore = React.useCallback(async () => {
    let fn: typeof restoreWithdrawnQuestions | undefined;
    try { fn = restoreWithdrawnQuestions; } catch { fn = undefined; }
    if (typeof fn !== 'function') return;
    setRestoring(true);
    const res = await fn({ scope: 'all' }, me);
    setRestoring(false);
    if (res.ok) {
      flash(true, res.message || `${res.data?.restored ?? 0} questions restore ho gaye.`);
      refresh();
    } else flash(false, res.message || 'Restore fail hua.');
  }, [me, refresh]);

  const toggle = (q: PlatformQuestion) =>
    setSelected((s) => {
      const next = new Map(s);
      if (next.has(q.id)) next.delete(q.id);
      else next.set(q.id, q);
      return next;
    });

  const deselect = (id: string) =>
    setSelected((s) => {
      const next = new Map(s);
      next.delete(id);
      return next;
    });

  const publish = async (allowPartial = false) => {
    if (!title.trim()) return flash(false, 'Test ka title do.');
    if (!selected.size) return flash(false, 'Bank se kam se kam 1 question chuno.');
    setPublishing(true);
    const res = await publishPlatformTest(
      {
        ...(allowPartial ? { allowPartial: true } : {}),
        title: title.trim(),
        targetExam: exam,
        testType,
        subject,
        durationMinutes: Number(duration) || 180,
        difficulty,
        marksPerQuestion: marking.marksPerQuestion,
        negativeMarks: marking.negativeMarks,
        questionIds: Array.from(selected.keys()),
      },
      me
    );
    setPublishing(false);
    if (res.ok) {
      setMissingWarning('');
      flash(true, res.message || 'Test publish ho gaya!');
      setTitle('');
      setSelected(new Map());
      setShowSelectedOnly(false);
      return;
    }
    // The paper used to shrink silently when picked questions had been
    // withdrawn in the meantime. Now the admin decides.
    if (res.code === 'QUESTIONS_MISSING') {
      setMissingWarning(res.message || 'Kuch questions ab bank me nahi hain.');
      return;
    }
    setMissingWarning('');
    flash(false, res.message || 'Publish fail hua.');
  };

  const selectedList = React.useMemo(() => Array.from(selected.values()), [selected]);
  const visible = showSelectedOnly ? selectedList : bank;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const allVisibleAdded = visible.length > 0 && visible.every((q) => selected.has(q.id));
  const examChoices = React.useMemo(() => mergeExamChoices(f.knownValues.exam, exam), [f.knownValues.exam, exam]);
  const marking = React.useMemo(
    () => ({
      marksPerQuestion: Math.min(100, Math.max(1, Number(marksPerQuestion) || 1)),
      negativeMarks: Math.max(0, Number(negativeMarks) || 0),
    }),
    [marksPerQuestion, negativeMarks],
  );
  const totalMarks = Math.round(selected.size * marking.marksPerQuestion * 100) / 100;

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between flex-wrap gap-2">
        <div className="min-w-[220px]">
          <h3 className="font-bold text-slate-100 text-sm">🧪 Official Test Composer</h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Bank se questions chuno — test sab students ko <span className="text-indigo-300 font-semibold">School-Connect Official</span> ke naam se dikhega.
            {' '}<span className="text-slate-500">{total} total · {myTotal} aapke</span>
            <Button variant="ghost" onClick={() => setShowWhy((v) => !v)} className="ml-1.5 text-indigo-300 hover:text-indigo-200 underline underline-offset-2">
              {showWhy ? 'band karein' : 'ye kyun?'}
            </Button>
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
            {examChoices.map((x) => <option key={x}>{x}</option>)}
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
          {/* Test scale is Easy/Moderate/Challenging — "Tough" belonged to
              neither this nor the question scale. */}
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className={inputCls}>
            {TEST_DIFFICULTIES.map((x) => <option key={x}>{x}</option>)}
          </select>
          <div className="flex items-center justify-center rounded-lg bg-indigo-500/10 border border-indigo-500/40 text-xs text-indigo-200 font-bold">
            {selected.size} chune · {totalMarks} marks
          </div>
        </div>
        {/* Marking scheme — the number students are actually scored on. */}
        <div className="grid sm:grid-cols-3 gap-2 items-center">
          <label className="text-[11px] text-slate-400">
            Sahi jawab pe
            <input
              value={marksPerQuestion}
              onChange={(e) => { setMarkingTouched(true); setMarksPerQuestion(e.target.value.replace(/[^\d.]/g, '')); }}
              inputMode="decimal"
              aria-label="Marks per correct answer"
              className={`${inputCls} mt-1`}
            />
          </label>
          <label className="text-[11px] text-slate-400">
            Galat jawab pe minus
            <input
              value={negativeMarks}
              onChange={(e) => { setMarkingTouched(true); setNegativeMarks(e.target.value.replace(/[^\d.]/g, '')); }}
              inputMode="decimal"
              aria-label="Negative marks per wrong answer"
              className={`${inputCls} mt-1`}
            />
          </label>
          <p className="text-[10px] text-slate-500 leading-relaxed">
            {markingSchemeLine(marking)}
            <br />
            <span className="text-slate-600">Students ko yahi line instructions me dikhegi.</span>
            {markingTouched && (
              <Button variant="ghost" onClick={() => setMarkingTouched(false)} className="ml-1 text-indigo-300 underline underline-offset-2">
                {exam} ka default wapas lein
              </Button>
            )}
          </p>
        </div>
        <Button variant="ghost" onClick={() => publish()} disabled={publishing} className="px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 hover:opacity-90 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5">
          <Play className="w-3.5 h-3.5" /> {publishing ? 'Publish ho raha…' : 'Publish karein'}
        </Button>
        {/* A picked question can be withdrawn by another admin before you
            press Publish. The paper used to just get smaller without saying
            so — now it is a choice. */}
        {missingWarning && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/40 p-3 space-y-2">
            <p className="text-[11px] text-amber-200">⚠ {missingWarning}</p>
            <div className="flex gap-2 flex-wrap">
              <Button size="sm" variant="secondary" onClick={() => publish(true)} disabled={publishing}>
                Jo bache hain unse publish karein
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setMissingWarning(''); refresh(); }}>
                Cancel — bank refresh karein
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Question picker */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3 space-y-2">
        {/* One strip: what this list is, what is picked, and the bulk actions. */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <h4 className="text-xs font-bold text-slate-200 inline-flex items-center gap-1.5">
            <ListChecks className="w-3.5 h-3.5 text-indigo-400" /> Bank se questions chuno
          </h4>
          {/* The selected count is a BUTTON: it opens the review list, so a
              paper built across five pages of filters can be checked before
              publishing instead of being a number you have to trust. */}
          <Chip
            selected={showSelectedOnly}
            disabled={!selected.size}
            onClick={() => setShowSelectedOnly((v) => !v)}
            title={selected.size ? 'Chune hue questions dekhein' : 'Abhi kuch select nahi kiya'}
          >
            {selected.size} selected{selected.size > 0 && (showSelectedOnly ? ' · wapas bank' : ' · dekhein')}
          </Chip>
          <span className={`${chipCls} bg-slate-800 text-slate-400`}>{visible.length} visible</span>
          {visible.length > 0 && !showSelectedOnly && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setSelected((s) => {
                const next = new Map(s);
                visible.forEach((q) => (allVisibleAdded ? next.delete(q.id) : next.set(q.id, q)));
                return next;
              })}
            >
              {allVisibleAdded ? 'Remove visible' : 'Add visible'}
            </Button>
          )}
          {selected.size > 0 && (
            <Button size="sm" variant="secondary" onClick={() => { setSelected(new Map()); setShowSelectedOnly(false); }}>Selection clear</Button>
          )}
          <Button size="sm" variant="secondary" onClick={refresh} aria-label="Refresh question bank" title="Refresh question bank" className="ml-auto">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        {!showSelectedOnly && <QuestionFilterBar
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
        />}

        {showSelectedOnly ? (
          /* Review mode: reads from the selection map, so it shows picks from
             every page and filter combination used so far. */
          <div className="space-y-2 max-h-80 overflow-y-auto custom-scrollbar">
            {selectedList.map((q, i) => (
              /* Same readable card as the 📚 Question Bank row — numbered,
                 with the correct-answer marker, so the review pass does not
                 need a second trip to the Bank tab. */
              <div key={q.id} className="flex items-start gap-2 p-3.5 rounded-xl border bg-indigo-500/10 border-indigo-500/40">
                <span className="text-xs font-bold text-indigo-300 mt-0.5 w-5 shrink-0">{i + 1}.</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-100">{q.questionText.slice(0, 140)}{q.questionText.length > 140 ? '…' : ''}</p>
                  <p className="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-x-2">
                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">{q.examType}</span>
                    <span>{q.subject}</span><span>· {q.chapter}</span>
                    {q.topic ? <span>· {q.topic}</span> : null}
                    {q.year ? <span>· {q.year}</span> : null}
                    {q.difficulty ? <span>· {q.difficulty}</span> : null}
                    <span className="text-emerald-500/70">✓ {String.fromCharCode(65 + q.correctOptionIndex)}</span>
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => deselect(q.id)}
                  title="Is test se hatao"
                  aria-label={`Remove question ${i + 1} from the test`}
                  className="shrink-0 text-rose-300"
                >
                  <X className="w-3 h-3" />
                </Button>
              </div>
            ))}
          </div>
        ) : loading ? (
          <div className="space-y-2">{[0, 1].map((i) => <div key={i} className="h-12 rounded-xl bg-slate-800/60 animate-pulse" />)}</div>
        ) : visible.length === 0 ? (
          <div className="py-3">
            <p className="text-xs text-slate-400 text-center">
              {health && health.live === 0
                ? 'Bank me abhi koi question nahi hai.'
                : 'In filters pe koi question nahi mila.'}
            </p>
            {/* Same explanation the Question Bank gives: counts, not guesses. */}
            <BankHealthNotice
              health={health}
              activeFilters={f.activeCount}
              onlyMine={f.onlyMine}
              onRestore={handleRestore}
              restoring={restoring}
            />
          </div>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto custom-scrollbar">
            {visible.map((q) => (
              /* Rows render EXACTLY like the 📚 Question Bank cards (same
                 text size, 140-char preview, meta chips, ✓ answer marker) —
                 the admin should never have to guess whether the composer
                 picked the same question they reviewed in the Bank. */
              <Button variant="ghost"
                key={q.id}
                fullWidth
                wrap
                onClick={() => toggle(q)}
                className={`flex-col items-stretch text-left rounded-xl border p-3.5 transition ${
                  selected.has(q.id) ? 'bg-indigo-500/15 border-indigo-500/60' : 'bg-slate-900 border-slate-800 hover:border-slate-600'
                }`} stateful>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm text-slate-100 min-w-0">
                    {q.questionText.slice(0, 140)}{q.questionText.length > 140 ? '…' : ''}
                    {q.authorId === currentUser.id && <span className="text-emerald-400 text-[10px]"> (MY)</span>}
                  </p>
                  <span className={`shrink-0 px-2 py-1 rounded-md text-[10px] font-bold ${selected.has(q.id) ? 'bg-emerald-600 text-white' : 'bg-indigo-600/80 text-indigo-50'}`}>{selected.has(q.id) ? '✓ Added' : '+ Add'}</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-x-2">
                  <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">{q.examType}</span>
                  <span>{q.subject}</span><span>· {q.chapter}</span>
                  {q.topic ? <span>· {q.topic}</span> : null}
                  {q.year ? <span>· {q.year}</span> : null}
                  {q.difficulty ? <span>· {q.difficulty}</span> : null}
                  <span className="text-emerald-500/70">✓ {String.fromCharCode(65 + q.correctOptionIndex)}</span>
                </p>
              </Button>
            ))}
          </div>
        )}
        {total > 0 && !showSelectedOnly && (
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
