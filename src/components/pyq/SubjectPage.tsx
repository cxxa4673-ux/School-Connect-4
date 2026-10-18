// Shared button vocabulary: five colour variants, one geometry (issue 3).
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
import {
  unitOf,
  mustDoOf,
  syllabusOf,
} from '../../lib/pyqEnrich';
import {
  scopeKey,
  resetAtFor,
  latestVerdicts,
  bucketSeries,
} from '../../lib/pyqStats';
import { StaggerList, StaggerItem } from '../ui/animations';
import { Question, SubjectName } from '../../types';
import {
  ArrowLeft,
  Search,
  List,
  Star,
  ChevronRight,
  ArrowUpDown,
  BarChart3,
} from 'lucide-react';

type SortMode =
  | 'default'
  | 'weightage-desc'
  | 'weightage-asc'
  | 'az'
  | 'za';
type Pill = 'All' | 'Out of Syllabus' | 'Syllabus Reduced';

interface ChapterRow {
  name: string;
  unit: string;
  qs: Question[];
  mustDo: number;
  correct: number;
  wrong: number;
  attempted: number;
  syllabus: 'in' | 'out' | 'reduced';
}

/** ExamGoal subject page: [Chapters | Analytics] with unit-grouped chapter
 *  cards (Topic-wise / Must Do chips, Qs count, progress bar). */
