import { usePreparation } from '../../context/PreparationContext';
import { questionStats, ownAttempts } from '../../lib/preparation';
import { field, button, secondary, PrepSyncNotice } from '../preparation/PrepUI';
import { CustomTestBuilder } from '../preparation/CustomTestBuilder';
import { TestSeriesList } from '../test-engine/TestSeriesList';
import { SubjectPage } from './SubjectPage';
import { ChapterPage } from './ChapterPage';
import { QuestionCard } from './QuestionCard';
import { mergeDemoQuestions } from '../../lib/pyqEnrich';
import {
  scopeKey,
  resetAtFor,
  latestVerdicts,
  timeSpentSeconds,
  formatDuration,
} from '../../lib/pyqStats';
import React, { useMemo, useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AnimatedCard,
  AnimatedButton,
  StaggerList,
  StaggerItem,
} from '../ui/animations';
import { useApp } from '../../context/AppContext';
import { SubjectName } from '../../types';
import {
  Search,
  BookOpen,
  CalendarDays,
  Clock,
  Atom,
  FlaskConical,
  Sigma,
  Leaf,
  Cpu,
  X,
  BarChart3,
  MoreHorizontal,
  Layers,
  ListChecks,
  Timer,
  Save,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Target,
  RotateCcw,
} from 'lucide-react';

/* ExamGoal-style PYQ home -------------------------------------------------- *
 * Levels: home (subjects/papers/stream) → subject page → chapter page.
 * Everything is painted with this app's theme tokens (slate surfaces, blue
 * primary, tinted accent chips) so the light-mode remap keeps working. */

const SUBJECTS: SubjectName[] = [
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
  'Computer Science',
];

const subjectAccent: Record<SubjectName, { chip: string; icon: React.ReactNode }> =
  {
    Physics: {
      chip: 'bg-sky-950/60 border-sky-500/30 text-sky-300',
      icon: <Atom className="w-5 h-5" aria-hidden="true" />,
    },
    Chemistry: {
      chip: 'bg-emerald-950/60 border-emerald-500/30 text-emerald-300',
      icon: <FlaskConical className="w-5 h-5" aria-hidden="true" />,
    },
    Mathematics: {
      chip: 'bg-violet-950/60 border-violet-500/30 text-violet-300',
      icon: <Sigma className="w-5 h-5" aria-hidden="true" />,
    },
    Biology: {
      chip: 'bg-rose-950/60 border-rose-500/30 text-rose-300',
      icon: <Leaf className="w-5 h-5" aria-hidden="true" />,
    },
    'Computer Science': {
      chip: 'bg-cyan-950/60 border-cyan-500/30 text-cyan-300',
      icon: <Cpu className="w-5 h-5" aria-hidden="true" />,
    },
  };

const rowPrimary =
  'shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition';
const rowGhost =
  'shrink-0 flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-blue-500 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition';
const rowAmber =
  'shrink-0 flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition';
const selectCls =
  'px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 focus:outline-none focus:border-blue-500 text-xs';
const statChip =
  'rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 font-medium text-slate-300';
const iconBtn =
  'p-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-400 hover:text-white hover:border-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition';

interface PaperEntry {
  label: string;
  shift?: string;
  count: number;
  subjects: number;
}
type Level =
  | { t: 'home' }
  | { t: 'subject'; subject: SubjectName }
  | { t: 'chapter'; subject: SubjectName; chapter: string };

const builderFeatures = [
  {
    icon: <Layers className="w-4 h-4" aria-hidden="true" />,
    title: 'Pick subjects & chapters',
    text: 'Choose exactly which subjects and chapters to include.',
  },
  {
    icon: <ListChecks className="w-4 h-4" aria-hidden="true" />,
    title: 'Choose question types',
    text: 'MCQ, numerical or a mix of your own.',
  },
  {
    icon: <Timer className="w-4 h-4" aria-hidden="true" />,
    title: 'Set your timing',
    text: 'Practise at your pace or in timed, exam-like mode.',
  },
  {
    icon: <Save className="w-4 h-4" aria-hidden="true" />,
    title: 'Save & reuse',
    text: 'Save your setup and regenerate fresh tests anytime.',
  },
];

