import React, { useMemo, useState } from 'react';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Chip, ChipChoice } from '../ui/Chip';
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
import { RichText } from '../../utils/mathRenderer';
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

/**
 * Template vocabulary for this screen. The chapter page owns 37 controls; a
 * local adapter maps the old primitive API onto the Gradebook classes so every
 * one of them lands on `.btn` / `.seg-btn` without touching its behaviour.
 */
type ChapterButtonProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type'> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  stateful?: boolean;
  align?: 'left' | 'center';
  wrap?: boolean;
  loading?: boolean;
};

const Btn: React.FC<ChapterButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  fullWidth,
  stateful: _stateful,
  align: _align,
  wrap: _wrap,
  loading: _loading,
  className,
  children,
  ...rest
}) => (
  <button
    type="button"
    className={[
      'btn',
      variant === 'primary'
        ? 'btn-primary'
        : variant === 'ghost'
          ? 'btn-quiet'
          : variant === 'danger'
            ? 'btn-danger-text'
            : 'btn-outline',
      size === 'sm' ? 'btn-sm' : '',
      fullWidth ? 'w-full' : '',
      className ?? '',
    ]
      .filter(Boolean)
      .join(' ')}
    {...rest}
  >
    {children}
  </button>
);

const Tag: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }
> = ({ selected, className, children, ...rest }) => (
  <button
    type="button"
    aria-pressed={selected}
    className={`seg-btn ${className ?? ''}`}
    {...rest}
  >
    {children}
  </button>
);

type ChapterTab =
  | 'all'
  | 'mistakes'
  | 'topics'
  | 'mustdo'
  | 'analytics'
  | 'more';
type Order = 'new' | 'old' | 'random';