export const SubjectPage: React.FC<{
  subject: SubjectName;
  questions: Question[];
  onBack: () => void;
  onOpenChapter: (chapter: string) => void;
  /** Optional: warm a chapter's question text while the student hovers it. */
  onPrefetchChapter?: (chapter: string) => void;
}> = ({ subject, questions, onBack, onOpenChapter, onPrefetchChapter }) => {
  const { testAttempts, currentUser } = useApp();
  const { events, rows } = usePreparation();
  const [tab, setTab] = useState<'chapters' | 'analytics'>('chapters');
  const [search, setSearch] = useState('');
  const [pill, setPill] = useState<Pill>('All');
  const [sort, setSort] = useState<SortMode>('default');
  const [seriesMode, setSeriesMode] = useState<'daily' | 'weekly' | 'monthly'>(
    'weekly',
  );

  const attempts = useMemo(
    () => ownAttempts(testAttempts, currentUser.id),
    [testAttempts, currentUser.id],
  );
  const resetAt = resetAtFor(rows, scopeKey(['subject', subject]));
  const verdicts = useMemo(
    () => latestVerdicts(questions, events, attempts, resetAt),
    [questions, events, attempts, resetAt],
  );

  const chapterRows = useMemo(() => {
    const byChapter = new Map<string, Question[]>();
    for (const q of questions) {
      const list = byChapter.get(q.chapter) ?? [];
      list.push(q);
      byChapter.set(q.chapter, list);
    }
    const rowsList: ChapterRow[] = [...byChapter.entries()].map(
      ([name, qs]) => {
        let correct = 0,
          wrong = 0;
        for (const q of qs) {
          const v = verdicts.get(q.id);
          if (v) (v.correct ? correct++ : wrong++);
        }
        return {
          name,
          unit: unitOf(qs[0]),
          qs,
          mustDo: qs.filter(mustDoOf).length,
          correct,
          wrong,
          attempted: correct + wrong,
          syllabus: syllabusOf(qs[0]),
        };
      },
    );
    const filtered = rowsList.filter((r) => {
      if (search && !r.name.toLowerCase().includes(search.toLowerCase()))
        return false;
      if (pill === 'Out of Syllabus' && r.syllabus !== 'out') return false;
      if (pill === 'Syllabus Reduced' && r.syllabus !== 'reduced') return false;
      return true;
    });
    const sorters: Record<SortMode, (a: ChapterRow, b: ChapterRow) => number> = {
      default: (a, b) => a.name.localeCompare(b.name),
      'weightage-desc': (a, b) => b.qs.length - a.qs.length,
      'weightage-asc': (a, b) => a.qs.length - b.qs.length,
      az: (a, b) => a.name.localeCompare(b.name),
      za: (a, b) => b.name.localeCompare(a.name),
    };
    return filtered.sort(sorters[sort]);
  }, [questions, verdicts, search, pill, sort]);

  const units = useMemo(() => {
    const map = new Map<string, ChapterRow[]>();
    for (const r of chapterRows) {
      const list = map.get(r.unit) ?? [];
      list.push(r);
      map.set(r.unit, list);
    }
    return [...map.entries()];
  }, [chapterRows]);

  const pillCount = (p: Pill) =>
    p === 'All'
      ? chapterRows.length
      : chapterRows.filter((r) =>
          p === 'Out of Syllabus'
            ? r.syllabus === 'out'
            : r.syllabus === 'reduced',
        ).length;

  const series = useMemo(
    () => bucketSeries(questions, events, attempts, seriesMode, resetAt),
    [questions, events, attempts, seriesMode, resetAt],
  );
  const seriesEmpty = series.every((s) => s.count === 0);

  return (
    <div className="space-y-4">
      <section className="page-head">
        <div className="page-head-text">
          <p className="eyebrow">Previous Year Questions</p>
          <h1 className="page-title">{subject}</h1>
          <p className="lede">
            {pillCount(pill)} chapters · Topic-wise questions with solutions
          </p>
        </div>
        <div className="page-head-actions">
          <button type="button" className="btn btn-quiet" onClick={onBack}>
            <ArrowLeft className="ic" aria-hidden="true" />
            Subjects
          </button>
        </div>
      </section>

      <div className="seg seg-sm w-fit" role="group" aria-label={`${subject} sections`}>
        <button
          type="button"
          className="seg-btn"
          aria-pressed={tab === 'chapters'}
          onClick={() => setTab('chapters')}
        >
          Chapters
        </button>
        <button
          type="button"
          className="seg-btn"
          aria-pressed={tab === 'analytics'}
          onClick={() => setTab('analytics')}
        >
          Analytics
        </button>
      </div>

      <AnimatePresence mode="wait">
        {tab === 'chapters' ? (
          <motion.div
            key="chapters"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="space-y-3"
          >
            {/* toolbar — search, syllabus pills, sort */}
            <div className="toolbar mb-0">
              <div className="toolbar-field toolbar-grow">
                <label htmlFor={`${subject}-chapter-search`}>Search chapters</label>
                <div className="relative">
                  <Search
                    className="ic pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                    aria-hidden="true"
                  />
                  <input
                    id={`${subject}-chapter-search`}
                    type="text"
                    aria-label={`Search ${subject} chapters`}
                    placeholder="Search chapters…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="form-control pl-9"
                  />
                </div>
              </div>
              <div className="toolbar-field">
                <span className="toolbar-label">Syllabus</span>
                <div className="seg seg-sm">
                  {(['All', 'Out of Syllabus', 'Syllabus Reduced'] as const).map(
                    (p) => (
                      <button
                        type="button"
                        key={p}
                        className="seg-btn"
                        aria-pressed={pill === p}
                        onClick={() => setPill(p)}
                      >
                        {p}
                      </button>
                    ),
                  )}
                </div>
              </div>
              <div className="toolbar-field">
                <label htmlFor={`${subject}-sort`}>
                  <ArrowUpDown className="ic inline" aria-hidden="true" /> Sort
                </label>
                <select
                  id={`${subject}-sort`}
                  aria-label="Sort chapters"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortMode)}
                  className="form-control form-control-sm"
                >
                  <option value="default">Default</option>
                  <option value="weightage-desc">Weightage (High to Low)</option>
                  <option value="weightage-asc">Weightage (Low to High)</option>
                  <option value="az">Alphabetically (A to Z)</option>
                  <option value="za">Alphabetically (Z to A)</option>
                </select>
              </div>
            </div>

            {/* unit groups */}
            {units.map(([unit, list]) => (
              <section key={unit} aria-label={unit} className="space-y-2">
                <p className="card-eyebrow mb-0">{unit}</p>
                <StaggerList className="grid sm:grid-cols-2 gap-2.5">
                  {list.map((r) => (
                    <StaggerItem key={r.name} className="h-full">
                      <button
                        type="button"
                        className="class-card h-full w-full text-left"
                        onClick={() => onOpenChapter(r.name)}
                        onMouseEnter={() => onPrefetchChapter?.(r.name)}
                        onFocus={() => onPrefetchChapter?.(r.name)}
                      >
                        <span className="flex items-center gap-3">
                          <span className="min-w-0 flex-1">
                            <span className="class-name block truncate">
                              {r.name}
                            </span>
                            <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <span className="chip chip-quiet">
                                <List className="w-3 h-3" aria-hidden="true" />
                                Topic-wise Qs
                              </span>
                              {r.mustDo > 0 && (
                                <span className="chip chip-quiet">
                                  <Star
                                    className="w-3 h-3 text-[var(--brand-ink)]"
                                    aria-hidden="true"
                                  />
                                  Must Do Qs
                                </span>
                              )}
                              {r.syllabus !== 'in' && (
                                <span className="chip chip-marking">
                                  {r.syllabus === 'out'
                                    ? 'Out of Syllabus'
                                    : 'Syllabus Reduced'}
                                </span>
                              )}
                            </span>
                          </span>
                          <span className="flex items-center gap-2 shrink-0">
                            <span className="class-meta">{r.qs.length} Qs</span>
                            <ChevronRight
                              className="ic text-[var(--muted)]"
                              aria-hidden="true"
                            />
                          </span>
                        </span>
                        <span className="stat-track mt-2 flex h-1 w-full overflow-hidden rounded-full">
                          <span
                            className="stat-fill"
                            style={{
                              width: `${
                                r.qs.length ? (r.correct / r.qs.length) * 100 : 0
                              }%`,
                            }}
                          />
                          <span
                            className="h-full bg-[var(--accent-fill)]"
                            style={{
                              width: `${
                                r.qs.length ? (r.wrong / r.qs.length) * 100 : 0
                              }%`,
                            }}
                          />
                        </span>
                      </button>
                    </StaggerItem>
                  ))}
                </StaggerList>
              </section>
            ))}
            {units.length === 0 && (
              <div className="card-desk text-center gb-note">
                No chapters match this search / pill yet.
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="analytics"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="space-y-3"
          >
            <div className="card-desk space-y-3">
              <div className="card-desk-head mb-0">
                <div>
                  <p className="card-eyebrow">Practice history</p>
                  <h2 className="card-title flex items-center gap-2">
                    <BarChart3 className="ic text-[var(--brand-ink)]" aria-hidden="true" />
                    Question Analytics
                  </h2>
                </div>
                <div className="seg seg-sm">
                  {(['daily', 'weekly', 'monthly'] as const).map((m) => (
                    <button
                      type="button"
                      className="seg-btn"
                      key={m}
                      aria-pressed={seriesMode === m}
                      onClick={() => setSeriesMode(m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <p className="gb-note">
                How your practice on {subject} has gone over time.
              </p>
              {seriesEmpty ? (
                <div className="inset-panel py-10 text-center space-y-2">
                  <span className="chip chip-quiet mx-auto inline-flex h-12 w-12 items-center justify-center">
                    <BarChart3 className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <p className="font-semibold text-[var(--ink)]">
                    No analytics yet
                  </p>
                  <p className="gb-note max-w-xs mx-auto">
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
                        tick={{ fill: 'var(--muted)', fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: 'var(--muted)', fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        width={24}
                      />
                      <Tooltip
                        contentStyle={{
                          background: 'var(--surface)',
                          border: '1px solid var(--line)',
                          borderRadius: 8,
                          fontSize: 11,
                          color: 'var(--ink)',
                        }}
                        labelStyle={{ color: 'var(--ink-2)' }}
                      />
                      <Bar dataKey="count" fill="var(--brand-fill)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
