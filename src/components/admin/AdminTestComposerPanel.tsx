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
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileField, MobileInput, MobileSelect, MobileSearch, MOBILE_TONES } from '../mobile/MobileLayout';
import { Play, RefreshCw, CheckCircle2, AlertCircle, Info, ListChecks, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { RichText } from '../../utils/mathRenderer';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { QuestionFilterBar } from './QuestionFilterBar';
import { useQuestionFilters } from './questionFilters';
import { Pager } from '../ui/Pager';
import { usePagedList } from '../../lib/usePagedList';
import {
  listPlatformQuestions,
  publishPlatformTest,
  type PlatformQuestion,
} from '../../services/platformContentService';
import {
  TEST_DIFFICULTIES,
  markingFor,
  markingSchemeLine,
  mergeExamChoices,
} from '../../lib/questionTaxonomy';

const inputCls =
  'w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-indigo-500';

const chipCls = 'px-1.5 py-0.5 rounded-md text-xs font-bold';

export const AdminTestComposerPanel: React.FC = () => {
  const { currentUser } = useApp();
  const me = React.useMemo(() => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }), [currentUser.id, currentUser.email, currentUser.role]);

  // The full ROW is kept, not just the id: selections have to survive paging
  // and filtering, and a selected question from page 1 is otherwise
  // unreviewable (and unremovable) once you move to page 2.
  const [selected, setSelected] = React.useState<Map<string, PlatformQuestion>>(new Map());
  const isMobileViewport = useIsMobileViewport();
  const [showSelectedOnly, setShowSelectedOnly] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [publishing, setPublishing] = React.useState(false);
  /** Set when the server reports that some picked questions no longer exist,
   *  so the admin can choose to shrink the paper instead of it happening
   *  silently. */
  const [missingWarning, setMissingWarning] = React.useState('');
  const [showWhy, setShowWhy] = React.useState(false);

  // Page resets are owned by the paged-list hook (its key carries every filter).
  const noop = React.useCallback(() => {}, []);
  const f = useQuestionFilters(me, { onChange: noop });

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

  /**
   * One timer per panel.
   *
   * The old `flash` armed a fresh timeout for every message, so a message that
   * replaced another was cleared by the EARLIER timer — the teacher/office saw a
   * confirmation blink away in a few hundred milliseconds.
   */
  const flashTimer = React.useRef<number | null>(null);
  const flash = (ok: boolean, text: string) => {
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    setMsg({ ok, text });
    flashTimer.current = window.setTimeout(() => setMsg(null), 6000) as unknown as number;
  };

  const { apiFilters, onlyMine, ingestQuestions, reloadFacets } = f;

  const listKey = React.useMemo(
    () => JSON.stringify({ ...apiFilters, onlyMine, uid: currentUser.id }),
    [apiFilters, onlyMine, currentUser.id],
  );
  const paged = usePagedList<PlatformQuestion, { mineTotal: number }>({
    key: listKey,
    pageSize: 25,
    fetchPage: React.useCallback(async (_page, { withCount, signal, pageSize: limit, offset }) => {
      // One request: the server returns the filtered page AND (on the counted
      // page) this admin's count under the same filters (`mineOf`).
      const res = await listPlatformQuestions(
        {
          ...apiFilters,
          authorId: onlyMine ? currentUser.id : undefined,
          limit,
          offset,
          mineOf: withCount ? currentUser.id : undefined,
          withCount,
          signal,
        },
        me,
      );
      if (!res.ok || !res.data) {
        if (res.code === 'ABORTED') return { rows: [], error: null };
        return { rows: [], error: res.message || 'Bank load nahi hua.' };
      }
      ingestQuestions(res.data.questions);
      return {
        rows: res.data.questions,
        total: typeof res.data.total === 'number' ? res.data.total : undefined,
        extra: withCount
          ? { mineTotal: res.data.mineTotal ?? (onlyMine && typeof res.data.total === 'number' ? res.data.total : 0) }
          : undefined,
      };
    }, [apiFilters, onlyMine, currentUser.id, me, ingestQuestions]),
  });
  const { rows: bank, total, loading, stale, page, pageSize, setPage } = paged;
  const myTotal = paged.extra?.mineTotal ?? 0;
  const load = paged.refresh;
  React.useEffect(() => {
    if (!paged.error) return;
    const errorText = paged.error.toLowerCase();
    if (!errorText.includes('bank load') && !errorText.includes('load nahi')) flash(false, paged.error);
  }, [paged.error]);

  const refresh = React.useCallback(() => {
    load();
    reloadFacets();
  }, [load, reloadFacets]);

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
    let res: Awaited<ReturnType<typeof publishPlatformTest>>;
    try {
      res = await publishPlatformTest(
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
    } catch {
      // "Publish" staying disabled on "Publishing…" is the worst possible state
      // for this button: the admin cannot tell whether a paper went live.
      flash(false, 'Publish request server tak nahi pahunchi. Koi test publish nahi hua — dobara try karein.');
      return;
    } finally {
      setPublishing(false);
    }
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
    <>
      {isMobileViewport && (
        <MobileShell tone="admin">
          <MobileCard tone="admin" className="space-y-2.5 text-xs">
            <h2 className="text-sm font-bold">Official Test Composer</h2>
            <MobileInput tone="admin" aria-label="Test title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Mock Test Title (e.g. All-India JEE Mock #15)" />
            <div className="grid grid-cols-2 gap-2">
              <MobileField tone="admin" label="Exam"><MobileSelect tone="admin" value={exam} onChange={(e) => setExam(e.target.value)}>{examChoices.map((item) => <option key={item} value={item}>{item}</option>)}</MobileSelect></MobileField>
              <MobileField tone="admin" label="Test type"><MobileSelect tone="admin" value={testType} onChange={(e) => setTestType(e.target.value)}>{['Full Mock', 'Chapter Test', 'PYQ Paper', 'Sectional Test', 'Booster Drill'].map((item) => <option key={item} value={item}>{item}</option>)}</MobileSelect></MobileField>
              <MobileField tone="admin" label="Subject"><MobileSelect tone="admin" value={subject} onChange={(e) => setSubject(e.target.value)}>{['All', 'Physics', 'Chemistry', 'Mathematics', 'Biology'].map((item) => <option key={item} value={item}>{item}</option>)}</MobileSelect></MobileField>
              <MobileField tone="admin" label="Difficulty"><MobileSelect tone="admin" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>{['Easy', 'Moderate', 'Hard'].map((item) => <option key={item} value={item}>{item}</option>)}</MobileSelect></MobileField>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <MobileField tone="admin" label="Minutes"><MobileInput tone="admin" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} /></MobileField>
              <MobileField tone="admin" label="Marks / Q"><MobileInput tone="admin" inputMode="numeric" value={marksPerQuestion} onChange={(e) => { setMarkingTouched(true); setMarksPerQuestion(e.target.value); }} /></MobileField>
              <MobileField tone="admin" label="Negative"><MobileInput tone="admin" inputMode="numeric" value={negativeMarks} onChange={(e) => { setMarkingTouched(true); setNegativeMarks(e.target.value); }} /></MobileField>
            </div>
            <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{selected.size} questions · {totalMarks} marks</p>
            {missingWarning && <p className={`sc-text-11 ${MOBILE_TONES.admin.amber}`}>{missingWarning}</p>}
            {msg && <p role="status" className={`sc-text-11 ${msg.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}`}>{msg.text}</p>}
            <MobileButton tone="admin" full onClick={() => void publish()} disabled={publishing || !title.trim() || selected.size === 0}>{publishing ? 'Publishing…' : 'Publish Official Mock Test'}</MobileButton>
            {missingWarning && <MobileButton tone="admin" variant="ghost" full disabled={publishing} onClick={() => void publish(true)}>Publish with available questions</MobileButton>}
          </MobileCard>
          <MobileCard tone="admin" className="space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold">Pick questions ({selected.size}/{total})</h2>
              <MobileButton tone="admin" variant="plain" className="sc-adm-ink !px-1 !py-0" onClick={() => setShowSelectedOnly(!showSelectedOnly)}>{showSelectedOnly ? 'Browse bank' : 'Review picks'}</MobileButton>
            </div>
            {!showSelectedOnly && <MobileSearch tone="admin" value={f.search} onChange={(e) => f.setSearch(e.target.value)} placeholder="Search chapter, topic or text..." aria-label="Search question bank" />}
            {loading && !visible.length && <p className={`py-3 text-center ${MOBILE_TONES.admin.muted}`}>Loading questions…</p>}
            {!loading && !visible.length && <p className={`py-3 text-center ${MOBILE_TONES.admin.muted}`}>{showSelectedOnly ? 'No questions picked yet.' : 'No questions match.'}</p>}
            {visible.map((q) => (
              <div key={q.id} className={`flex items-center justify-between gap-2 p-2.5 ${MOBILE_TONES.admin.cardSoft}`}>
                <div className="min-w-0">
                  <p className="line-clamp-2 break-words font-semibold">{q.questionText || q.id}</p>
                  <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{[q.subject, q.chapter, q.difficulty].filter(Boolean).join(' · ')}</p>
                </div>
                <MobileButton tone="admin" variant={selected.has(q.id) ? 'danger' : 'solid'} ariaLabel={selected.has(q.id) ? 'Remove question' : 'Add question'} onClick={() => toggle(q)} className="shrink-0 !rounded-lg !px-2.5 !py-1 sc-text-10">{selected.has(q.id) ? 'Remove' : '+ Add'}</MobileButton>
              </div>
            ))}
            {!showSelectedOnly && total > pageSize && (
              <div className="flex items-center justify-between gap-2">
                <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>Page {page} of {Math.max(1, Math.ceil(total / pageSize))}</p>
                <div className="flex gap-1.5">
                  <MobileButton tone="admin" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</MobileButton>
                  <MobileButton tone="admin" variant="ghost" disabled={page * pageSize >= total} onClick={() => setPage(page + 1)}>Next</MobileButton>
                </div>
              </div>
            )}
          </MobileCard>
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <div className="space-y-3">
      <div className="flex items-start justify-between flex-wrap gap-2">
        <div className="min-w-[220px]">
          <h3 className="font-bold text-slate-100 text-sm">🧪 Official Test Composer</h3>
          <p className="text-xs text-slate-400 mt-0.5">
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
          <div className="text-xs text-slate-400 leading-relaxed">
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
          <label className="text-xs text-slate-400">
            Sahi jawab pe
            <input
              value={marksPerQuestion}
              onChange={(e) => { setMarkingTouched(true); setMarksPerQuestion(e.target.value.replace(/[^\d.]/g, '')); }}
              inputMode="decimal"
              aria-label="Marks per correct answer"
              className={`${inputCls} mt-1`}
            />
          </label>
          <label className="text-xs text-slate-400">
            Galat jawab pe minus
            <input
              value={negativeMarks}
              onChange={(e) => { setMarkingTouched(true); setNegativeMarks(e.target.value.replace(/[^\d.]/g, '')); }}
              inputMode="decimal"
              aria-label="Negative marks per wrong answer"
              className={`${inputCls} mt-1`}
            />
          </label>
          <p className="text-xs text-slate-500 leading-relaxed">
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
        <Button variant="primary" onClick={() => publish()} loading={publishing}>
          <Play className="w-3.5 h-3.5" /> {publishing ? 'Publish ho raha…' : 'Publish karein'}
        </Button>
        {/* A picked question can be withdrawn by another admin before you
            press Publish. The paper used to just get smaller without saying
            so — now it is a choice. */}
        {missingWarning && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/40 p-3 space-y-2">
            <p className="text-xs text-amber-200">⚠ {missingWarning}</p>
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
                  <div className="text-sm text-slate-100 line-clamp-2 max-h-20 overflow-hidden"><RichText text={q.questionText} /></div>
                  <p className="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-2">
                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">{q.examType}</span>
                    <span>{q.subject}</span><span>· {q.chapter}</span>
                    {q.topic ? <span>· {q.topic}</span> : null}
                    {q.year ? <span>· {q.year}</span> : null}
                    {q.difficulty ? <span>· {q.difficulty}</span> : null}
                    <span className="text-emerald-300">✓ {String.fromCharCode(65 + q.correctOptionIndex)}</span>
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
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
          </div>
        ) : loading && visible.length === 0 ? (
          <div className="space-y-2" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-12 rounded-xl bg-slate-800/60 animate-pulse" />)}</div>
        ) : visible.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            {f.activeCount > 0
              ? 'In filters pe koi question nahi mila — Clear dabayein ya dusra chapter/topic chunein.'
              : f.onlyMine
                ? 'Aapne abhi koi question upload nahi kiya — ye normal hai. "All" pe jayein to platform ke questions dikhenge.'
                : 'Bank khali hai — pehle Question Bank tab se questions import karein.'}
          </p>
        ) : (
          <div className={`space-y-2 max-h-80 overflow-y-auto custom-scrollbar transition-opacity ${stale && !showSelectedOnly ? 'opacity-60' : ''}`} aria-busy={stale || undefined}>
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
                  <div className="text-sm text-slate-100 min-w-0 line-clamp-2 max-h-20 overflow-hidden">
                    <RichText text={q.questionText} />
                    {q.authorId === currentUser.id && <span className="text-emerald-400 text-xs"> (MY)</span>}
                  </div>
                  <span className={`shrink-0 px-2 py-1 rounded-md text-xs font-bold ${selected.has(q.id) ? 'bg-emerald-600 text-white' : 'bg-indigo-600/80 text-indigo-50'}`}>{selected.has(q.id) ? '✓ Added' : '+ Add'}</span>
                </div>
                <p className="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-2">
                  <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">{q.examType}</span>
                  <span>{q.subject}</span><span>· {q.chapter}</span>
                  {q.topic ? <span>· {q.topic}</span> : null}
                  {q.year ? <span>· {q.year}</span> : null}
                  {q.difficulty ? <span>· {q.difficulty}</span> : null}
                  <span className="text-emerald-300">✓ {String.fromCharCode(65 + q.correctOptionIndex)}</span>
                </p>
              </Button>
            ))}
          </div>
        )}
        {total > 0 && !showSelectedOnly && (
          <Pager page={page} pageSize={pageSize} total={total} loading={loading} noun="questions" onPageChange={setPage} className="mt-2" />
        )}
      </div>
    </div>
      </DesktopShell>
    </>
  );
};
