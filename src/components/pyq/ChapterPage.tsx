import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { usePreparation } from '../../context/PreparationContext';
import { ownAttempts } from '../../lib/preparation';
import { mustDoOf, structureOf } from '../../lib/pyqEnrich';
import { shuffleInPlace } from '../../lib/shuffle';
import {
  scopeKey,
  resetAtFor,
  latestVerdicts,
  timeSpentSeconds,
  formatDuration,
  bucketSeries,
} from '../../lib/pyqStats';
import { QuestionCard } from './QuestionCard';
import { ChapterLibraryStrip } from '../study/ChapterLibraryStrip';
import { StaggerList, StaggerItem } from '../ui/animations';
import { Question, SubjectName } from '../../types';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Gauge,
  BarChart3,
  List,
  Filter,
  CheckCircle2,
  XCircle,
  Target,
  Clock,
  RotateCcw,
  Trophy,
  Bookmark,
  StickyNote,
  Play,
  Shuffle,
  ArrowDown,
  FileText,
  PlayCircle,
  X,
} from 'lucide-react';

type ChapterTab =
  | 'all'
  | 'mistakes'
  | 'topics'
  | 'mustdo'
  | 'analytics'
  | 'more';
type Order = 'new' | 'old' | 'random';

const tabBtn = (active: boolean) =>
  `px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition ${
    active
      ? 'bg-blue-600 text-white font-bold'
      : 'text-slate-400 hover:text-slate-200'
  }`;
const tile =
  'rounded-lg border p-2 flex items-center gap-2';
const radioCard = (selected: boolean) =>
  `w-full text-left p-3 rounded-xl border transition flex items-center gap-3 ${
    selected
      ? 'border-blue-500 bg-blue-950/40'
      : 'border-slate-700 bg-slate-900 hover:border-slate-600'
  }`;

interface Filters {
  difficulty: string[];
  evaluation: string[];
  type: string[];
  structure: string[];
  years: number[];
}
const EMPTY_FILTERS: Filters = {
  difficulty: [],
  evaluation: [],
  type: [],
  structure: [],
  years: [],
};

/** ExamGoal chapter page: header + YOUR PROGRESS + six tabs + filters sheet
 *  + practice-session configure sheet. */