const tile =
  'rounded-lg border p-2 flex items-center gap-2';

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
        : q.questionType === 'multi_correct'
          ? 'MCQ Multiple Correct'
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
  // Auto-expand every year section the FIRST time this chapter renders with
  // real questions, so students don't land on an "empty looking" list. After
  // that, their manual open/collapse choices win — so clicking through years
  // doesn't snap open again.
  const autoOpened = React.useRef(false);
  React.useEffect(() => {
    if (autoOpened.current) return;
    if (byYear.length === 0) return;
    setOpenYears(byYear.map(([year]) => year));
    autoOpened.current = true;
  }, [byYear]);
  const allYearsOpen = byYear.length > 0 && byYear.every(([year]) => openYears.includes(year));
  const toggleAllYears = () => {
    setOpenYears(allYearsOpen ? [] : byYear.map(([year]) => year));
  };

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

  // Send the FULL set the student asked for. startPractice now allows up to
  // 1,000 questions — enough for any JEE Main chapter/year/topic — instead of
  // silently slicing to 200, which is why large chapters looked "half-empty"
  // inside the CBT even though the PYQ list had more rows.
  const runTest = (qs: Question[], label: string) => {
    if (!qs.length) return;
    startPractice(
      qs,
      label,
      Math.max(10, Math.min(qs.length * 2, 360)),
    );
  };
  const runPractice = (qs: Question[], label: string) => {
    if (!qs.length) return;
    startPractice(qs, label);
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
      <Btn variant="secondary" aria-haspopup="menu" aria-expanded={openDrop === id} onClick={() => setOpenDrop(openDrop === id ? '' : id)}>
        {icon}
        {label}
        {value.length > 0 && (
          <span className="rounded bg-[var(--brand-soft)] px-1 text-xs font-bold text-[var(--brand-ink)]">
            {value.length}
          </span>
        )}
        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
      </Btn>
      <AnimatePresence>
        {openDrop === id && (
          <>
            <Btn variant="ghost"
              data-structural=""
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
              className="inset-panel absolute left-0 z-30 mt-1 w-52 p-1 shadow-lg"
            >
              {options.map(([label, count]) => (
                <Tag className="w-full justify-start" key={label} role="menuitemcheckbox" aria-checked={value.includes(label)} onClick={() =>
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
                  }>
                  <span
                    className={`h-3.5 w-3.5 rounded-full border ${
                      value.includes(label)
                        ? 'bg-[var(--brand-fill)] border-[var(--brand-fill)]'
                        : 'border-[var(--line-2)]'
                    }`}
                  />
                  <span className="flex-1 text-left">{label} ({count})</span>
                </Tag>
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
    <div className="inset-panel overflow-hidden">
      <div className="flex items-center justify-between gap-2 p-3 border-b border-[var(--line-soft)]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-soft)] border border-[var(--line)] text-[var(--brand-ink)]">
            {icon}
          </span>
          <div>
            <p className="text-sm font-bold text-[var(--ink)]">{title}</p>
            <p className="text-xs text-[var(--muted)]">
              {value.length} of {options.length} selected
            </p>
          </div>
        </div>
        <Btn variant="secondary" onClick={() =>
            onChange(
              value.length === options.length
                ? []
                : options.map(([l]) => l),
            )
          }>
          Select all
        </Btn>
      </div>
      <div className="p-3 space-y-2">
        {options.map(([label, count]) => (
          <label
            key={label}
            className="flex items-center gap-2.5 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 cursor-pointer hover:border-[var(--line-2)] transition"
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
              className="h-4 w-4 rounded border-[var(--line-2)] bg-[var(--surface-2)] accent-[var(--brand-fill)]"
            />
            <span className="flex-1 text-xs font-medium text-[var(--ink-2)]">
              {label}
            </span>
            <span className="rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--muted)]">
              {count}
            </span>
          </label>
        ))}
        {options.length === 0 && (
          <p className="text-xs text-[var(--muted)]">Nothing in this bucket yet.</p>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <section className="page-head">
        <div className="page-head-text">
          <p className="eyebrow">{subject} · Previous Year Questions</p>
          <h1 className="page-title">{chapter}</h1>
          <p className="lede flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="flex items-center gap-1.5">
              <Target className="ic" aria-hidden="true" />
              {questions.length} questions
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="ic" aria-hidden="true" />
              {yearCounts.length} years
            </span>
          </p>
        </div>
        <div className="page-head-actions">
          <button type="button" className="btn btn-outline" onClick={onBack}>
            <ArrowLeft className="ic" aria-hidden="true" />
            {subject} chapters
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => runTest(ordered, `${chapter} · test`)}
            disabled={!ordered.length}
          >
            <FileText className="ic" aria-hidden="true" /> Take Test
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setSessionMode(hasSession ? 'resume' : 'dont');
              setSessionOpen(true);
            }}
            disabled={!ordered.length}
          >
            <PlayCircle className="ic" aria-hidden="true" />
            {hasSession ? 'Resume Practice Session' : 'Start Practice Session'}
          </button>
        </div>
      </section>

      {/* section tabs */}
      <div
        role="tablist"
        aria-label={`${chapter} sections`}
        className="seg seg-sm w-fit max-w-full overflow-x-auto custom-scrollbar"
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
          <Tag key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {label}
          </Tag>
        ))}
      </div>

      {/* chapter material + progress summary */}
      <section className="card-desk space-y-3" aria-label="Chapter progress">
        <ChapterLibraryStrip subject={subject} chapter={chapter} />

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--brand-ink)]">
              Your Progress
              <span
                className="hidden sm:block h-px w-14 bg-[var(--surface-3)]"
                aria-hidden="true"
              />
            </p>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <div className="seg seg-sm overflow-x-auto custom-scrollbar">
            {(
              [
                ['all', 'All years'],
                [3, 'Last 3 years'],
                [5, 'Last 5 years'],
                [10, 'Last 10 years'],
              ] as const
            ).map(([v, label]) => (
              <Tag selected={range === v} key={label} onClick={() => setRange(v)} aria-pressed={range === v}>
                {label}
              </Tag>
              ))}
              </div>
              <Btn variant="ghost" onClick={() =>
                  put('reset', scope, { at: new Date().toISOString() })
                }>
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset Progress
              </Btn>
            </div>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            <div className={`${tile} bg-[var(--ok-soft)] border-[var(--brand)]`}>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--ok-soft)] text-[var(--brand-ink)]">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--brand-ink)]">
                  Correct
                </p>
                <p className="text-base font-black text-[var(--brand-ink)]">
                  {correct}
                </p>
              </div>
            </div>
            <div className={`${tile} bg-[var(--accent-soft)] border-[var(--danger)]`}>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--danger-ink)]">
                <XCircle className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--danger-ink)]">
                  Wrong
                </p>
                <p className="text-base font-black text-[var(--danger-ink)]">{wrong}</p>
              </div>
            </div>
            <div className={`${tile} bg-[var(--brand-soft)] border-[var(--line)]`}>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand-ink)]">
                <Target className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--brand-ink)]">
                  Accuracy
                </p>
                <p className="text-base font-black text-[var(--brand-ink)]">
                  {accuracy === null ? '—' : `${accuracy}%`}
                </p>
              </div>
            </div>
            <div className={`${tile} bg-[var(--surface-2)] border-[var(--line)]`}>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-3)] text-[var(--ink-2)]">
                <Clock className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-2)]">
                  Time Spent
                </p>
                <p className="text-base font-black text-[var(--ink)]">
                  {formatDuration(spent)}
                </p>
              </div>
            </div>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[var(--surface-2)] overflow-hidden flex">
            <div
              className="h-full bg-[var(--brand-fill)]"
              style={{
                width: `${questions.length ? (correct / questions.length) * 100 : 0}%`,
              }}
            />
            <div
              className="h-full bg-[var(--accent-fill)]"
              style={{
                width: `${questions.length ? (wrong / questions.length) * 100 : 0}%`,
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
            <span>{questions.length} Questions</span>
            <span className="text-[var(--brand-ink)]">● {attempted} Attempted</span>
            <span>● {questions.length - attempted} Unattempted</span>
            <span className="ml-auto">
              Covers {yearCounts[yearCounts.length - 1]?.[0] ?? '—'} –{' '}
              {yearCounts[0]?.[0] ?? '—'}
            </span>
          </div>
        </div>
      </section>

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
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--brand-ink)] mr-auto">
                  Questions by Year
                </p>
                {byYear.length > 0 && (
                  <Btn
                    variant="secondary"
                    onClick={toggleAllYears}
                    aria-label={allYearsOpen ? 'Collapse all years' : 'Expand all years'}
                    title={allYearsOpen ? 'Hide every year’s questions' : 'Show every year’s questions'}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${allYearsOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                    {allYearsOpen ? 'Collapse all' : `Expand all (${byYear.length} years)`}
                  </Btn>
                )}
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
                <Btn variant="secondary" onClick={() => {
                    setDraft(applied);
                    setSheetOpen(true);
                  }}>
                  <Filter className="w-3.5 h-3.5" aria-hidden="true" />
                  All Filters
                </Btn>
              </div>
              {byYear.map(([year, qs]) => (
                <div
                  key={year}
                  className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] overflow-hidden"
                >
                  <Btn variant="secondary" className="w-full justify-between" onClick={() =>
                      setOpenYears((y) =>
                        y.includes(year)
                          ? y.filter((v) => v !== year)
                          : [...y, year],
                      )
                    } aria-expanded={openYears.includes(year)}>
                    <span className="text-sm font-bold text-[var(--ink)]">
                      {year}
                    </span>
                    <span className="flex items-center gap-2 text-xs text-[var(--muted)]">
                      {qs.length} Qs
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${
                          openYears.includes(year) ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </span>
                  </Btn>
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
                <div className="p-6 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] text-center text-sm text-[var(--muted)]">
                  No questions match these filters — clear them from All
                  Filters.
                </div>
              )}
            </>
          )}

          {tab === 'mistakes' &&
            (mistakes.length === 0 ? (
              <div className="p-6 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] text-center space-y-2">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--ok-soft)] border border-[var(--brand)]">
                  <Trophy
                    className="w-5 h-5 text-[var(--brand-ink)]"
                    aria-hidden="true"
                  />
                </span>
                <p className="text-sm font-bold text-[var(--ink)]">
                  No mistake questions
                </p>
                <p className="text-xs text-[var(--muted)]">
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
              <div className="p-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--brand-ink)]">
                  Topics <span className="text-[var(--muted)]">{topicRows.length}</span>
                </p>
                <input
                  type="text"
                  aria-label="Search topics"
                  placeholder="Search topics…"
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--surface-2)] border border-[var(--line)] text-xs text-[var(--ink)] placeholder-[var(--muted)] focus:outline-none focus:border-[var(--brand-fill)]"
                />
                {topicRows.map((t) => {
                  const active = activeTopic?.name === t.name;
                  const acc = t.attempted
                    ? Math.round((t.correct / t.attempted) * 100)
                    : null;
                  return (
                    <Tag selected={active} className="w-full justify-start" key={t.name} onClick={() => setSelectedTopic(t.name)}>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-sm font-bold truncate ${
                            active ? 'text-[var(--brand-ink)]' : 'text-[var(--ink)]'
                          }`}
                        >
                          {t.name}
                        </span>
                        <span className="rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--ink-2)] shrink-0">
                          {t.qs.length}
                        </span>
                      </div>
                      <div className="mt-2 h-1 w-full rounded-full bg-[var(--surface-2)] overflow-hidden flex">
                        <div
                          className="h-full bg-[var(--brand-fill)]"
                          style={{
                            width: `${(t.correct / t.qs.length) * 100}%`,
                          }}
                        />
                        <div
                          className="h-full bg-[var(--accent-fill)]"
                          style={{ width: `${(t.wrong / t.qs.length) * 100}%` }}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs">
                        <span className="text-[var(--muted)]">
                          {t.attempted === 0
                            ? 'Not started yet'
                            : `${t.attempted} of ${t.qs.length} attempted`}
                        </span>
                        {acc !== null && (
                          <span
                            className={`font-bold ${
                              acc >= 70
                                ? 'text-[var(--brand-ink)]'
                                : acc >= 40
                                  ? 'text-[var(--warn-ink)]'
                                  : 'text-[var(--danger-ink)]'
                            }`}
                          >
                            {acc}%
                          </span>
                        )}
                      </div>
                    </Tag>
                  );
                })}
              </div>
              {activeTopic && (
                <div className="p-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] space-y-3">
                  <h2 className="text-sm font-bold text-[var(--ink)]">
                    {activeTopic.name}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-md bg-[var(--surface-2)] border border-[var(--line)] px-2 py-0.5 text-xs text-[var(--ink-2)]">
                    <Target className="w-3 h-3" aria-hidden="true" />
                    {activeTopic.qs.length} questions
                  </span>
                  <p className="text-xs text-[var(--muted)]">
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
                    <Btn variant="primary" onClick={() =>
                        runTest(activeTopic.qs, `${activeTopic.name} · test`)
                      }>
                      Take Test
                    </Btn>
                    <Btn variant="secondary" onClick={() =>
                        runPractice(
                          activeTopic.qs,
                          `${activeTopic.name} · practice`,
                        )
                      }>
                      Practice
                    </Btn>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'mustdo' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--brand-ink)]">
                  Must Do Qs{' '}
                  <span className="text-[var(--muted)]">
                    {mustDoSets.length} sets
                  </span>
                </p>
                {mustDoSets.length === 0 && (
                  <p className="text-xs text-[var(--muted)]">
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
                    <Tag selected={active} className="w-full justify-start" key={year} onClick={() => setSelectedSet(year)}>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-sm font-bold truncate ${
                            active ? 'text-[var(--brand-ink)]' : 'text-[var(--ink)]'
                          }`}
                        >
                          {year} Important Questions
                        </span>
                        <span className="rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--ink-2)] shrink-0">
                          {qs.length}
                        </span>
                      </div>
                      <div className="mt-2 h-1 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
                        <div
                          className={`h-full ${
                            (acc ?? 0) >= 70
                              ? 'bg-[var(--brand-fill)]'
                              : (acc ?? 0) > 0
                                ? 'bg-[var(--accent-fill)]'
                                : 'bg-[var(--surface-3)]'
                          }`}
                          style={{ width: `${acc ?? 0}%` }}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs">
                        <span className="text-[var(--muted)]">
                          {c + w === 0
                            ? 'Not started yet'
                            : `${c + w} of ${qs.length} attempted`}
                        </span>
                        {acc !== null && (
                          <span
                            className={`font-bold ${
                              acc >= 70
                                ? 'text-[var(--brand-ink)]'
                                : 'text-[var(--danger-ink)]'
                            }`}
                          >
                            {acc}%
                          </span>
                        )}
                      </div>
                    </Tag>
                  );
                })}
              </div>
              {activeSet && (
                <div className="p-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] space-y-3">
                  <h2 className="text-sm font-bold text-[var(--ink)]">
                    {activeSet[0]} Important Questions
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-md bg-[var(--surface-2)] border border-[var(--line)] px-2 py-0.5 text-xs text-[var(--ink-2)]">
                    <Target className="w-3 h-3" aria-hidden="true" />
                    {activeSet[1].length} questions
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Btn variant="primary" onClick={() =>
                        runTest(activeSet[1], `${activeSet[0]} must-do · test`)
                      }>
                      Take Test
                    </Btn>
                    <Btn variant="secondary" onClick={() =>
                        runPractice(
                          activeSet[1],
                          `${activeSet[0]} must-do · practice`,
                        )
                      }>
                      Practice
                    </Btn>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'analytics' && (
            <div className="p-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--brand-soft)] border border-[var(--line)] text-[var(--brand-ink)]">
                  <BarChart3 className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[var(--ink)]">
                    Question Analytics
                  </h2>
                  <p className="text-xs text-[var(--muted)]">
                    How your practice on this has gone over time
                  </p>
                </div>
              </div>
              <div className="seg seg-sm w-fit">
                {(['daily', 'weekly', 'monthly'] as const).map((m) => (
                  <Tag selected={seriesMode === m} key={m} onClick={() => setSeriesMode(m)} aria-pressed={seriesMode === m}>
                    {m}
                  </Tag>
                ))}
              </div>
              {seriesEmpty ? (
                <div className="py-10 text-center space-y-2">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--surface-2)]">
                    <BarChart3
                      className="w-5 h-5 text-[var(--brand-ink)]"
                      aria-hidden="true"
                    />
                  </span>
                  <p className="text-sm font-bold text-[var(--ink)]">
                    No analytics yet
                  </p>
                  <p className="text-xs text-[var(--muted)] max-w-xs mx-auto">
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
              <div className="p-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--brand-ink)]">
                  More
                </p>
                <Tag selected={moreRow === 'bookmarks'} className="w-full justify-start" onClick={() => setMoreRow('bookmarks')}>
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--brand-ink)]">
                    <Bookmark className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold text-[var(--ink)]">
                      Bookmarked Questions
                    </span>
                    <span className="block text-xs text-[var(--muted)]">
                      Saved from this chapter
                    </span>
                  </span>
                  <span className="rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--ink-2)]">
                    {bookmarkedQs.length}
                  </span>
                </Tag>
                <Tag selected={moreRow === 'notes'} className="w-full justify-start" onClick={() => setMoreRow('notes')}>
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--ink-2)]">
                    <StickyNote className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold text-[var(--ink)]">
                      Special Notes
                    </span>
                    <span className="block text-xs text-[var(--muted)]">
                      {noteRows.length === 0
                        ? "No notes on this chapter's questions yet"
                        : `${noteRows.length} saved`}
                    </span>
                  </span>
                  <span className="rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--ink-2)]">
                    {noteRows.length}
                  </span>
                </Tag>
                <Tag selected={moreRow === 'stats'} className="w-full justify-start" onClick={() => setMoreRow('stats')}>
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--ink-2)]">
                    <BarChart3 className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold text-[var(--ink)]">
                      Statistics
                    </span>
                    <span className="block text-xs text-[var(--muted)]">
                      {yearCounts[0]?.[0]}: {yearCounts[0]?.[1] ?? 0} Qs
                    </span>
                  </span>
                  <span className="rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--ink-2)]">
                    {questions.length}
                  </span>
                </Tag>
              </div>

              {moreRow === 'bookmarks' && (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] flex flex-wrap items-center gap-2">
                    <Bookmark
                      className="w-4 h-4 text-[var(--brand-ink)]"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-bold text-[var(--ink)]">
                      Bookmarked
                    </span>
                    <span className="rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--ink-2)]">
                      {bookmarkedQs.length} questions
                    </span>
                    <Btn variant="secondary" className="ml-auto" onClick={() =>
                        runPractice(bookmarkedQs, `${chapter} · bookmarks`)
                      } disabled={!bookmarkedQs.length}>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      Practice all
                    </Btn>
                  </div>
                  {bookmarkedQs.length === 0 && (
                    <p className="text-xs text-[var(--muted)] p-3">
                      Bookmark questions from any tab and they will collect
                      here.
                    </p>
                  )}
                  {bookmarkedQs.map((q, i) => (
                    <div
                      key={q.id}
                      className="p-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] space-y-2"
                    >
                      <div className="flex items-start gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-2)] text-xs font-bold text-[var(--brand-ink)]">
                          {i + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[var(--ink)] truncate">
                            {q.examType} {q.year} · {q.shiftOrSet || 'Main'}
                          </p>
                          <p className="text-xs text-[var(--muted)]">
                            {q.chapter} · {q.subject}
                          </p>
                        </div>
                        <Tag selected={openBookmarks.includes(q.id)} onClick={() =>
                            setOpenBookmarks((b) =>
                              b.includes(q.id)
                                ? b.filter((v) => v !== q.id)
                                : [...b, q.id],
                            )
                          }>
                          {openBookmarks.includes(q.id) ? 'Close' : 'Open'}
                          <ChevronRight
                            className="w-3 h-3"
                            aria-hidden="true"
                          />
                        </Tag>
                      </div>
                      <div className="text-xs text-[var(--muted)] line-clamp-3 max-h-24 overflow-hidden bg-[var(--surface-2)] border border-[var(--line-soft)] rounded-lg p-2.5">
                        <RichText text={q.questionText} />
                      </div>
                      {openBookmarks.includes(q.id) && (
                        <QuestionCard q={q} index={i + 1} />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {moreRow === 'notes' && (
                <div className="p-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] space-y-3">
                  <p className="text-sm font-bold text-[var(--ink)]">Special Notes</p>
                  {noteRows.map((r) => {
                    const qid = r.id.split(':').pop() || '';
                    const q = questions.find((x) => x.id === qid);
                    return (
                      <div
                        key={r.id}
                        className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-3 space-y-2"
                      >
                        <div className="text-xs font-semibold text-[var(--ink-2)] line-clamp-2 max-h-16 overflow-hidden">
                          {q ? <RichText text={q.questionText} /> : qid}
                        </div>
                        <textarea
                          aria-label="Note text"
                          className="form-control form-control-sm w-full text-xs focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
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
                          <Btn variant="primary" onClick={() =>
                              put('note', qid, {
                                text: noteDrafts[qid] ?? '',
                                at: new Date().toISOString(),
                              })
                            }>
                            Save note
                          </Btn>
                          <Btn variant="secondary" onClick={() =>
                              put('note', qid, { deleted: true })
                            }>
                            Delete
                          </Btn>
                        </div>
                      </div>
                    );
                  })}
                  <div className="space-y-2">
                    <label className="text-xs text-[var(--muted)]">
                      Add a note on a question
                      <select
                        className="form-control mt-1 w-full text-sm focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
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
                              {q.year} · {q.questionText.replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1').slice(0, 60)}
                            </option>
                          ))}
                      </select>
                    </label>
                  </div>
                </div>
              )}

              {moreRow === 'stats' && (
                <div className="p-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface)] space-y-3">
                  <p className="text-sm font-bold text-[var(--ink)]">Statistics</p>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1 text-[var(--ink-2)]">
                      {questions.length} Qs
                    </span>
                    <span className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1 text-[var(--ink-2)]">
                      {attempted} attempted
                    </span>
                    <span className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1 text-[var(--ink-2)]">
                      Accuracy: {accuracy === null ? '—' : `${accuracy}%`}
                    </span>
                    <span className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1 text-[var(--ink-2)]">
                      {formatDuration(spent)}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {yearCounts.map(([year, count]) => (
                      <div
                        key={year}
                        className="flex items-center gap-2 text-xs text-[var(--muted)]"
                      >
                        <span className="w-10 font-mono">{year}</span>
                        <div className="h-2 flex-1 rounded-full bg-[var(--surface-2)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--brand-fill)]"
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
            <Btn variant="ghost"
              data-structural=""
              tabIndex={-1}
              aria-label="Close filters"
              className="absolute inset-0 bg-[rgba(20,30,26,0.55)] backdrop-blur-sm cursor-default"
              onClick={() => setSheetOpen(false)}
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative ml-auto w-full max-w-md h-full bg-[var(--surface-2)] border-l border-[var(--line)] flex flex-col"
            >
              <div className="flex items-center gap-3 px-3 py-2.5 border-b border-[var(--line-soft)]">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-fill)] text-[var(--on-brand)]">
                  <Filter className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="flex-1">
                  <p className="text-sm font-bold text-[var(--ink)]">Filters</p>
                  <p className="text-xs text-[var(--muted)]">
                    Customize your questions
                  </p>
                </div>
                <Btn variant="ghost" aria-label="Close filters" onClick={() => setSheetOpen(false)} title="Close">
                  <X className="w-4 h-4" aria-hidden="true" />
                </Btn>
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
                <div className="inset-panel overflow-hidden">
                  <div className="flex items-center justify-between gap-2 p-3 border-b border-[var(--line-soft)]">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-soft)] border border-[var(--line)] text-[var(--brand-ink)]">
                        <Clock className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-[var(--ink)]">Years</p>
                        <p className="text-xs text-[var(--muted)]">
                          {draft.years.length} of {yearCounts.length} selected
                        </p>
                      </div>
                    </div>
                    <Btn variant="secondary" onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          years:
                            d.years.length === yearCounts.length
                              ? []
                              : yearCounts.map(([y]) => y),
                        }))
                      }>
                      Select all
                    </Btn>
                  </div>
                  <div className="p-3 space-y-2">
                    {yearCounts.map(([year, count]) => (
                      <label
                        key={year}
                        className="flex items-center gap-2.5 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 cursor-pointer hover:border-[var(--line-2)] transition"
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
                          className="h-4 w-4 rounded border-[var(--line-2)] bg-[var(--surface-2)] accent-[var(--brand-fill)]"
                        />
                        <span className="flex-1 text-xs font-bold text-[var(--ink-2)]">
                          {year}
                        </span>
                        <span className="rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--muted)]">
                          {count}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <div className="px-3 py-2.5 border-t border-[var(--line-soft)] flex items-center gap-2">
                <Btn variant="secondary" className="flex-1" onClick={() => setDraft(EMPTY_FILTERS)}>
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset
                </Btn>
                <Btn variant="primary" className="flex-1" onClick={() => {
                    setApplied(draft);
                    setSheetOpen(false);
                  }}>
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Apply Filters
                </Btn>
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
            <Btn variant="ghost"
              data-structural=""
              tabIndex={-1}
              aria-label="Close session configure"
              className="absolute inset-0 bg-[rgba(20,30,26,0.55)] backdrop-blur-sm cursor-default"
              onClick={() => setSessionOpen(false)}
            />
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="relative w-full max-w-lg max-h-[88vh] overflow-y-auto custom-scrollbar rounded-t-2xl sm:rounded-2xl card-desk"
            >
              <div className="sticky top-0 z-10 flex items-center gap-3 px-3 py-2.5 border-b border-[var(--line-soft)] bg-[var(--surface)]">
                <Btn variant="ghost" aria-label="Close session settings" onClick={() => setSessionOpen(false)} title="Close">
                  <X className="w-4 h-4" aria-hidden="true" />
                </Btn>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[var(--ink)] truncate">
                    {chapter}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    Configure your session
                  </p>
                </div>
                <span className="rounded-lg border border-[var(--warn-ink)] bg-[var(--warn-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--warn-ink)]">
                  Practice Mode
                </span>
              </div>
              <div className="p-3 space-y-3">
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-sm font-bold text-[var(--ink)]">
                    <ArrowDown
                      className="w-4 h-4 text-[var(--brand-ink)]"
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
                    <Tag selected={order === v} className="w-full justify-start" key={v} onClick={() => setOrder(v)}>
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          order === v
                            ? 'bg-[var(--brand-fill)] text-[var(--on-brand)]'
                            : 'bg-[var(--surface-2)] text-[var(--muted)]'
                        }`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block text-sm font-bold text-[var(--ink)]">
                          {title}
                        </span>
                        <span className="block text-xs text-[var(--muted)]">
                          {sub}
                        </span>
                      </span>
                    </Tag>
                  ))}
                </div>
                {hasSession && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-sm font-bold text-[var(--ink)]">
                        <RotateCcw
                          className="w-4 h-4 text-[var(--brand-ink)]"
                          aria-hidden="true"
                        />
                        Continue or Restart?
                      </p>
                      <span className="rounded-md border border-[var(--brand-fill)] bg-[var(--brand-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--brand-ink)]">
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
                      <Tag selected={sessionMode === v} className="w-full justify-start" key={v} onClick={() => setSessionMode(v)}>
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                            sessionMode === v
                              ? 'bg-[var(--brand-fill)] text-[var(--on-brand)]'
                              : 'bg-[var(--surface-2)] text-[var(--muted)]'
                          }`}
                        >
                          <CheckCircle2
                            className="w-4 h-4"
                            aria-hidden="true"
                          />
                        </span>
                        <span className="flex-1">
                          <span className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
                            {title}
                            {badge && (
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${
                                  badge === 'Recommended'
                                    ? 'bg-[var(--ok-soft)] border border-[var(--brand)] text-[var(--brand-ink)]'
                                    : 'bg-[var(--warn-soft)] border border-[var(--warn-ink)] text-[var(--warn-ink)]'
                                }`}
                              >
                                {badge}
                              </span>
                            )}
                          </span>
                          <span className="block text-xs text-[var(--muted)]">
                            {sub}
                          </span>
                        </span>
                      </Tag>
                    ))}
                  </div>
                )}
                {sessionMode === 'fresh' && (
                  <p className="rounded-lg border border-[var(--warn-ink)] bg-[var(--warn-soft)] px-3 py-2 text-xs text-[var(--warn-ink)]">
                    Start Fresh progress reset karega is chapter ka recorded
                    progress (correct/wrong/time) — history delete nahi hoti,
                    sirf naye sire se count hota hai.
                  </p>
                )}
              </div>
              <div className="sticky bottom-0 px-3 py-2.5 border-t border-[var(--line-soft)] bg-[var(--surface)]">
                <Btn variant="primary" fullWidth onClick={confirmSession} disabled={!ordered.length}>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  {hasSession && sessionMode === 'resume'
                    ? 'Resume Practice Session'
                    : 'Start Practice Session'}
                </Btn>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