export const PYQExplorer: React.FC = () => {
  const {
    questions,
    currentUser,
    currentExam,
    testAttempts,
  } = useApp();
  const { events, rows, put, startPractice } = usePreparation();

  /** Live bank + the labelled demo subject (never merged into an empty bank
   *  so the honest first-use empty state survives). */
  const bank = useMemo(() => mergeDemoQuestions(questions), [questions]);

  const [chapter, setChapter] = useState(''),
    [topic, setTopic] = useState('');
  const [practiceError, setPracticeError] = useState('');
  const [page, setPage] = useState(1);
  const [selectedSubject, setSelectedSubject] = useState<SubjectName | 'All'>(
    'All',
  );
  const [selectedExam, setSelectedExam] = useState<string>(currentExam);
  const [selectedYear, setSelectedYear] = useState<number | 'All'>('All');
  const [selectedShift, setSelectedShift] = useState<string>('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [tab, setTab] = useState<'subjects' | 'mocks'>('subjects');
  const [level, setLevel] = useState<Level>({ t: 'home' });
  const [menuOpen, setMenuOpen] = useState<SubjectName | null>(null);
  const [statsTarget, setStatsTarget] = useState<SubjectName | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [moreFilters, setMoreFilters] = useState(false);
  const streamRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setChapter('');
    setTopic('');
  }, [selectedExam, selectedSubject]);
  useEffect(() => {
    setPage(1);
  }, [
    selectedExam,
    selectedSubject,
    chapter,
    topic,
    searchQuery,
    selectedYear,
    selectedShift,
    selectedDifficulty,
  ]);
  const hasFilters =
    !!chapter ||
    !!topic ||
    !!searchQuery ||
    !!selectedShift ||
    selectedSubject !== 'All' ||
    selectedExam !== 'All' ||
    selectedYear !== 'All' ||
    selectedDifficulty !== 'All';
  const clearFilters = () => {
    setChapter('');
    setTopic('');
    setPage(1);
    setSearchQuery('');
    setSelectedSubject('All');
    setSelectedExam('All');
    setSelectedYear('All');
    setSelectedShift('');
    setSelectedDifficulty('All');
  };

  const scrollToStream = () => {
    streamRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };
  const openPaper = (year: number, paper: PaperEntry) => {
    setSelectedYear(year);
    setSelectedShift(paper.shift ?? '');
    setPage(1);
    scrollToStream();
  };
  const runSelectionTest = (count: number, label: string) => {
    const qs = filteredQuestions;
    if (!qs.length) return;
    try {
      startPractice(qs.slice(0, count), label);
    } catch (e) {
      setPracticeError((e as Error).message);
      scrollToStream();
    }
  };

  const attempts = useMemo(
    () => ownAttempts(testAttempts, currentUser.id),
    [testAttempts, currentUser.id],
  );

  const availableYears = useMemo(
    () =>
      Array.from(new Set(bank.map((q) => q.year).filter(Boolean))).sort(
        (a, b) => b - a,
      ),
    [bank],
  );
  const availableExams = useMemo(
    () =>
      Array.from(
        new Set(
          [currentExam, ...bank.map((q) => q.examType)].filter(Boolean),
        ),
      ).sort(),
    [bank, currentExam],
  );

  const filteredQuestions = bank.filter((q) => {
    if (chapter && q.chapter !== chapter) return false;
    if (topic && q.topic !== topic) return false;
    if (selectedSubject !== 'All' && q.subject !== selectedSubject)
      return false;
    if (selectedExam !== 'All' && q.examType !== selectedExam) return false;
    if (selectedYear !== 'All' && q.year !== selectedYear) return false;
    if (selectedShift && (q.shiftOrSet || '') !== selectedShift) return false;
    if (selectedDifficulty !== 'All' && q.difficulty !== selectedDifficulty)
      return false;
    if (searchQuery) {
      const qText = (q.questionText + ' ' + q.chapter + ' ' + q.topic).toLowerCase();
      if (!qText.includes(searchQuery.toLowerCase())) return false;
    }
    return true;
  });

  const directoryQuestions = useMemo(
    () =>
      bank.filter(
        (q) =>
          (selectedExam === 'All' || q.examType === selectedExam) &&
          (selectedSubject === 'All' || q.subject === selectedSubject),
      ),
    [bank, selectedExam, selectedSubject],
  );

  const subjectCards = useMemo(
    () =>
      SUBJECTS.map((subject) => {
        const qs = bank.filter(
          (q) =>
            q.subject === subject &&
            (selectedExam === 'All' || q.examType === selectedExam),
        );
        if (!qs.length) return null;
        const ys = qs.map((q) => q.year).filter(Boolean);
        return {
          subject,
          total: qs.length,
          chapters: new Set(qs.map((q) => q.chapter)).size,
          lo: ys.length ? Math.min(...ys) : 0,
          hi: ys.length ? Math.max(...ys) : 0,
        };
      }).filter(Boolean) as {
    subject: SubjectName;
    total: number;
    chapters: number;
    lo: number;
    hi: number;
  }[],
    [bank, selectedExam],
  );

  const yearSections = useMemo(() => {
    const byYear = new Map<number, typeof directoryQuestions>();
    for (const q of directoryQuestions) {
      if (!q.year) continue;
      const list = byYear.get(q.year) ?? [];
      list.push(q);
      byYear.set(q.year, list);
    }
    return [...byYear.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([year, yqs]) => {
        const byPaper = new Map<string, typeof yqs>();
        for (const q of yqs) {
          const key = q.shiftOrSet || `${year} paper`;
          const list = byPaper.get(key) ?? [];
          list.push(q);
          byPaper.set(key, list);
        }
        const papers: PaperEntry[] = [...byPaper.entries()]
          .map(([label, pqs]) => ({
            label,
            shift: pqs.some((q) => q.shiftOrSet) ? label : undefined,
            count: pqs.length,
            subjects: new Set(pqs.map((q) => q.subject)).size,
          }))
          .sort((a, b) => a.label.localeCompare(b.label));
        return { year, total: yqs.length, papers };
      });
  }, [directoryQuestions]);

  /** ExamGoal statistics popover payload (subject scope, reset-aware). */
  const statsData = useMemo(() => {
    if (!statsTarget) return null;
    const qs = bank.filter(
      (q) =>
        q.subject === statsTarget &&
        (selectedExam === 'All' || q.examType === selectedExam),
    );
    const resetAt = resetAtFor(rows, scopeKey(['subject', statsTarget]));
    const verdicts = latestVerdicts(qs, events, attempts, resetAt);
    const correct = [...verdicts.values()].filter((v) => v.correct).length;
    const wrong = verdicts.size - correct;
    return {
      subject: statsTarget,
      total: qs.length,
      correct,
      wrong,
      attempted: verdicts.size,
      accuracy: verdicts.size
        ? Math.round((correct / verdicts.size) * 100)
        : null,
      spent: timeSpentSeconds(qs, attempts, resetAt),
      progress: qs.length ? Math.round((verdicts.size / qs.length) * 100) : 0,
    };
  }, [statsTarget, bank, selectedExam, rows, events, attempts]);

  const scope = bank.filter(
    (q) =>
      (selectedExam === 'All' || q.examType === selectedExam) &&
      (selectedSubject === 'All' || q.subject === selectedSubject),
  );
  const chapters = [...new Set(scope.map((q) => q.chapter))].sort();
  const topics = [
    ...new Set(
      scope.filter((q) => !chapter || q.chapter === chapter).map((q) => q.topic),
    ),
  ]
    .filter(Boolean)
    .sort();
  const stats = questionStats(filteredQuestions, events, attempts);
  const maxPage = Math.max(1, Math.ceil(filteredQuestions.length / 20));
  const safePage = Math.min(page, maxPage);

  /* ---------------------------------------------------- deeper levels */
  if (level.t === 'subject') {
    const subjectQs = bank.filter(
      (q) =>
        q.subject === level.subject &&
        (selectedExam === 'All' || q.examType === selectedExam),
    );
    return (
      <div className="max-w-7xl mx-auto pb-10">
        <PrepSyncNotice />
        <SubjectPage
          subject={level.subject}
          questions={subjectQs}
          onBack={() => setLevel({ t: 'home' })}
          onOpenChapter={(ch) =>
            setLevel({ t: 'chapter', subject: level.subject, chapter: ch })
          }
        />
      </div>
    );
  }
  if (level.t === 'chapter') {
    const chapterQs = bank.filter(
      (q) =>
        q.subject === level.subject &&
        q.chapter === level.chapter &&
        (selectedExam === 'All' || q.examType === selectedExam),
    );
    return (
      <div className="max-w-7xl mx-auto pb-10">
        <PrepSyncNotice />
        <ChapterPage
          subject={level.subject}
          chapter={level.chapter}
          questions={chapterQs}
          onBack={() => setLevel({ t: 'subject', subject: level.subject })}
        />
      </div>
    );
  }

  /* ------------------------------------------------------------ home */
  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-8">
      <PrepSyncNotice />

      {/* Honest first-use notice: the live bank is empty, so everything below
          is the labelled demo subject (Computer Science). */}
      {questions.length === 0 && (
        <div
          role="status"
          className="p-3 rounded-xl border border-blue-500/40 bg-blue-950/40 text-sm text-blue-200 space-y-1"
        >
          <p className="font-bold text-white">No questions available yet</p>
          <p className="text-xs text-slate-300">
            Aapka PYQ bank abhi khaali hai, isliye demo subject{' '}
            <span className="font-semibold text-cyan-300">
              Computer Science
            </span>{' '}
            dikhaya ja raha hai — iske chapters, topics, must-do sets aur
            progress tabs poora flow explore karne ke liye. Real questions
            sync hote hi wo yahan shaamil ho jayenge.
          </p>
        </div>
      )}

      {/* header */}
      <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 shadow-sm space-y-2">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                PYQ Practice Bank
              </span>
              <span className="text-xs text-slate-400 font-mono">
                Real Exam Questions
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-black text-white mt-1">
              Previous Year Questions
            </h1>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Browse subjects, chapters and papers, build a custom test, or
              practise the stream below. Progress survives reloads and counts
              checked answers, not solution views.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className={statChip}>{stats.total} questions</span>
            <span className={statChip}>{stats.attempted} attempted</span>
            <span className={statChip}>
              Accuracy: {stats.accuracy === null ? '—' : `${stats.accuracy}%`}
            </span>
            <span className={statChip}>{stats.coverage}% coverage</span>
          </div>
        </div>
      </div>

      {/* tabs — normal page flow (scrolls away like everything else) */}
      <div className="pt-1">
        <div
          role="tablist"
          aria-label="PYQ sections"
          className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-lg border border-slate-700 w-fit mx-auto"
        >
          <button
            role="tab"
            aria-selected={tab === 'subjects'}
            onClick={() => setTab('subjects')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition font-medium whitespace-nowrap text-xs ${
              tab === 'subjects'
                ? 'bg-blue-600 text-white font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            Subjects & Papers
          </button>
          <button
            role="tab"
            aria-selected={tab === 'mocks'}
            onClick={() => setTab('mocks')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition font-medium whitespace-nowrap text-xs ${
              tab === 'mocks'
                ? 'bg-blue-600 text-white font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            Mock Tests
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {tab === 'mocks' ? (
          <motion.div
            key="mocks"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
          >
            <TestSeriesList />
          </motion.div>
        ) : (
          <motion.div
            key="subjects"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="space-y-3"
          >
            {/* subject cards */}
            <section aria-label="Subjects" className="space-y-3">
              <StaggerList className="grid gap-3 sm:grid-cols-2">
                {subjectCards.map((card) => (
                  <StaggerItem key={card.subject}>
                    <AnimatedCard
                      lift={-4}
                      className={`rounded-xl border bg-slate-900 shadow-sm overflow-hidden transition-colors ${
                        selectedSubject === card.subject
                          ? 'border-blue-500/60'
                          : 'border-slate-800 hover:border-blue-500/40'
                      }`}
                    >
                      <div className="p-3 flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${subjectAccent[card.subject].chip}`}
                          >
                            {subjectAccent[card.subject].icon}
                          </span>
                          <div className="min-w-0">
                            <h2 className="text-sm font-bold text-white truncate">
                              {card.subject}
                            </h2>
                            <p className="text-[11px] text-slate-400">
                              Chapter wise Questions with Solutions
                            </p>
                            <p className="text-[11px] text-slate-300 mt-1">
                              <span className="font-bold">Years:</span>{' '}
                              <span className="font-mono">
                                {card.lo} - {card.hi}
                              </span>
                              <span className="text-slate-500">
                                {' '}
                                · {card.chapters} chapters · {card.total} Qs
                              </span>
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            className={iconBtn}
                            title={`${card.subject} statistics`}
                            onClick={() => setStatsTarget(card.subject)}
                          >
                            <BarChart3 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <div className="relative">
                            <button
                              className={iconBtn}
                              aria-haspopup="menu"
                              aria-expanded={menuOpen === card.subject}
                              title={`${card.subject} menu`}
                              onClick={() =>
                                setMenuOpen(
                                  menuOpen === card.subject
                                    ? null
                                    : card.subject,
                                )
                              }
                            >
                              <MoreHorizontal
                                className="w-4 h-4"
                                aria-hidden="true"
                              />
                            </button>
                            <AnimatePresence>
                              {menuOpen === card.subject && (
                                <>
                                  <button
                                    tabIndex={-1}
                                    aria-label="Close menu"
                                    className="fixed inset-0 z-20 cursor-default"
                                    onClick={() => setMenuOpen(null)}
                                  />
                                  <motion.div
                                    role="menu"
                                    initial={{ opacity: 0, y: -4, scale: 0.98 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                                    transition={{ duration: 0.12 }}
                                    className="absolute right-0 z-30 mt-1 w-44 rounded-lg border border-slate-700 bg-slate-900 shadow-lg py-1"
                                  >
                                    <button
                                      role="menuitem"
                                      className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2"
                                      onClick={() => {
                                        setMenuOpen(null);
                                        setStatsTarget(card.subject);
                                      }}
                                    >
                                      <BarChart3
                                        className="w-3.5 h-3.5 text-blue-400"
                                        aria-hidden="true"
                                      />
                                      View Statistics
                                    </button>
                                    <button
                                      role="menuitem"
                                      className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2"
                                      onClick={() => {
                                        setMenuOpen(null);
                                        setLevel({
                                          t: 'subject',
                                          subject: card.subject,
                                        });
                                      }}
                                    >
                                      <BookOpen
                                        className="w-3.5 h-3.5 text-blue-400"
                                        aria-hidden="true"
                                      />
                                      Explore chapters
                                    </button>
                                  </motion.div>
                                </>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          setLevel({ t: 'subject', subject: card.subject })
                        }
                        className="w-full flex items-center justify-between gap-2 border-t border-slate-800 px-4 py-2.5 text-xs font-semibold text-blue-300 hover:bg-slate-850 transition"
                      >
                        Explore chapters
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </AnimatedCard>
                  </StaggerItem>
                ))}
              </StaggerList>
              {subjectCards.length === 0 && (
                <div className="p-6 rounded-xl border border-slate-800 bg-slate-900 text-center text-sm text-slate-400">
                  No subjects available for this exam yet — questions will
                  appear here once the bank has them.
                </div>
              )}
            </section>

            {/* create your perfect test */}
            <section
              aria-label="Create your perfect test"
              className="p-3.5 rounded-xl border border-blue-500/30 bg-gradient-to-r from-blue-950/80 via-slate-900 to-indigo-950 shadow-lg"
            >
              <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
                <div className="flex-1 space-y-3">
                  <h2 className="text-base font-bold text-white">
                    Create your perfect test
                  </h2>
                  <p className="text-xs text-slate-300">
                    Build a personalized practice session, exactly the way you
                    want.
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {builderFeatures.map((f) => (
                      <div
                        key={f.title}
                        className="flex items-start gap-2 rounded-lg border border-slate-700/70 bg-slate-900/60 p-2"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-blue-500/30 bg-blue-500/10 text-blue-300">
                          {f.icon}
                        </span>
                        <div>
                          <p className="text-xs font-semibold text-slate-100">
                            {f.title}
                          </p>
                          <p className="text-[11px] text-slate-400">{f.text}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="shrink-0 flex lg:flex-col items-center gap-2">
                  <AnimatedButton
                    className={button}
                    onClick={() => setBuilderOpen(true)}
                  >
                    Start Creating
                  </AnimatedButton>
                  <p className="text-[11px] text-slate-400 lg:text-center">
                    Uses your PYQ bank · saved setups reuse anytime
                  </p>
                </div>
              </div>
            </section>

            {/* papers by year */}
            <section aria-label="Papers by year" className="space-y-3">
              {yearSections.map((section) => (
                <div key={section.year} className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-blue-950/60 border-blue-500/30 text-blue-300">
                      <CalendarDays className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="text-sm font-bold text-white">
                        {section.year}
                      </h2>
                      <p className="text-[11px] text-slate-400">
                        {section.papers.length} papers · {section.total}{' '}
                        questions
                      </p>
                    </div>
                  </div>
                  <StaggerList className="grid gap-2.5 md:grid-cols-2">
                    {section.papers.map((paper) => (
                      <StaggerItem key={paper.label}>
                        <AnimatedCard
                          lift={-4}
                          className="flex flex-col gap-2.5 rounded-xl border border-slate-800 bg-slate-900 p-3 hover:border-blue-500/40 transition-colors"
                        >
                          <button
                            onClick={() => openPaper(section.year, paper)}
                            className="block w-full text-left truncate text-sm font-semibold text-slate-100 hover:text-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded transition"
                            title={`Open ${paper.label}`}
                          >
                            {paper.label}
                          </button>
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-400">
                            <span>{paper.count} Qs</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {paper.subjects}{' '}
                              {paper.subjects === 1 ? 'subject' : 'subjects'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <AnimatedButton
                              className={rowPrimary}
                              onClick={() => openPaper(section.year, paper)}
                            >
                              Practice
                            </AnimatedButton>
                            <AnimatedButton
                              className={rowAmber}
                              onClick={() => {
                                setSelectedYear(section.year);
                                setSelectedShift(paper.shift ?? '');
                                setStatsTarget(null);
                                scrollToStream();
                              }}
                            >
                              <BarChart3
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                              View in stream
                            </AnimatedButton>
                          </div>
                        </AnimatedCard>
                      </StaggerItem>
                    ))}
                  </StaggerList>
                </div>
              ))}
              {yearSections.length === 0 && (
                <div className="p-6 rounded-xl border border-slate-800 bg-slate-900 text-center text-sm text-slate-400">
                  No papers available for this subject and exam combination
                  yet — try another subject pill or exam.
                </div>
              )}
            </section>

            {/* search + year select */}
            <div
              ref={streamRef}
              className="p-3 rounded-xl bg-slate-900 border border-slate-800 shadow-sm space-y-2 scroll-mt-14"
            >
              <div className="flex flex-col lg:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    aria-label="Search questions"
                    placeholder="Search chapter, topic, formula..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Year"
                    value={selectedYear}
                    onChange={(e) =>
                      setSelectedYear(
                        e.target.value === 'All' ? 'All' : Number(e.target.value),
                      )
                    }
                    className={selectCls}
                  >
                    <option value="All">All Years</option>
                    {availableYears.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr} Papers
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Difficulty"
                    value={selectedDifficulty}
                    onChange={(e) => setSelectedDifficulty(e.target.value)}
                    className={selectCls}
                  >
                    <option value="All">Difficulty</option>
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setMoreFilters((v) => !v)}
                    aria-expanded={moreFilters}
                    className={rowGhost}
                  >
                    {moreFilters ? 'Fewer filters' : 'More filters'}
                  </button>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {moreFilters && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden"
                  >
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                      <label className="text-xs text-slate-400">
                        Chapter
                        <select
                          className={field}
                          value={chapter}
                          onChange={(e) => {
                            setChapter(e.target.value);
                            setTopic('');
                          }}
                        >
                          <option value="">All chapters</option>
                          {chapters.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </label>
                      <label className="text-xs text-slate-400">
                        Topic
                        <select
                          className={field}
                          value={topic}
                          onChange={(e) => setTopic(e.target.value)}
                        >
                          <option value="">All topics</option>
                          {topics.map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
                <div className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-lg border border-slate-700 overflow-x-auto max-w-full custom-scrollbar shrink-0">
                  {(['All', ...SUBJECTS] as const).map((sub) => (
                    <button
                      key={sub}
                      onClick={() => setSelectedSubject(sub)}
                      aria-pressed={selectedSubject === sub}
                      className={`px-2.5 py-1 rounded-md transition font-medium whitespace-nowrap text-xs ${
                        selectedSubject === sub
                          ? 'bg-blue-600 text-white font-bold'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
                <select
                  aria-label="Exam"
                  value={selectedExam}
                  onChange={(e) => setSelectedExam(e.target.value)}
                  className={selectCls}
                >
                  <option value="All">All Exams</option>
                  {availableExams.map((ex) => (
                    <option key={ex} value={ex}>
                      {ex}
                    </option>
                  ))}
                </select>
                {selectedShift && (
                  <button
                    type="button"
                    onClick={() => setSelectedShift('')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-500/10 px-2.5 py-1 text-[11px] font-semibold text-blue-300 hover:bg-blue-500/20 transition"
                  >
                    Paper: {selectedShift}
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
                <span className="ml-auto text-xs text-blue-300 truncate">
                  {selectedExam} → {selectedSubject} →{' '}
                  {chapter || 'All chapters'} → {topic || 'All topics'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-sm text-blue-300 underline"
                  >
                    Clear all filters
                  </button>
                )}
                <button
                  className={button}
                  disabled={!filteredQuestions.length}
                  onClick={() =>
                    runSelectionTest(
                      Math.min(filteredQuestions.length, 200),
                      `${chapter || selectedSubject} · ${topic || 'PYQ practice'}`,
                    )
                  }
                >
                  Test this selection (
                  {Math.min(filteredQuestions.length, 200)} Q)
                </button>
                {practiceError && (
                  <p role="alert" className="text-sm text-amber-300">
                    {practiceError}
                  </p>
                )}
              </div>
            </div>

            {/* question stream */}
            {filteredQuestions.length === 0 && (
              <div
                role="status"
                className="p-8 rounded-xl border border-slate-800 bg-slate-900 text-center space-y-2"
              >
                <BookOpen
                  className="w-8 h-8 mx-auto text-slate-400"
                  aria-hidden="true"
                />
                <h2 className="font-bold text-white">
                  {bank.length === 0
                    ? 'No questions available yet'
                    : 'No questions match your filters'}
                </h2>
                <p className="text-sm text-slate-400">
                  {bank.length === 0
                    ? 'Questions will appear here when they are available. If a sync warning is shown, use its Retry action.'
                    : 'Try a different search term or clear the filters above to see more questions.'}
                </p>
              </div>
            )}
            <div className="space-y-3">
              {filteredQuestions
                .slice((safePage - 1) * 20, safePage * 20)
                .map((q, idx) => (
                  <QuestionCard
                    key={q.id}
                    q={q}
                    index={(safePage - 1) * 20 + idx + 1}
                  />
                ))}
            </div>
            {filteredQuestions.length > 0 && (
              <nav
                aria-label="PYQ pages"
                className="flex items-center justify-between text-sm text-slate-300"
              >
                <button
                  className={secondary}
                  disabled={safePage === 1}
                  onClick={() => setPage(safePage - 1)}
                >
                  Previous questions
                </button>
                <span>
                  Page {safePage} of {maxPage}
                </span>
                <button
                  className={secondary}
                  disabled={safePage === maxPage}
                  onClick={() => setPage(safePage + 1)}
                >
                  Next questions
                </button>
              </nav>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ------------------------------- ExamGoal-style statistics modal */}
      <AnimatePresence>
        {statsData && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`${statsData.subject} statistics`}
          >
            <button
              tabIndex={-1}
              aria-label="Close statistics"
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm cursor-default"
              onClick={() => setStatsTarget(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className="relative w-full max-w-md max-h-[85vh] overflow-y-auto custom-scrollbar rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-xl space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border ${subjectAccent[statsData.subject].chip}`}
                  >
                    {subjectAccent[statsData.subject].icon}
                  </span>
                  {statsData.subject}
                </h2>
                <button
                  className={iconBtn}
                  onClick={() => setStatsTarget(null)}
                  title="Close"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">
                  Overall Progress
                </span>
                <span className="font-bold text-slate-100">
                  {statsData.progress}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden flex">
                <div
                  className="h-full bg-emerald-500"
                  style={{
                    width: `${
                      statsData.total
                        ? (statsData.correct / statsData.total) * 100
                        : 0
                    }%`,
                  }}
                />
                <div
                  className="h-full bg-rose-500"
                  style={{
                    width: `${
                      statsData.total
                        ? (statsData.wrong / statsData.total) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>
              <div className="grid gap-2">
                <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-950/40 px-3 py-2.5">
                  <span className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Correct Answers
                  </span>
                  <span className="text-sm font-black text-emerald-200">
                    {statsData.correct}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-rose-500/30 bg-rose-950/40 px-3 py-2.5">
                  <span className="flex items-center gap-2 text-xs font-semibold text-rose-300">
                    <XCircle className="w-4 h-4" aria-hidden="true" />
                    Wrong Answers
                  </span>
                  <span className="text-sm font-black text-rose-200">
                    {statsData.wrong}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-blue-500/30 bg-blue-950/40 px-3 py-2.5">
                  <span className="flex items-center gap-2 text-xs font-semibold text-blue-300">
                    <Target className="w-4 h-4" aria-hidden="true" />
                    Accuracy Rate
                  </span>
                  <span className="text-sm font-black text-blue-200">
                    {statsData.accuracy === null
                      ? '—'
                      : `${statsData.accuracy}%`}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-blue-500/30 bg-blue-950/40 px-3 py-2.5">
                  <span className="flex items-center gap-2 text-xs font-semibold text-blue-300">
                    <Clock className="w-4 h-4" aria-hidden="true" />
                    Time Spent
                  </span>
                  <span className="text-sm font-black text-blue-200">
                    {formatDuration(statsData.spent)}
                  </span>
                </div>
              </div>
              <button
                onClick={() =>
                  put('reset', scopeKey(['subject', statsData.subject]), {
                    at: new Date().toISOString(),
                  })
                }
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/20 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset Progress
              </button>
              <p className="rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-[11px] text-amber-300">
                Resetting subject progress will also reset all associated
                chapters, topics, and buckets.
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* builder modal */}
      <AnimatePresence>
        {builderOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Create your perfect test"
          >
            <button
              tabIndex={-1}
              aria-label="Close test builder"
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm cursor-default"
              onClick={() => setBuilderOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ type: 'spring', stiffness: 300, damping: 26 }}
              className="relative w-full max-w-3xl max-h-[85vh] overflow-y-auto custom-scrollbar rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-xl"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-sm font-bold text-white">
                  Create your perfect test
                </h2>
                <button
                  className={iconBtn}
                  onClick={() => setBuilderOpen(false)}
                  title="Close"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <CustomTestBuilder />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