export const ChapterPage: React.FC<{
  subject: SubjectName;
  chapter: string;
  questions: Question[];
  onBack: () => void;
}> = ({ subject, chapter, questions, onBack }) => {
  const { testAttempts, currentUser, isBookmarked } = useApp();
  const { events, rows, put, startPractice } = usePreparation();

  const [tab, setTab] = useState<ChapterTab>('all');
  const [range, setRange] = useState<'all' | 3 | 5 | 10>('all');
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
  const [openDrop, setOpenDrop] = useState<'' | 'diff' | 'eval' | 'type'>('');
  const [openYears, setOpenYears] = useState<number[]>([]);
  const [selectedTopic, setSelectedTopic] = useState('');
  const [selectedSet, setSelectedSet] = useState<number | null>(null);
  const [moreRow, setMoreRow] = useState<'bookmarks' | 'notes' | 'stats'>(
    'bookmarks',
  );
  const [openBookmarks, setOpenBookmarks] = useState<string[]>([]);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [seriesMode, setSeriesMode] = useState<'daily' | 'weekly' | 'monthly'>(
    'weekly',
  );
  const [sessionOpen, setSessionOpen] = useState(false);
  const [order, setOrder] = useState<Order>('new');
  const [sessionMode, setSessionMode] = useState<
    'resume' | 'dont' | 'fresh'
  >('resume');
  const [topicSearch, setTopicSearch] = useState('');

  const scope = scopeKey(['chapter', subject, chapter]);
  const resetAt = resetAtFor(rows, scope);
  const attempts = useMemo(
    () => ownAttempts(testAttempts, currentUser.id),
    [testAttempts, currentUser.id],
  );
  const verdicts = useMemo(
    () => latestVerdicts(questions, events, attempts, resetAt),
    [questions, events, attempts, resetAt],
  );

  const maxYear = useMemo(
    () => questions.reduce((m, q) => Math.max(m, q.year || 0), 0),
    [questions],
  );
  const rangeQs = useMemo(
    () =>
      range === 'all'
        ? questions
        : questions.filter((q) => q.year > maxYear - range),
    [questions, range, maxYear],
  );
  const correct = [...verdicts.values()].filter((v) => v.correct).length;
  const wrong = [...verdicts.values()].length - correct;
  const attempted = correct + wrong;
  const accuracy = attempted ? ((correct / attempted) * 100).toFixed(2) : null;
  const spent = timeSpentSeconds(rangeQs, attempts, resetAt);

  const yearCounts = useMemo(() => {
    const map = new Map<number, number>();
    for (const q of questions)
      map.set(q.year, (map.get(q.year) || 0) + 1);
    return [...map.entries()].sort((a, b) => b[0] - a[0]);
  }, [questions]);

  const evalOf = (q: Question) => {
    const v = verdicts.get(q.id);
    return v ? (v.correct ? 'Correct' : 'Wrong') : 'Not Attempted';
  };
  const typeOf = (q: Question) =>
    q.questionType === 'numerical'
      ? 'Numerical'
      : q.questionType === 'assertion_reason'
        ? 'MCQ Assertion Reason'
        : 'MCQ Single Choice';

  const filteredQs = useMemo(
    () =>
      questions.filter((q) => {
        if (applied.difficulty.length && !applied.difficulty.includes(q.difficulty))
          return false;
        if (applied.evaluation.length && !applied.evaluation.includes(evalOf(q)))
          return false;
        if (applied.type.length && !applied.type.includes(typeOf(q)))
          return false;
        const st = structureOf(q);
        if (applied.structure.length && (!st || !applied.structure.includes(st)))
          return false;
        if (applied.years.length && !applied.years.includes(q.year))
          return false;
        return true;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [questions, applied, verdicts],
  );

  const ordered = useMemo(() => {
    const list = [...filteredQs];
    if (order === 'new') list.sort((a, b) => b.year - a.year);
    if (order === 'old') list.sort((a, b) => a.year - b.year);
    // Fisher-Yates, not `sort(() => Math.random() - 0.5)`: that comparator is
    // inconsistent, so the engine's sort left the same questions near the top
    // over and over — the opposite of what "Random" is for.
    if (order === 'random') shuffleInPlace(list);
    return list;
  }, [filteredQs, order]);

  const byYear = useMemo(() => {
    const map = new Map<number, Question[]>();
    for (const q of ordered) {
      const list = map.get(q.year) ?? [];
      list.push(q);
      map.set(q.year, list);
    }
    return [...map.entries()].sort((a, b) => b[0] - a[0]);
  }, [ordered]);

  const mistakes = useMemo(
    () => questions.filter((q) => verdicts.get(q.id)?.correct === false),
    [questions, verdicts],
  );

  const topicRows = useMemo(() => {
    const map = new Map<string, Question[]>();
    for (const q of questions) {
      const list = map.get(q.topic) ?? [];
      list.push(q);
      map.set(q.topic, list);
    }
    return [...map.entries()]
      .map(([name, qs]) => {
        let c = 0,
          w = 0;
        for (const q of qs) {
          const v = verdicts.get(q.id);
          if (v) (v.correct ? c++ : w++);
        }
        return { name, qs, attempted: c + w, correct: c, wrong: w };
      })
      .filter((t) => t.name.toLowerCase().includes(topicSearch.toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [questions, verdicts, topicSearch]);
  const activeTopic =
    topicRows.find((t) => t.name === selectedTopic) || topicRows[0];

  const mustDoSets = useMemo(() => {
    const map = new Map<number, Question[]>();
    for (const q of questions) {
      if (!mustDoOf(q)) continue;
      const list = map.get(q.year) ?? [];
      list.push(q);
      map.set(q.year, list);
    }
    return [...map.entries()].sort((a, b) => b[0] - a[0]);
  }, [questions]);
  const activeSet =
    mustDoSets.find(([y]) => y === selectedSet) || mustDoSets[0];

  const bookmarkedQs = useMemo(
    () => questions.filter((q) => isBookmarked(q.id)),
    [questions, isBookmarked],
  );
  const noteRows = useMemo(
    () =>
      rows.filter(
        (r) =>
          r.kind === 'note' &&
          questions.some((q) => r.id.endsWith(`:${q.id}`)) &&
          !(r.data as { deleted?: boolean }).deleted,
      ),
    [rows, questions],
  );

  const sessionRow = useMemo(
    () => rows.find((r) => r.kind === 'session' && r.id.endsWith(`:${scope}`)),
    [rows, scope],
  );
  const sessionData = sessionRow?.data as
    | { ids?: string[]; cursor?: number; deleted?: boolean }
    | undefined;
  const hasSession = !!sessionData && !sessionData.deleted;

  const series = useMemo(
    () => bucketSeries(questions, events, attempts, seriesMode, resetAt),
    [questions, events, attempts, seriesMode, resetAt],
  );
  const seriesEmpty = series.every((s) => s.count === 0);

  const runTest = (qs: Question[], label: string) => {
    if (!qs.length) return;
    startPractice(
      qs.slice(0, 200),
      label,
      Math.max(10, Math.min(qs.length, 200) * 2),
    );
  };
  const runPractice = (qs: Question[], label: string) => {
    if (!qs.length) return;
    startPractice(qs.slice(0, 200), label);
  };
  const confirmSession = () => {
    const ids = ordered.map((q) => q.id);
    if (sessionMode === 'fresh') {
      put('reset', scope, { at: new Date().toISOString() });
      put('session', scope, { ids, cursor: 0, order, deleted: true });
      setSessionOpen(false);
      runPractice(ordered, `${chapter} · practice`);
      return;
    }
    const cursor =
      sessionMode === 'resume' && hasSession ? sessionData?.cursor || 0 : 0;
    const list = ordered.filter((q) => ids.indexOf(q.id) >= cursor);
    put('session', scope, {
      ids,
      cursor: Math.min(cursor + list.length, ids.length),
      order,
      deleted: false,
      savedAt: new Date().toISOString(),
    });
    setSessionOpen(false);
    runPractice(list.length ? list : ordered, `${chapter} · practice`);
  };

  const countBy = (fn: (q: Question) => string | undefined) => {
    const map = new Map<string, number>();
    for (const q of questions) {
      const k = fn(q);
      if (!k) continue;
      map.set(k, (map.get(k) || 0) + 1);
    }
    return [...map.entries()];
  };
  const diffOptions = countBy((q) => q.difficulty);
  const evalOptions = countBy((q) => evalOf(q));
  const typeOptions = countBy((q) => typeOf(q));
  const structureOptions = countBy((q) => structureOf(q));

  const FilterDrop: React.FC<{
    id: 'diff' | 'eval' | 'type';
    label: string;
    icon: React.ReactNode;
    options: [string, number][];
    value: string[];
  }> = ({ id, label, icon, options, value }) => (
    <div className="relative">
      <button
        className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-blue-500 transition"
        aria-haspopup="menu"
        aria-expanded={openDrop === id}
        onClick={() => setOpenDrop(openDrop === id ? '' : id)}
      >
        {icon}
        {label}
        {value.length > 0 && (
          <span className="rounded bg-blue-500/20 px-1 text-[10px] font-bold text-blue-300">
            {value.length}
          </span>
        )}
        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <AnimatePresence>
        {openDrop === id && (
          <>
            <button
              tabIndex={-1}
              aria-label="Close filter"
              className="fixed inset-0 z-20 cursor-default"
              onClick={() => setOpenDrop('')}
            />
            <motion.div
              role="menu"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.12 }}
              className="absolute left-0 z-30 mt-1 w-52 rounded-lg border border-slate-700 bg-slate-900 shadow-lg py-1"
            >
              {options.map(([label, count]) => (
                <button
                  key={label}
                  role="menuitemcheckbox"
                  aria-checked={value.includes(label)}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                  onClick={() =>
                    setApplied((f) => ({
                      ...f,
                      [id === 'diff'
                        ? 'difficulty'
                        : id === 'eval'
                          ? 'evaluation'
                          : 'type']: value.includes(label)
                        ? value.filter((v) => v !== label)
                        : [...value, label],
                    }))
                  }
                >
                  <span
                    className={`h-3.5 w-3.5 rounded-full border ${
                      value.includes(label)
                        ? 'bg-blue-500 border-blue-500'
                        : 'border-slate-600'
                    }`}
                  />
                  <span className="flex-1 text-left">{label} ({count})</span>
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );

  const SheetSection: React.FC<{
    title: string;
    icon: React.ReactNode;
    options: [string, number][];
    value: string[];
    onChange: (next: string[]) => void;
  }> = ({ title, icon, options, value, onChange }) => (
    <div className="rounded-xl border border-slate-700 bg-slate-900 overflow-hidden">
      <div className="flex items-center justify-between gap-2 p-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-300">
            {icon}
          </span>
          <div>
            <p className="text-sm font-bold text-white">{title}</p>
            <p className="text-[11px] text-slate-400">
              {value.length} of {options.length} selected
            </p>
          </div>
        </div>
        <button
          className="rounded-md bg-blue-500/10 border border-blue-500/30 px-2.5 py-1 text-[11px] font-semibold text-blue-300 hover:bg-blue-500/20 transition"
          onClick={() =>
            onChange(
              value.length === options.length
                ? []
                : options.map(([l]) => l),
            )
          }
        >
          Select all
        </button>
      </div>
      <div className="p-3 space-y-2">
        {options.map(([label, count]) => (
          <label
            key={label}
            className="flex items-center gap-2.5 rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 cursor-pointer hover:border-slate-600 transition"
          >
            <input
              type="checkbox"
              checked={value.includes(label)}
              onChange={() =>
                onChange(
                  value.includes(label)
                    ? value.filter((v) => v !== label)
                    : [...value, label],
                )
              }
              className="h-4 w-4 rounded border-slate-600 bg-slate-800 accent-blue-500"
            />
            <span className="flex-1 text-xs font-medium text-slate-200">
              {label}
            </span>
            <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
              {count}
            </span>
          </label>
        ))}
        {options.length === 0 && (
          <p className="text-xs text-slate-400">Nothing in this bucket yet.</p>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      <button
        onClick={onBack}
        className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-blue-500 hover:text-white transition"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        {subject} chapters
      </button>

      {/* section tabs — top of the page, centered, ExamGoal style */}
      <div className="flex justify-center">
        <div
          role="tablist"
          aria-label={`${chapter} sections`}
          className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-lg border border-slate-700 overflow-x-auto custom-scrollbar"
        >
          {(
            [
              ['all', 'All Questions'],
              ['mistakes', 'Mistakes'],
              ['topics', 'Topic Wise'],
              ['mustdo', 'Must Do Qs'],
              ['analytics', 'Analytics'],
              ['more', 'More'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={tabBtn(tab === id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* header card — title + chips left, actions right, one compact row */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <h1 className="text-base sm:text-lg font-black text-white">
                {chapter}
              </h1>
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
                {subject}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="flex items-center gap-1 rounded-md bg-slate-800 border border-slate-700 px-2 py-0.5 text-slate-300">
              <Target className="w-3 h-3" aria-hidden="true" />
              {questions.length} questions
            </span>
            <span className="flex items-center gap-1 rounded-md bg-slate-800 border border-slate-700 px-2 py-0.5 text-slate-300">
              <Clock className="w-3 h-3" aria-hidden="true" />
              {yearCounts.length} years
            </span>
          </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => runTest(ordered, `${chapter} · test`)}
              disabled={!ordered.length}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-40 transition"
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              Take Test
            </button>
            <button
              onClick={() => {
                setSessionMode(hasSession ? 'resume' : 'dont');
                setSessionOpen(true);
              }}
              disabled={!ordered.length}
              className="flex items-center gap-1.5 rounded-lg border border-blue-500/50 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-300 hover:bg-blue-500/20 disabled:opacity-40 transition"
            >
              <PlayCircle className="w-4 h-4" aria-hidden="true" />
              {hasSession ? 'Resume Practice Session' : 'Start Practice Session'}
            </button>
          </div>
        </div>

        {/* Is chapter ka Library material — base Library me, yahan link */}
        <ChapterLibraryStrip subject={subject} chapter={chapter} />

        {/* YOUR PROGRESS — label, year pills and reset share one row */}
        <div className="border-t border-slate-800 px-3 py-2.5 space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-blue-400">
              Your Progress
              <span
                className="hidden sm:block h-px w-14 bg-slate-700"
                aria-hidden="true"
              />
            </p>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-800/80 p-0.5 rounded-lg border border-slate-700 overflow-x-auto custom-scrollbar">
            {(
              [
                ['all', 'All years'],
                [3, 'Last 3 years'],
                [5, 'Last 5 years'],
                [10, 'Last 10 years'],
              ] as const
            ).map(([v, label]) => (
              <button
                key={label}
                onClick={() => setRange(v)}
                aria-pressed={range === v}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition ${
                  range === v
                    ? 'bg-blue-600 text-white font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
              ))}
              </div>
              <button
                onClick={() =>
                  put('reset', scope, { at: new Date().toISOString() })
                }
                className="flex items-center gap-1 text-[11px] font-semibold text-rose-300 hover:text-rose-200 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset Progress
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            <div className={`${tile} bg-emerald-950/40 border-emerald-500/30`}>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  Correct
                </p>
                <p className="text-base font-black text-emerald-200">
                  {correct}
                </p>
              </div>
            </div>
            <div className={`${tile} bg-rose-950/40 border-rose-500/30`}>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/20 text-rose-300">
                <XCircle className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                  Wrong
                </p>
                <p className="text-base font-black text-rose-200">{wrong}</p>
              </div>
            </div>
            <div className={`${tile} bg-blue-950/40 border-blue-500/30`}>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/20 text-blue-300">
                <Target className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
                  Accuracy
                </p>
                <p className="text-base font-black text-blue-200">
                  {accuracy === null ? '—' : `${accuracy}%`}
                </p>
              </div>
            </div>
            <div className={`${tile} bg-slate-800/60 border-slate-700`}>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-700/60 text-slate-300">
                <Clock className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Time Spent
                </p>
                <p className="text-base font-black text-slate-100">
                  {formatDuration(spent)}
                </p>
              </div>
            </div>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden flex">
            <div
              className="h-full bg-emerald-500"
              style={{
                width: `${questions.length ? (correct / questions.length) * 100 : 0}%`,
              }}
            />
            <div
              className="h-full bg-rose-500"
              style={{
                width: `${questions.length ? (wrong / questions.length) * 100 : 0}%`,
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
            <span>{questions.length} Questions</span>
            <span className="text-blue-300">● {attempted} Attempted</span>
            <span>● {questions.length - attempted} Unattempted</span>
            <span className="ml-auto">
              Covers {yearCounts[yearCounts.length - 1]?.[0] ?? '—'} –{' '}
              {yearCounts[0]?.[0] ?? '—'}
            </span>
          </div>
        </div>
      </div>

      {/* tab content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16 }}
          className="space-y-3"
        >
          {tab === 'all' && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-400 mr-auto">
                  Questions by Year
                </p>
                <FilterDrop
                  id="diff"
                  label="Difficulty"
                  icon={<Gauge className="w-3.5 h-3.5" aria-hidden="true" />}
                  options={diffOptions}
                  value={applied.difficulty}
                />
                <FilterDrop
                  id="eval"
                  label="Evaluation"
                  icon={<BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />}
                  options={evalOptions}
                  value={applied.evaluation}
                />
                <FilterDrop
                  id="type"
                  label="Question Types"
                  icon={<List className="w-3.5 h-3.5" aria-hidden="true" />}
                  options={typeOptions}
                  value={applied.type}
                />
                <button
                  onClick={() => {
                    setDraft(applied);
                    setSheetOpen(true);
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-blue-500 transition"
                >
                  <Filter className="w-3.5 h-3.5" aria-hidden="true" />
                  All Filters
                </button>
              </div>
              {byYear.map(([year, qs]) => (
                <div
                  key={year}
                  className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden"
                >
                  <button
                    onClick={() =>
                      setOpenYears((y) =>
                        y.includes(year)
                          ? y.filter((v) => v !== year)
                          : [...y, year],
                      )
                    }
                    aria-expanded={openYears.includes(year)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-slate-850 transition"
                  >
                    <span className="text-sm font-bold text-white">
                      {year}
                    </span>
                    <span className="flex items-center gap-2 text-xs text-slate-400">
                      {qs.length} Qs
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${
                          openYears.includes(year) ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                  {openYears.includes(year) && (
                    <div className="p-3 pt-0 space-y-3">
                      {qs.map((q, i) => (
                        <QuestionCard key={q.id} q={q} index={i + 1} />
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {byYear.length === 0 && (
                <div className="p-6 rounded-xl border border-slate-800 bg-slate-900 text-center text-sm text-slate-400">
                  No questions match these filters — clear them from All
                  Filters.
                </div>
              )}
            </>
          )}

          {tab === 'mistakes' &&
            (mistakes.length === 0 ? (
              <div className="p-6 rounded-xl border border-slate-800 bg-slate-900 text-center space-y-2">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                  <Trophy
                    className="w-5 h-5 text-emerald-300"
                    aria-hidden="true"
                  />
                </span>
                <p className="text-sm font-bold text-white">
                  No mistake questions
                </p>
                <p className="text-xs text-slate-400">
                  Great job! No mistakes recorded for this chapter.
                </p>
              </div>
            ) : (
              <StaggerList className="space-y-3">
                {mistakes.map((q, i) => (
                  <StaggerItem key={q.id}>
                    <QuestionCard q={q} index={i + 1} />
                  </StaggerItem>
                ))}
              </StaggerList>
            ))}

          {tab === 'topics' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl border border-slate-800 bg-slate-900 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-400">
                  Topics <span className="text-slate-400">{topicRows.length}</span>
                </p>
                <input
                  type="text"
                  aria-label="Search topics"
                  placeholder="Search topics…"
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
                {topicRows.map((t) => {
                  const active = activeTopic?.name === t.name;
                  const acc = t.attempted
                    ? Math.round((t.correct / t.attempted) * 100)
                    : null;
                  return (
                    <button
                      key={t.name}
                      onClick={() => setSelectedTopic(t.name)}
                      className={`w-full text-left rounded-lg border p-3 transition ${
                        active
                          ? 'border-blue-500/60 bg-blue-950/30'
                          : 'border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-sm font-bold truncate ${
                            active ? 'text-blue-300' : 'text-slate-100'
                          }`}
                        >
                          {t.name}
                        </span>
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 shrink-0">
                          {t.qs.length}
                        </span>
                      </div>
                      <div className="mt-2 h-1 w-full rounded-full bg-slate-800 overflow-hidden flex">
                        <div
                          className="h-full bg-emerald-500"
                          style={{
                            width: `${(t.correct / t.qs.length) * 100}%`,
                          }}
                        />
                        <div
                          className="h-full bg-rose-500"
                          style={{ width: `${(t.wrong / t.qs.length) * 100}%` }}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">
                          {t.attempted === 0
                            ? 'Not started yet'
                            : `${t.attempted} of ${t.qs.length} attempted`}
                        </span>
                        {acc !== null && (
                          <span
                            className={`font-bold ${
                              acc >= 70
                                ? 'text-emerald-300'
                                : acc >= 40
                                  ? 'text-amber-300'
                                  : 'text-rose-300'
                            }`}
                          >
                            {acc}%
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
              {activeTopic && (
                <div className="p-3 rounded-xl border border-slate-800 bg-slate-900 space-y-3">
                  <h2 className="text-sm font-bold text-white">
                    {activeTopic.name}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-800 border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300">
                    <Target className="w-3 h-3" aria-hidden="true" />
                    {activeTopic.qs.length} questions
                  </span>
                  <p className="text-[11px] text-slate-400">
                    {yearCounts[0]?.[0]}:{' '}
                    {activeTopic.qs.filter((q) => q.year === yearCounts[0]?.[0])
                      .length}{' '}
                    Qs ·{' '}
                    {Math.round(
                      (activeTopic.qs.length / questions.length) * 100,
                    )}
                    % of chapter weightage
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() =>
                        runTest(activeTopic.qs, `${activeTopic.name} · test`)
                      }
                      className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition"
                    >
                      Take Test
                    </button>
                    <button
                      onClick={() =>
                        runPractice(
                          activeTopic.qs,
                          `${activeTopic.name} · practice`,
                        )
                      }
                      className="rounded-lg border border-blue-500/50 bg-blue-500/10 px-3.5 py-2 text-xs font-semibold text-blue-300 hover:bg-blue-500/20 transition"
                    >
                      Practice
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'mustdo' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl border border-slate-800 bg-slate-900 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-400">
                  Must Do Qs{' '}
                  <span className="text-slate-400">
                    {mustDoSets.length} sets
                  </span>
                </p>
                {mustDoSets.length === 0 && (
                  <p className="text-xs text-slate-400">
                    No must-do buckets flagged for this chapter yet.
                  </p>
                )}
                {mustDoSets.map(([year, qs]) => {
                  let c = 0,
                    w = 0;
                  for (const q of qs) {
                    const v = verdicts.get(q.id);
                    if (v) (v.correct ? c++ : w++);
                  }
                  const acc = c + w ? Math.round((c / (c + w)) * 100) : null;
                  const active = (activeSet?.[0] ?? null) === year;
                  return (
                    <button
                      key={year}
                      onClick={() => setSelectedSet(year)}
                      className={`w-full text-left rounded-lg border p-3 transition ${
                        active
                          ? 'border-blue-500/60 bg-blue-950/30'
                          : 'border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-sm font-bold truncate ${
                            active ? 'text-blue-300' : 'text-slate-100'
                          }`}
                        >
                          {year} Important Questions
                        </span>
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 shrink-0">
                          {qs.length}
                        </span>
                      </div>
                      <div className="mt-2 h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full ${
                            (acc ?? 0) >= 70
                              ? 'bg-emerald-500'
                              : (acc ?? 0) > 0
                                ? 'bg-rose-500'
                                : 'bg-slate-700'
                          }`}
                          style={{ width: `${acc ?? 0}%` }}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">
                          {c + w === 0
                            ? 'Not started yet'
                            : `${c + w} of ${qs.length} attempted`}
                        </span>
                        {acc !== null && (
                          <span
                            className={`font-bold ${
                              acc >= 70
                                ? 'text-emerald-300'
                                : 'text-rose-300'
                            }`}
                          >
                            {acc}%
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
              {activeSet && (
                <div className="p-3 rounded-xl border border-slate-800 bg-slate-900 space-y-3">
                  <h2 className="text-sm font-bold text-white">
                    {activeSet[0]} Important Questions
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-800 border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300">
                    <Target className="w-3 h-3" aria-hidden="true" />
                    {activeSet[1].length} questions
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() =>
                        runTest(activeSet[1], `${activeSet[0]} must-do · test`)
                      }
                      className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition"
                    >
                      Take Test
                    </button>
                    <button
                      onClick={() =>
                        runPractice(
                          activeSet[1],
                          `${activeSet[0]} must-do · practice`,
                        )
                      }
                      className="rounded-lg border border-blue-500/50 bg-blue-500/10 px-3.5 py-2 text-xs font-semibold text-blue-300 hover:bg-blue-500/20 transition"
                    >
                      Practice
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'analytics' && (
            <div className="p-3 rounded-xl border border-slate-800 bg-slate-900 space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-300">
                  <BarChart3 className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Question Analytics
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    How your practice on this has gone over time
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-lg border border-slate-700 w-fit">
                {(['daily', 'weekly', 'monthly'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setSeriesMode(m)}
                    aria-pressed={seriesMode === m}
                    className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition ${
                      seriesMode === m
                        ? 'bg-blue-600 text-white font-bold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              {seriesEmpty ? (
                <div className="py-10 text-center space-y-2">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-slate-800">
                    <BarChart3
                      className="w-5 h-5 text-blue-400"
                      aria-hidden="true"
                    />
                  </span>
                  <p className="text-sm font-bold text-white">
                    No analytics yet
                  </p>
                  <p className="text-xs text-slate-400 max-w-xs mx-auto">
                    Start practicing to see your performance here — your
                    progress is tracked and visualized over time.
                  </p>
                </div>
              ) : (
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={series}>
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#94a3b8', fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: '#94a3b8', fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        width={24}
                      />
                      <Tooltip
                        contentStyle={{
                          background: '#0f172a',
                          border: '1px solid #334155',
                          borderRadius: 8,
                          fontSize: 11,
                        }}
                        labelStyle={{ color: '#e2e8f0' }}
                      />
                      <Bar
                        dataKey="count"
                        fill="#3b82f6"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}

          {tab === 'more' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl border border-slate-800 bg-slate-900 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-400">
                  More
                </p>
                <button
                  onClick={() => setMoreRow('bookmarks')}
                  className={`w-full flex items-center gap-3 rounded-lg border p-3 text-left transition ${
                    moreRow === 'bookmarks'
                      ? 'border-blue-500/60 bg-blue-950/30'
                      : 'border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-blue-300">
                    <Bookmark className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold text-slate-100">
                      Bookmarked Questions
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      Saved from this chapter
                    </span>
                  </span>
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                    {bookmarkedQs.length}
                  </span>
                </button>
                <button
                  onClick={() => setMoreRow('notes')}
                  className={`w-full flex items-center gap-3 rounded-lg border p-3 text-left transition ${
                    moreRow === 'notes'
                      ? 'border-blue-500/60 bg-blue-950/30'
                      : 'border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-300">
                    <StickyNote className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold text-slate-100">
                      Special Notes
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      {noteRows.length === 0
                        ? "No notes on this chapter's questions yet"
                        : `${noteRows.length} saved`}
                    </span>
                  </span>
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                    {noteRows.length}
                  </span>
                </button>
                <button
                  onClick={() => setMoreRow('stats')}
                  className={`w-full flex items-center gap-3 rounded-lg border p-3 text-left transition ${
                    moreRow === 'stats'
                      ? 'border-blue-500/60 bg-blue-950/30'
                      : 'border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-300">
                    <BarChart3 className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold text-slate-100">
                      Statistics
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      {yearCounts[0]?.[0]}: {yearCounts[0]?.[1] ?? 0} Qs
                    </span>
                  </span>
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                    {questions.length}
                  </span>
                </button>
              </div>

              {moreRow === 'bookmarks' && (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl border border-slate-800 bg-slate-900 flex flex-wrap items-center gap-2">
                    <Bookmark
                      className="w-4 h-4 text-blue-400"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-bold text-white">
                      Bookmarked
                    </span>
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                      {bookmarkedQs.length} questions
                    </span>
                    <button
                      onClick={() =>
                        runPractice(bookmarkedQs, `${chapter} · bookmarks`)
                      }
                      disabled={!bookmarkedQs.length}
                      className="ml-auto flex items-center gap-1.5 rounded-lg border border-blue-500/50 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-300 hover:bg-blue-500/20 disabled:opacity-40 transition"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      Practice all
                    </button>
                  </div>
                  {bookmarkedQs.length === 0 && (
                    <p className="text-xs text-slate-400 p-3">
                      Bookmark questions from any tab and they will collect
                      here.
                    </p>
                  )}
                  {bookmarkedQs.map((q, i) => (
                    <div
                      key={q.id}
                      className="p-3 rounded-xl border border-slate-800 bg-slate-900 space-y-2"
                    >
                      <div className="flex items-start gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-blue-300">
                          {i + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-slate-100 truncate">
                            {q.examType} {q.year} · {q.shiftOrSet || 'Main'}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {q.chapter} · {q.subject}
                          </p>
                        </div>
                        <button
                          onClick={() =>
                            setOpenBookmarks((b) =>
                              b.includes(q.id)
                                ? b.filter((v) => v !== q.id)
                                : [...b, q.id],
                            )
                          }
                          className="flex items-center gap-1 rounded-lg bg-blue-500/10 border border-blue-500/40 px-2.5 py-1 text-[11px] font-semibold text-blue-300 hover:bg-blue-500/20 transition"
                        >
                          {openBookmarks.includes(q.id) ? 'Close' : 'Open'}
                          <ChevronRight
                            className="w-3 h-3"
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-400 line-clamp-3 bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
                        {q.questionText.slice(0, 220)}
                      </p>
                      {openBookmarks.includes(q.id) && (
                        <QuestionCard q={q} index={i + 1} />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {moreRow === 'notes' && (
                <div className="p-3 rounded-xl border border-slate-800 bg-slate-900 space-y-3">
                  <p className="text-sm font-bold text-white">Special Notes</p>
                  {noteRows.map((r) => {
                    const qid = r.id.split(':').pop() || '';
                    const q = questions.find((x) => x.id === qid);
                    return (
                      <div
                        key={r.id}
                        className="rounded-lg border border-slate-700 bg-slate-950/60 p-3 space-y-2"
                      >
                        <p className="text-[11px] font-semibold text-slate-300">
                          {q ? q.questionText.slice(0, 90) : qid}
                        </p>
                        <textarea
                          aria-label="Note text"
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          rows={2}
                          value={
                            noteDrafts[qid] ??
                            ((r.data as { text?: string }).text || '')
                          }
                          onChange={(e) =>
                            setNoteDrafts((d) => ({
                              ...d,
                              [qid]: e.target.value,
                            }))
                          }
                        />
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() =>
                              put('note', qid, {
                                text: noteDrafts[qid] ?? '',
                                at: new Date().toISOString(),
                              })
                            }
                            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 transition"
                          >
                            Save note
                          </button>
                          <button
                            onClick={() =>
                              put('note', qid, { deleted: true })
                            }
                            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-300 hover:border-rose-500 hover:text-rose-300 transition"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  <div className="space-y-2">
                    <label className="text-xs text-slate-400">
                      Add a note on a question
                      <select
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        value=""
                        onChange={(e) => {
                          const qid = e.target.value;
                          if (!qid) return;
                          put('note', qid, {
                            text: noteDrafts[qid] || ' ',
                            at: new Date().toISOString(),
                          });
                        }}
                      >
                        <option value="">Choose a question…</option>
                        {questions
                          .filter((q) => !noteRows.some((r) => r.id.endsWith(`:${q.id}`)))
                          .slice(0, 40)
                          .map((q) => (
                            <option key={q.id} value={q.id}>
                              {q.year} · {q.questionText.slice(0, 60)}
                            </option>
                          ))}
                      </select>
                    </label>
                  </div>
                </div>
              )}

              {moreRow === 'stats' && (
                <div className="p-3 rounded-xl border border-slate-800 bg-slate-900 space-y-3">
                  <p className="text-sm font-bold text-white">Statistics</p>
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <span className="rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-slate-300">
                      {questions.length} Qs
                    </span>
                    <span className="rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-slate-300">
                      {attempted} attempted
                    </span>
                    <span className="rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-slate-300">
                      Accuracy: {accuracy === null ? '—' : `${accuracy}%`}
                    </span>
                    <span className="rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-slate-300">
                      {formatDuration(spent)}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {yearCounts.map(([year, count]) => (
                      <div
                        key={year}
                        className="flex items-center gap-2 text-[11px] text-slate-400"
                      >
                        <span className="w-10 font-mono">{year}</span>
                        <div className="h-2 flex-1 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-500"
                            style={{
                              width: `${
                                (count /
                                  Math.max(
                                    1,
                                    ...yearCounts.map(([, c]) => c),
                                  )) *
                                100
                              }%`,
                            }}
                          />
                        </div>
                        <span className="w-8 text-right">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* ------------------------------------------ All Filters sheet */}
      <AnimatePresence>
        {sheetOpen && (
          <div
            className="fixed inset-0 z-50 flex justify-end"
            role="dialog"
            aria-modal="true"
            aria-label="All filters"
          >
            <button
              tabIndex={-1}
              aria-label="Close filters"
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm cursor-default"
              onClick={() => setSheetOpen(false)}
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative ml-auto w-full max-w-md h-full bg-slate-950 border-l border-slate-700 flex flex-col"
            >
              <div className="flex items-center gap-3 px-3 py-2.5 border-b border-slate-800">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
                  <Filter className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="flex-1">
                  <p className="text-sm font-bold text-white">Filters</p>
                  <p className="text-[11px] text-slate-400">
                    Customize your questions
                  </p>
                </div>
                <button
                  onClick={() => setSheetOpen(false)}
                  className="p-2 rounded-lg text-slate-400 hover:text-white transition"
                  title="Close"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2.5">
                <SheetSection
                  title="Question Types"
                  icon={<List className="w-4 h-4" aria-hidden="true" />}
                  options={typeOptions}
                  value={draft.type}
                  onChange={(v) => setDraft((d) => ({ ...d, type: v }))}
                />
                <SheetSection
                  title="Difficulty"
                  icon={<Gauge className="w-4 h-4" aria-hidden="true" />}
                  options={diffOptions}
                  value={draft.difficulty}
                  onChange={(v) => setDraft((d) => ({ ...d, difficulty: v }))}
                />
                {structureOptions.length > 0 && (
                  <SheetSection
                    title="Question Structure"
                    icon={<Bookmark className="w-4 h-4" aria-hidden="true" />}
                    options={structureOptions}
                    value={draft.structure}
                    onChange={(v) => setDraft((d) => ({ ...d, structure: v }))}
                  />
                )}
                <SheetSection
                  title="Evaluation"
                  icon={<BarChart3 className="w-4 h-4" aria-hidden="true" />}
                  options={evalOptions}
                  value={draft.evaluation}
                  onChange={(v) => setDraft((d) => ({ ...d, evaluation: v }))}
                />
                <div className="rounded-xl border border-slate-700 bg-slate-900 overflow-hidden">
                  <div className="flex items-center justify-between gap-2 p-3 border-b border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-300">
                        <Clock className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-white">Years</p>
                        <p className="text-[11px] text-slate-400">
                          {draft.years.length} of {yearCounts.length} selected
                        </p>
                      </div>
                    </div>
                    <button
                      className="rounded-md bg-blue-500/10 border border-blue-500/30 px-2.5 py-1 text-[11px] font-semibold text-blue-300 hover:bg-blue-500/20 transition"
                      onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          years:
                            d.years.length === yearCounts.length
                              ? []
                              : yearCounts.map(([y]) => y),
                        }))
                      }
                    >
                      Select all
                    </button>
                  </div>
                  <div className="p-3 space-y-2">
                    {yearCounts.map(([year, count]) => (
                      <label
                        key={year}
                        className="flex items-center gap-2.5 rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 cursor-pointer hover:border-slate-600 transition"
                      >
                        <input
                          type="checkbox"
                          checked={draft.years.includes(year)}
                          onChange={() =>
                            setDraft((d) => ({
                              ...d,
                              years: d.years.includes(year)
                                ? d.years.filter((v) => v !== year)
                                : [...d.years, year],
                            }))
                          }
                          className="h-4 w-4 rounded border-slate-600 bg-slate-800 accent-blue-500"
                        />
                        <span className="flex-1 text-xs font-bold text-slate-200">
                          {year}
                        </span>
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
                          {count}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <div className="px-3 py-2.5 border-t border-slate-800 flex items-center gap-2">
                <button
                  onClick={() => setDraft(EMPTY_FILTERS)}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-semibold text-slate-300 hover:border-slate-600 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset
                </button>
                <button
                  onClick={() => {
                    setApplied(draft);
                    setSheetOpen(false);
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Apply Filters
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ----------------------------------- practice session sheet */}
      <AnimatePresence>
        {sessionOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
            role="dialog"
            aria-modal="true"
            aria-label="Configure your session"
          >
            <button
              tabIndex={-1}
              aria-label="Close session configure"
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm cursor-default"
              onClick={() => setSessionOpen(false)}
            />
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="relative w-full max-w-lg max-h-[88vh] overflow-y-auto custom-scrollbar rounded-t-2xl sm:rounded-2xl border border-slate-700 bg-slate-900"
            >
              <div className="sticky top-0 z-10 flex items-center gap-3 px-3 py-2.5 border-b border-slate-800 bg-slate-900">
                <button
                  onClick={() => setSessionOpen(false)}
                  className="p-2 rounded-lg text-slate-400 hover:text-white transition"
                  title="Close"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-white truncate">
                    {chapter}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Configure your session
                  </p>
                </div>
                <span className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300">
                  Practice Mode
                </span>
              </div>
              <div className="p-3 space-y-3">
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-sm font-bold text-white">
                    <ArrowDown
                      className="w-4 h-4 text-blue-400"
                      aria-hidden="true"
                    />
                    Question Order
                  </p>
                  {(
                    [
                      ['new', 'Newest first', 'New → Old', CheckCircle2],
                      ['old', 'Oldest first', 'Old → New', ArrowDown],
                      ['random', 'Random', 'Shuffle questions', Shuffle],
                    ] as const
                  ).map(([v, title, sub, Icon]) => (
                    <button
                      key={v}
                      onClick={() => setOrder(v)}
                      className={radioCard(order === v)}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          order === v
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block text-sm font-bold text-slate-100">
                          {title}
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          {sub}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
                {hasSession && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-sm font-bold text-white">
                        <RotateCcw
                          className="w-4 h-4 text-blue-400"
                          aria-hidden="true"
                        />
                        Continue or Restart?
                      </p>
                      <span className="rounded-md border border-blue-500/40 bg-blue-500/10 px-2 py-0.5 text-[10px] font-semibold text-blue-300">
                        Previous session found
                      </span>
                    </div>
                    {(
                      [
                        [
                          'resume',
                          'Resume',
                          'Keep your progress, answers',
                          'Recommended',
                        ],
                        [
                          'dont',
                          "Don't Restore",
                          'Keep history, start fresh session',
                          '',
                        ],
                        [
                          'fresh',
                          'Start Fresh',
                          'Clear all data & begin with a clean slate',
                          'Will clear data',
                        ],
                      ] as const
                    ).map(([v, title, sub, badge]) => (
                      <button
                        key={v}
                        onClick={() => setSessionMode(v)}
                        className={radioCard(sessionMode === v)}
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                            sessionMode === v
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          <CheckCircle2
                            className="w-4 h-4"
                            aria-hidden="true"
                          />
                        </span>
                        <span className="flex-1">
                          <span className="flex items-center gap-2 text-sm font-bold text-slate-100">
                            {title}
                            {badge && (
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                  badge === 'Recommended'
                                    ? 'bg-emerald-500/10 border border-emerald-500/40 text-emerald-300'
                                    : 'bg-amber-500/10 border border-amber-500/40 text-amber-300'
                                }`}
                              >
                                {badge}
                              </span>
                            )}
                          </span>
                          <span className="block text-[11px] text-slate-400">
                            {sub}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                {sessionMode === 'fresh' && (
                  <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-300">
                    Start Fresh progress reset karega is chapter ka recorded
                    progress (correct/wrong/time) — history delete nahi hoti,
                    sirf naye sire se count hota hai.
                  </p>
                )}
              </div>
              <div className="sticky bottom-0 px-3 py-2.5 border-t border-slate-800 bg-slate-900">
                <button
                  onClick={confirmSession}
                  disabled={!ordered.length}
                  className="w-full flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-bold text-white hover:bg-blue-500 disabled:opacity-40 transition"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  {hasSession && sessionMode === 'resume'
                    ? 'Resume Practice Session'
                    : 'Start Practice Session'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
