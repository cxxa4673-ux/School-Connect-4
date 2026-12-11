// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Chip, ChipChoice } from '../ui/Chip';
import React, { useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobilePillStrip, MobileInput, MobileSelect, MobileBadge, MOBILE_TONES, MobileIconButton } from '../mobile/MobileLayout';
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
  Menu,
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
  const isMobileViewport = useIsMobileViewport();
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

  return (<>{isMobileViewport && <MobileShell tone="student">
      <header className="sticky top-0 z-30 -mx-3 flex items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#020617]/95">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <MobileIconButton tone="student" ariaLabel="Open mobile menu" data-open-student-drawer=""><Menu size={18} /></MobileIconButton>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold">{subject}</h1>
            <p className={`truncate sc-text-10 ${MOBILE_TONES.student.muted}`}>Chapter-wise PYQs and analytics</p>
          </div>
        </div>
        <MobileButton variant="ghost" onClick={onBack}>Subjects</MobileButton>
      </header>
      <MobilePillStrip items={[{id:'chapters',label:'Chapters',active:tab==='chapters'},{id:'analytics',label:'Analytics',active:tab==='analytics'}]} onSelect={id=>setTab(id as 'chapters'|'analytics')} />
      {tab==='chapters' && <>
        <MobileInput aria-label="Search chapters" placeholder="Search chapters..." value={search} onChange={e=>setSearch(e.target.value)} />
        <MobilePillStrip items={(['All','Out of Syllabus','Syllabus Reduced'] as Pill[]).map(o=>({id:o,label:o,active:pill===o}))} onSelect={id=>setPill(id as Pill)} />
        <MobileSelect aria-label="Sort chapters" value={sort} onChange={e=>setSort(e.target.value as SortMode)}>
          <option value="default">Default</option><option value="weightage-desc">Weightage (High to Low)</option><option value="weightage-asc">Weightage (Low to High)</option><option value="az">Alphabetically (A to Z)</option><option value="za">Alphabetically (Z to A)</option>
        </MobileSelect>
        {units.map(([unit, list]) => (
          <section key={unit} className="space-y-2">
            <p className="sc-text-10 font-bold uppercase tracking-wider text-slate-400">{unit}</p>
            {list.map(r=>(
              <MobileCard key={r.name} tone="student" className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{r.name}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <MobileBadge tone="student">Topic-wise Qs</MobileBadge>
                      {r.mustDo>0&&<MobileBadge tone="student">Must Do Qs</MobileBadge>}
                      {r.syllabus!=='in'&&<span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 sc-text-10 text-amber-600 dark:text-amber-400">{r.syllabus==='out'?'Out of Syllabus':'Syllabus Reduced'}</span>}
                    </div>
                  </div>
                  <MobileButton variant="soft" onClick={()=>onOpenChapter(r.name)}>Open</MobileButton>
                </div>
                <div className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{r.attempted} attempted · {r.qs.length} questions</div>
              </MobileCard>
            ))}
          </section>
        ))}
      </>}
      {tab==='analytics' && <MobileCard tone="student">
        <h2 className="text-sm font-bold">{subject} Analytics</h2>
        <p className={`mt-1 sc-text-11 ${MOBILE_TONES.student.muted}`}>Attempt history across {questions.length} chapter questions. Open a chapter for detailed stats.</p>
      </MobileCard>}
    </MobileShell>}<DesktopShell className="h-full"><div className="space-y-3">
      {/* top tabs — centered like ExamGoal */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <Button variant="secondary" onClick={onBack}>
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Subjects
        </Button>
        <div
          role="tablist"
          aria-label={`${subject} sections`}
          className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-lg border border-slate-700"
        >
          <ChipChoice selected={tab === 'chapters'} className="flex-1 justify-center" role="tab" aria-selected={tab === 'chapters'} onClick={() => setTab('chapters')}>
            Chapters
          </ChipChoice>
          <ChipChoice selected={tab === 'analytics'} className="flex-1 justify-center" role="tab" aria-selected={tab === 'analytics'} onClick={() => setTab('analytics')}>
            Analytics
          </ChipChoice>
        </div>
        <span aria-hidden="true" />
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
            {/* hero — compact single-card header, School-Connect style */}
            <div className="px-3 py-2.5 rounded-xl border border-slate-800 bg-slate-900 space-y-2">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-400">
                  Previous Year Questions
                </p>
                <h1 className="text-base sm:text-lg font-black text-white">
                  {subject}
                </h1>
                <span className="ml-auto text-xs text-slate-400">
                  {pillCount(pill)} chapters
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[160px] flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    aria-label={`Search ${subject} chapters`}
                    placeholder="Search chapters…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="flex items-center gap-1 bg-slate-800/80 p-0.5 rounded-lg border border-slate-700 overflow-x-auto custom-scrollbar">
                  {(['All', 'Out of Syllabus', 'Syllabus Reduced'] as const).map(
                    (p) => (
                      <Chip selected={pill === p} key={p} onClick={() => setPill(p)} aria-pressed={pill === p}>
                        {p}
                      </Chip>
                    ),
                  )}
                </div>
                <label className="flex items-center gap-1.5 text-xs text-slate-400">
                  <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <select
                    aria-label="Sort chapters"
                    value={sort}
                    onChange={(e) => setSort(e.target.value as SortMode)}
                    className="px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 focus:outline-none focus:border-blue-500 text-xs"
                  >
                    <option value="default">Default</option>
                    <option value="weightage-desc">
                      Weightage (High to Low)
                    </option>
                    <option value="weightage-asc">
                      Weightage (Low to High)
                    </option>
                    <option value="az">Alphabetically (A to Z)</option>
                    <option value="za">Alphabetically (Z to A)</option>
                  </select>
                </label>
              </div>
            </div>

            {/* unit groups */}
            {units.map(([unit, list]) => (
              <section key={unit} aria-label={unit} className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {unit}
                </p>
                <StaggerList className="grid sm:grid-cols-2 gap-2.5">
                  {list.map((r) => (
                    <StaggerItem key={r.name} className="h-full">
                      <Button variant="secondary" align="left" wrap className="w-full h-full" onClick={() => onOpenChapter(r.name)} onMouseEnter={() => onPrefetchChapter?.(r.name)} onFocus={() => onPrefetchChapter?.(r.name)}>
                        <div className="flex items-center gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-slate-100 truncate">
                              {r.name}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <span className="flex items-center gap-1 rounded-md bg-slate-800 border border-slate-700 px-2 py-0.5 text-xs text-slate-300">
                                <List className="w-3 h-3" aria-hidden="true" />
                                Topic-wise Qs
                              </span>
                              {r.mustDo > 0 && (
                                <span className="flex items-center gap-1 rounded-md bg-slate-800 border border-slate-700 px-2 py-0.5 text-xs text-slate-300">
                                  <Star
                                    className="w-3 h-3 text-blue-400"
                                    aria-hidden="true"
                                  />
                                  Must Do Qs
                                </span>
                              )}
                              {r.syllabus !== 'in' && (
                                <span className="rounded-md bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 text-xs text-amber-300">
                                  {r.syllabus === 'out'
                                    ? 'Out of Syllabus'
                                    : 'Syllabus Reduced'}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs text-slate-400">
                              {r.qs.length} Qs
                            </span>
                            <ChevronRight
                              className="w-4 h-4 text-slate-500"
                              aria-hidden="true"
                            />
                          </div>
                        </div>
                        <div className="mt-2 h-1 w-full rounded-full bg-slate-800 overflow-hidden flex">
                          <div
                            className="h-full bg-emerald-500"
                            style={{
                              width: `${
                                r.qs.length
                                  ? (r.correct / r.qs.length) * 100
                                  : 0
                              }%`,
                            }}
                          />
                          <div
                            className="h-full bg-rose-500"
                            style={{
                              width: `${
                                r.qs.length ? (r.wrong / r.qs.length) * 100 : 0
                              }%`,
                            }}
                          />
                        </div>
                      </Button>
                    </StaggerItem>
                  ))}
                </StaggerList>
              </section>
            ))}
            {units.length === 0 && (
              <div className="p-6 rounded-xl border border-slate-800 bg-slate-900 text-center text-sm text-slate-400">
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
            <div className="p-3 rounded-xl border border-slate-800 bg-slate-900 space-y-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-400" aria-hidden="true" />
                <h2 className="text-sm font-bold text-white">
                  Question Analytics
                </h2>
              </div>
              <p className="text-xs text-slate-400">
                How your practice on {subject} has gone over time.
              </p>
              <div className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-lg border border-slate-700 w-fit">
                {(['daily', 'weekly', 'monthly'] as const).map((m) => (
                  <Chip selected={seriesMode === m} key={m} onClick={() => setSeriesMode(m)} aria-pressed={seriesMode === m}>
                    {m}
                  </Chip>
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
                      <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div></DesktopShell></>);
};
