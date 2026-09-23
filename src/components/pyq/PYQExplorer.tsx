import { usePreparation } from '../../context/PreparationContext';
import {
  questionStats,
  ownAttempts,
  questionHasKey,
} from '../../lib/preparation';
import {
  field,
  button,
  secondary,
  PrepSyncNotice,
} from '../preparation/PrepUI';
import React, { useMemo, useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Question, SubjectName } from '../../types';
import {
  explainQuestionAI,
  QuestionExplanationResponse,
} from '../../services/aiService';
import { authorizedFetch, explainAuthFailure } from '../../services/serverAuth';
import { serverDataPlaneAvailable } from '../../lib/config';
import { RichText } from '../../utils/mathRenderer';
import { AiAnswerBody } from '../../utils/richBlocks';
import {
  Search,
  CircleCheck as CheckCircle2,
  Circle as XCircle,
  Bookmark,
  Sparkles,
  BookOpen,
  LayoutGrid,
  CalendarDays,
  Clock,
  Atom,
  FlaskConical,
  Sigma,
  Leaf,
  X,
} from 'lucide-react';

/* ExamGoal-style browse directory ---------------------------------------- *
 * The PYQ bank opens as a scannable directory — subject sections of chapter
 * rows (and a year-wise paper list), each row carrying its own counts,
 * accuracy and a Practice action — exactly the shape students recognise from
 * ExamGoal's PYQ pages. Picking a row narrows the filters and jumps to the
 * question stream below. Everything is built from the app's own theme tokens
 * (slate surfaces, blue primary, tinted accent chips) so the light-mode
 * remap in index.css keeps working for free. */

const SUBJECTS: SubjectName[] = [
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
];

const subjectAccent: Record<
  SubjectName,
  { chip: string; icon: React.ReactNode; label: string }
> = {
  Physics: {
    chip: 'bg-sky-950/60 border-sky-500/30 text-sky-300',
    icon: <Atom className="w-4 h-4" aria-hidden="true" />,
    label: 'Physics',
  },
  Chemistry: {
    chip: 'bg-emerald-950/60 border-emerald-500/30 text-emerald-300',
    icon: <FlaskConical className="w-4 h-4" aria-hidden="true" />,
    label: 'Chemistry',
  },
  Mathematics: {
    chip: 'bg-violet-950/60 border-violet-500/30 text-violet-300',
    icon: <Sigma className="w-4 h-4" aria-hidden="true" />,
    label: 'Mathematics',
  },
  Biology: {
    chip: 'bg-rose-950/60 border-rose-500/30 text-rose-300',
    icon: <Leaf className="w-4 h-4" aria-hidden="true" />,
    label: 'Biology',
  },
};

/** Compact action buttons used on directory rows. */
const rowPrimary =
  'shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition';
const rowGhost =
  'shrink-0 flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-blue-500 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition';
const selectCls =
  'px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 focus:outline-none focus:border-blue-500 text-xs';
const statChip =
  'rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 font-medium text-slate-300';

interface ChapterEntry {
  name: string;
  questions: Question[];
  topics: number;
  /** Year span present in the bank for this chapter, e.g. "2019–2025". */
  years: string;
  stats: {
    total: number;
    attempted: number;
    accuracy: number | null;
    coverage: number;
  };
}
interface SubjectSection {
  subject: SubjectName;
  total: number;
  attempted: number;
  chapters: ChapterEntry[];
}
interface PaperEntry {
  label: string;
  shift?: string;
  questions: Question[];
  subjects: number;
}
interface YearSection {
  year: number;
  total: number;
  papers: PaperEntry[];
}

export const PYQExplorer: React.FC = () => {
  const {
    questions,
    toggleBookmark,
    isBookmarked,
    currentUser,
    currentExam,
    testAttempts,
  } = useApp();

  const { events, recordAnswer, startPractice } = usePreparation();
  const [chapter, setChapter] = useState(''),
    [topic, setTopic] = useState('');
  const [practiceError, setPracticeError] = useState('');
  const [numericDrafts, setNumericDrafts] = useState<Record<string, string>>(
    {},
  );
  const [page, setPage] = useState(1);
  const [selectedSubject, setSelectedSubject] = useState<SubjectName | 'All'>(
    'All',
  );
  const [selectedExam, setSelectedExam] = useState<string>(currentExam);
  const [selectedYear, setSelectedYear] = useState<number | 'All'>('All');
  const [selectedShift, setSelectedShift] = useState<string>('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  /** Directory shape: chapter rows (ExamGoal default) or year-wise papers. */
  const [mode, setMode] = useState<'chapters' | 'years'>('chapters');
  const streamRef = useRef<HTMLDivElement | null>(null);
  /** Chapter chosen from a directory row while the subject pill also changes
   *  — the subject-change effect below would otherwise wipe it. */
  const pendingChapter = useRef<string | null>(null);

  useEffect(() => {
    const next = pendingChapter.current;
    pendingChapter.current = null;
    setChapter(next ?? '');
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

  /** Jump down to the question stream (guarded: jsdom has no scrollIntoView). */
  const goToStream = () => {
    streamRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };
  const openChapter = (sub: SubjectName, ch: string) => {
    if (selectedSubject !== sub) {
      pendingChapter.current = ch;
      setSelectedSubject(sub);
    } else {
      setChapter(ch);
    }
    setTopic('');
    setPage(1);
    goToStream();
  };
  const openPaper = (year: number, paper: PaperEntry) => {
    setSelectedYear(year);
    setSelectedShift(paper.shift ?? '');
    setPage(1);
    goToStream();
  };
  const runSelectionTest = (qs: Question[], label: string) => {
    try {
      startPractice(qs.slice(0, 200), label);
    } catch (e) {
      setPracticeError((e as Error).message);
      goToStream();
    }
  };

  // User interaction state per question
  const [userSelectedOptions, setUserSelectedOptions] = useState<{
    [qId: string]: number;
  }>({});
  // Server-mode verdicts: Supabase questions arrive with the answer key
  // stripped, so each self-check goes to POST /api/pyq/check instead of
  // comparing against `undefined` (which showed every answer Incorrect).
  const [serverChecks, setServerChecks] = useState<{
    [qId: string]: {
      isCorrect: boolean;
      correctOptionIndex?: number;
      explanation?: string;
      error?: string;
    };
  }>({});
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [showExplanations, setShowExplanations] = useState<{
    [qId: string]: boolean;
  }>({});
  const [aiExplanations, setAiExplanations] = useState<{
    [qId: string]: QuestionExplanationResponse;
  }>({});
  const [loadingAiId, setLoadingAiId] = useState<string | null>(null);
  /**
   * Why the last "AI Step-by-Step Breakdown" failed, per question. It used to
   * be console.error() only — the spinner stopped and the student got nothing,
   * with no way to tell "no key configured" from "server unreachable".
   */
  const [aiErrors, setAiErrors] = useState<{ [qId: string]: string }>({});

  // Filter options come from the loaded questions — never a hardcoded ladder
  // of years/exams that may not exist in the bank.
  const availableYears = useMemo(
    () =>
      Array.from(new Set(questions.map((q) => q.year).filter(Boolean))).sort(
        (a, b) => b - a,
      ),
    [questions],
  );
  const availableExams = useMemo(
    () =>
      Array.from(
        new Set(
          [currentExam, ...questions.map((q) => q.examType)].filter(Boolean),
        ),
      ).sort(),
    [questions, currentExam],
  );

  const filteredQuestions = questions.filter((q) => {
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
      const qText = (
        q.questionText +
        ' ' +
        q.chapter +
        ' ' +
        q.topic
      ).toLowerCase();
      if (!qText.includes(searchQuery.toLowerCase())) return false;
    }
    return true;
  });

  const runServerCheck = async (q: Question, selectedOption?: number) => {
    setCheckingId(q.id);
    try {
      // The question may already carry its key on-device (local/demo mode);
      // the server is only the source of truth when this client does not have
      // it. Prefer the local key — it can never 401. Without a selectedOption
      // this is just a key reveal (no verdict yet), same as the server path.
      if (questionHasKey(q)) {
        const hasChoice = selectedOption !== undefined;
        const isCorrect = !hasChoice
          ? false
          : q.questionType === 'numerical'
            ? Math.abs(selectedOption - (q.numericalAnswer ?? 0)) <=
              (q.numericalTolerance || 0)
            : selectedOption === q.correctOptionIndex;
        if (hasChoice) recordAnswer(q, selectedOption!, isCorrect);
        setServerChecks((prev) => ({
          ...prev,
          [q.id]: {
            isCorrect,
            correctOptionIndex: q.correctOptionIndex,
            explanation: q.explanation,
          },
        }));
        setCheckingId((cur) => (cur === q.id ? null : cur));
        return;
      }
      // /api/pyq/check needs a signed-in session AND a backend that holds the
      // answer key. authorizedFetch() supplies whichever credential this login
      // produced (Supabase JWT or the server's own app session) and retries once
      // after a refresh — without it every check answered 401 and the student
      // just saw "Answer check failed". `profile` is what lets it re-mint an
      // app session when that is the credential in play.
      const res = await authorizedFetch(
        '/api/pyq/check',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            questionId: q.id,
            ...(q.questionType === 'numerical'
              ? { numericalAnswer: selectedOption }
              : { selectedOption }),
          }),
        },
        { profile: currentUser as unknown as Record<string, unknown> },
      );
      const data = await res.json().catch(() => null);
      if (data?.ok) {
        if (selectedOption !== undefined)
          recordAnswer(q, selectedOption, data.isCorrect === true);
        setServerChecks((prev) => ({
          ...prev,
          [q.id]: {
            isCorrect: data.isCorrect === true,
            correctOptionIndex:
              typeof data.correctOptionIndex === 'number'
                ? data.correctOptionIndex
                : undefined,
            explanation:
              typeof data.explanation === 'string'
                ? data.explanation
                : undefined,
          },
        }));
      } else {
        setServerChecks((prev) => ({
          ...prev,
          // explainAuthFailure (not the status-only authFailureMessage) because
          // the parsed body is right here, and its `code` is what separates
          // "your session died" from "this server cannot verify logins" —
          // two different fixes for the student.
          [q.id]: {
            isCorrect: false,
            error:
              res.status === 401 || res.status === 403
                ? explainAuthFailure(res.status, data)
                : data?.message || `Answer check failed (HTTP ${res.status}).`,
          },
        }));
      }
    } catch {
      setServerChecks((prev) => ({
        ...prev,
        [q.id]: {
          isCorrect: false,
          error: 'Could not reach the server. Check your connection and retry.',
        },
      }));
    } finally {
      setCheckingId((cur) => (cur === q.id ? null : cur));
    }
  };

  const handleSelectOption = (q: Question, answer: number) => {
    if (!Number.isFinite(answer)) return;
    setUserSelectedOptions((prev) => ({ ...prev, [q.id]: answer }));
    void runServerCheck(q, answer);
  };

  const handleToggleExplanation = (q: Question) => {
    const opening = !showExplanations[q.id];
    setShowExplanations((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
    // Opening the solution with no key yet (server mode, unanswered): fetch
    // the key without a verdict so the solution box is not empty.
    if (
      opening &&
      !questionHasKey(q) &&
      serverDataPlaneAvailable() &&
      !serverChecks[q.id] &&
      checkingId !== q.id
    ) {
      void runServerCheck(q);
    }
  };

  const handleFetchAIExplanation = async (q: Question) => {
    if (aiExplanations[q.id]) {
      handleToggleExplanation(q);
      return;
    }
    setLoadingAiId(q.id);
    setAiErrors((prev) => {
      if (!prev[q.id]) return prev;
      const next = { ...prev };
      delete next[q.id];
      return next;
    });
    try {
      const res = await explainQuestionAI(
        q.questionText,
        q.options,
        q.correctOptionIndex,
        q.subject,
        q.chapter,
      );
      setAiExplanations((prev) => ({ ...prev, [q.id]: res }));
      setShowExplanations((prev) => ({ ...prev, [q.id]: true }));
    } catch (e) {
      console.error(e);
      setAiErrors((prev) => ({
        ...prev,
        [q.id]: String((e as Error)?.message || e || 'unknown error'),
      }));
    } finally {
      setLoadingAiId(null);
    }
  };

  const attempts = useMemo(
    () => ownAttempts(testAttempts, currentUser.id),
    [testAttempts, currentUser.id],
  );

  /** Directory scope: exam + subject pill only. Chapter/year picks happen BY
   *  clicking directory rows, so the directory must stay visible while the
   *  stream below narrows. */
  const directoryQuestions = useMemo(
    () =>
      questions.filter(
        (q) =>
          (selectedExam === 'All' || q.examType === selectedExam) &&
          (selectedSubject === 'All' || q.subject === selectedSubject),
      ),
    [questions, selectedExam, selectedSubject],
  );

  const subjectSections = useMemo(() => {
    const sections: SubjectSection[] = [];
    for (const subject of SUBJECTS) {
      const qs = directoryQuestions.filter((q) => q.subject === subject);
      if (!qs.length) continue;
      const byChapter = new Map<string, Question[]>();
      for (const q of qs) {
        const list = byChapter.get(q.chapter) ?? [];
        list.push(q);
        byChapter.set(q.chapter, list);
      }
      const chapters: ChapterEntry[] = [...byChapter.entries()]
        .map(([name, cqs]) => {
          const ys = cqs.map((q) => q.year).filter(Boolean);
          const lo = ys.length ? Math.min(...ys) : 0;
          const hi = ys.length ? Math.max(...ys) : 0;
          return {
            name,
            questions: cqs,
            topics: new Set(cqs.map((q) => q.topic).filter(Boolean)).size,
            years: ys.length ? (lo === hi ? `${lo}` : `${lo}–${hi}`) : '',
            stats: questionStats(cqs, events, attempts),
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
      sections.push({
        subject,
        total: qs.length,
        attempted: chapters.reduce((s, c) => s + c.stats.attempted, 0),
        chapters,
      });
    }
    return sections;
  }, [directoryQuestions, events, attempts]);

  const yearSections = useMemo(() => {
    const byYear = new Map<number, Question[]>();
    for (const q of directoryQuestions) {
      if (!q.year) continue;
      const list = byYear.get(q.year) ?? [];
      list.push(q);
      byYear.set(q.year, list);
    }
    const sections: YearSection[] = [...byYear.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([year, yqs]) => {
        const byPaper = new Map<string, Question[]>();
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
            questions: pqs,
            subjects: new Set(pqs.map((q) => q.subject)).size,
          }))
          .sort((a, b) => a.label.localeCompare(b.label));
        return { year, total: yqs.length, papers };
      });
    return sections;
  }, [directoryQuestions]);

  const scope = questions.filter(
    (q) =>
      (selectedExam === 'All' || q.examType === selectedExam) &&
      (selectedSubject === 'All' || q.subject === selectedSubject),
  );
  const chapters = [...new Set(scope.map((q) => q.chapter))].sort();
  const topics = [
    ...new Set(
      scope
        .filter((q) => !chapter || q.chapter === chapter)
        .map((q) => q.topic),
    ),
  ]
    .filter(Boolean)
    .sort();
  const stats = questionStats(
    filteredQuestions,
    events,
    ownAttempts(testAttempts, currentUser.id),
  );
  const maxPage = Math.max(1, Math.ceil(filteredQuestions.length / 20));
  const safePage = Math.min(page, maxPage);

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      <PrepSyncNotice />

      {/* ---------------------------------------------------------- header */}
      <div className="p-4 sm:p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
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
              Browse chapter-wise or year-wise, pick a row to practise — or
              take a timed selection test. Progress survives reloads and
              counts checked answers, not solution views.
            </p>
          </div>

          {/* Search Bar */}
          <div className="relative w-full md:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search questions"
              placeholder="Search chapter, topic, formula..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Selection stats */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className={statChip}>{stats.total} questions</span>
          <span className={statChip}>{stats.attempted} attempted</span>
          <span className={statChip}>
            Latest-answer accuracy:{' '}
            {stats.accuracy === null ? '—' : `${stats.accuracy}%`}
          </span>
          <span className={statChip}>{stats.coverage}% coverage</span>
        </div>
      </div>

      {/* Sticky browse bar: mode tabs + subject pills + exam filter. Sticks to
          the top of the scrolling <main> so the directory can be re-filtered
          mid-scroll, ExamGoal-style. */}
      <div className="sticky top-0 z-20 -my-1 py-2 bg-slate-950/90 backdrop-blur border-b border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Browse PYQs by"
            className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-lg border border-slate-700 shrink-0"
          >
            <button
              role="tab"
              aria-selected={mode === 'chapters'}
              onClick={() => setMode('chapters')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition font-medium whitespace-nowrap text-xs ${
                mode === 'chapters'
                  ? 'bg-blue-600 text-white font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              Chapter-wise
            </button>
            <button
              role="tab"
              aria-selected={mode === 'years'}
              onClick={() => setMode('years')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition font-medium whitespace-nowrap text-xs ${
                mode === 'years'
                  ? 'bg-blue-600 text-white font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
              Year-wise papers
            </button>
          </div>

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
        </div>
      </div>

      {/* ------------------------------------------------------- directory */}
      {questions.length > 0 && (
        <div className="space-y-6">
          {mode === 'chapters' &&
            subjectSections.map((section) => (
              <section
                key={section.subject}
                aria-label={`${section.subject} chapters`}
                className="space-y-3"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${subjectAccent[section.subject].chip}`}
                  >
                    {subjectAccent[section.subject].icon}
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      {section.subject}
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      {section.chapters.length} chapters · {section.total}{' '}
                      questions
                    </p>
                  </div>
                  <span className="ml-auto text-[11px] text-slate-400">
                    {section.attempted}/{section.total} attempted
                  </span>
                </div>
                <div className="grid gap-2.5 md:grid-cols-2">
                  {section.chapters.map((ch) => (
                    <div
                      key={ch.name}
                      className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 p-3 hover:border-blue-500/40 hover:bg-slate-850 transition"
                    >
                      <div className="min-w-0 flex-1">
                        <button
                          onClick={() => openChapter(section.subject, ch.name)}
                          className="block w-full text-left truncate text-sm font-semibold text-slate-100 hover:text-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded transition"
                          title={`Open ${ch.name} questions`}
                        >
                          {ch.name}
                        </button>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-400">
                          <span>{ch.topics} topics</span>
                          <span aria-hidden="true">·</span>
                          <span>{ch.stats.total} Qs</span>
                          {ch.years && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">{ch.years}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          {ch.stats.accuracy === null ? (
                            <span>not attempted yet</span>
                          ) : (
                            <span
                              className={`font-semibold ${
                                ch.stats.accuracy >= 70
                                  ? 'text-emerald-300'
                                  : ch.stats.accuracy >= 40
                                    ? 'text-amber-300'
                                    : 'text-rose-300'
                              }`}
                            >
                              {ch.stats.accuracy}% accuracy
                            </span>
                          )}
                        </div>
                        <div
                          className="mt-2 h-1 w-full rounded-full bg-slate-800 overflow-hidden"
                          title={`${ch.stats.coverage}% covered`}
                        >
                          <div
                            className="h-full rounded-full bg-blue-500"
                            style={{ width: `${ch.stats.coverage}%` }}
                          />
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          className={rowGhost}
                          title={`Timed test on ${ch.name}`}
                          onClick={() =>
                            runSelectionTest(
                              ch.questions,
                              `${ch.name} · chapter test`,
                            )
                          }
                        >
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          Test
                        </button>
                        <button
                          className={rowPrimary}
                          onClick={() => openChapter(section.subject, ch.name)}
                        >
                          Practice
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}

          {mode === 'years' &&
            yearSections.map((section) => (
              <section
                key={section.year}
                aria-label={`${section.year} papers`}
                className="space-y-3"
              >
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
                <div className="grid gap-2.5 md:grid-cols-2">
                  {section.papers.map((paper) => (
                    <div
                      key={paper.label}
                      className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 p-3 hover:border-blue-500/40 hover:bg-slate-850 transition"
                    >
                      <div className="min-w-0 flex-1">
                        <button
                          onClick={() => openPaper(section.year, paper)}
                          className="block w-full text-left truncate text-sm font-semibold text-slate-100 hover:text-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded transition"
                          title={`Open ${paper.label}`}
                        >
                          {paper.label}
                        </button>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-400">
                          <span>{paper.questions.length} Qs</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {paper.subjects}{' '}
                            {paper.subjects === 1 ? 'subject' : 'subjects'}
                          </span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          className={rowGhost}
                          title={`Timed test on ${paper.label}`}
                          onClick={() =>
                            runSelectionTest(
                              paper.questions,
                              `${paper.label} · paper test`,
                            )
                          }
                        >
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          Test
                        </button>
                        <button
                          className={rowPrimary}
                          onClick={() => openPaper(section.year, paper)}
                        >
                          View paper
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}

          {subjectSections.length === 0 && (
            <div className="p-6 rounded-xl border border-slate-800 bg-slate-900 text-center text-sm text-slate-400">
              No chapters available for this subject and exam combination yet —
              try another subject pill or exam above.
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------ question stream */}
      <div ref={streamRef} className="space-y-4 scroll-mt-4">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Question stream</h2>
              <div className="text-xs text-blue-300 mt-0.5">
                {selectedExam} → {selectedSubject} →{' '}
                {chapter || 'All chapters'} → {topic || 'All topics'}
                {selectedYear !== 'All' && ` → ${selectedYear}`}
                {selectedShift && ` → ${selectedShift}`}
              </div>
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
                    filteredQuestions,
                    `${chapter || selectedSubject} · ${topic || 'PYQ practice'}`,
                  )
                }
              >
                Test this selection ({Math.min(filteredQuestions.length, 200)}{' '}
                Q)
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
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
            <label className="text-xs text-slate-400">
              Year
              <select
                aria-label="Year"
                value={selectedYear}
                onChange={(e) =>
                  setSelectedYear(
                    e.target.value === 'All' ? 'All' : Number(e.target.value),
                  )
                }
                className={field}
              >
                <option value="All">All Years</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr} Papers
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-400">
              Difficulty
              <select
                aria-label="Difficulty"
                value={selectedDifficulty}
                onChange={(e) => setSelectedDifficulty(e.target.value)}
                className={field}
              >
                <option value="All">Difficulty</option>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </label>
          </div>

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
          {practiceError && (
            <p role="alert" className="text-sm text-amber-300">
              {practiceError}
            </p>
          )}
        </div>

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
              {questions.length === 0
                ? 'No questions available yet'
                : 'No questions match your filters'}
            </h2>
            <p className="text-sm text-slate-400">
              {questions.length === 0
                ? 'Questions will appear here when they are available. If a sync warning is shown, use its Retry action.'
                : 'Try a different search term or clear the filters above to see more questions.'}
            </p>
          </div>
        )}

        {/* Questions List */}
        <div className="space-y-4">
          {filteredQuestions
            .slice((safePage - 1) * 20, safePage * 20)
            .map((q, idx) => {
              const userChoice = userSelectedOptions[q.id];
              const hasAnswered = userChoice !== undefined;
              const keyKnown = questionHasKey(q);
              const check = serverChecks[q.id];
              const checking = checkingId === q.id;
              const effectiveCorrectIdx = keyKnown
                ? q.correctOptionIndex
                : check?.correctOptionIndex;
              const isCorrect = check && !check.error ? check.isCorrect : null;
              const explanation =
                (!keyKnown ? check?.explanation : undefined) ?? q.explanation;
              const bookmarked = isBookmarked(q.id);
              const showExp = showExplanations[q.id];
              const aiExp = aiExplanations[q.id];

              return (
                <div
                  key={q.id}
                  className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-sm space-y-4 hover:border-slate-700 transition"
                >
                  {/* Question Metadata Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-blue-400 font-mono">
                        Q{(safePage - 1) * 20 + idx + 1}.
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                        {q.examType} {q.year}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono hidden sm:inline">
                        {q.shiftOrSet || `${q.year} Main`}
                      </span>
                      <span className="text-[11px] text-slate-400">•</span>
                      <span className="text-[11px] text-slate-300 font-medium">
                        {q.chapter}
                      </span>
                      <span className="text-[11px] text-slate-500 font-normal">
                        ({q.topic})
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                          q.difficulty === 'Easy'
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                            : q.difficulty === 'Medium'
                              ? 'bg-amber-500/10 text-amber-300 border-amber-500/20'
                              : 'bg-rose-500/10 text-rose-300 border-rose-500/20'
                        }`}
                      >
                        {q.difficulty}
                      </span>

                      <button
                        onClick={() => toggleBookmark(q)}
                        className={`p-1.5 rounded-lg border transition ${
                          bookmarked
                            ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                            : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                        }`}
                        title={
                          bookmarked ? 'Remove Bookmark' : 'Bookmark Question'
                        }
                      >
                        <Bookmark
                          className={`w-3.5 h-3.5 ${bookmarked ? 'fill-amber-400' : ''}`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Question Statement */}
                  <div className="text-xs sm:text-sm text-slate-100 font-medium leading-relaxed select-text whitespace-pre-line">
                    <RichText text={q.questionText} />
                  </div>

                  {q.questionType === 'numerical' && (
                    <form
                      className="flex flex-wrap items-end gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const draft = numericDrafts[q.id] || '';
                        if (draft.trim())
                          handleSelectOption(q, Number(draft));
                      }}
                    >
                      <label className="text-sm text-slate-300">
                        Numerical answer
                        <input
                          className={field}
                          type="number"
                          step="any"
                          required
                          value={numericDrafts[q.id] || ''}
                          disabled={hasAnswered && !check?.error}
                          onChange={(e) =>
                            setNumericDrafts((prev) => ({
                              ...prev,
                              [q.id]: e.target.value,
                            }))
                          }
                        />
                      </label>
                      <button
                        className={button}
                        disabled={checking || (hasAnswered && !check?.error)}
                      >
                        Check answer
                      </button>
                    </form>
                  )}
                  {/* Options Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {(q.questionType === 'numerical' ? [] : q.options).map(
                      (opt, optIdx) => {
                        let optStyle =
                          'bg-slate-800/70 border-slate-700 text-slate-200 hover:bg-slate-800 hover:border-slate-600';

                        if (hasAnswered) {
                          if (
                            effectiveCorrectIdx !== undefined &&
                            optIdx === effectiveCorrectIdx
                          ) {
                            optStyle =
                              'bg-emerald-950/60 border-emerald-500 text-emerald-200 font-bold';
                          } else if (optIdx === userChoice) {
                            optStyle =
                              'bg-rose-950/60 border-rose-500 text-rose-200 font-bold';
                          } else {
                            optStyle =
                              'bg-slate-900 border-slate-800 text-slate-500 opacity-60';
                          }
                        }

                        return (
                          <button
                            key={optIdx}
                            disabled={checking || (hasAnswered && !check?.error)}
                            onClick={() => handleSelectOption(q, optIdx)}
                            className={`p-3 rounded-lg border text-left text-xs transition flex items-start gap-2.5 ${optStyle}`}
                          >
                            <span className="w-5 h-5 rounded-full border border-slate-600 flex items-center justify-center text-[10px] font-mono shrink-0 font-bold">
                              {String.fromCharCode(65 + optIdx)}
                            </span>
                            <span className="flex-1 mt-0.5 leading-snug">
                              {opt}
                            </span>
                            {hasAnswered &&
                              effectiveCorrectIdx !== undefined &&
                              optIdx === effectiveCorrectIdx && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              )}
                            {hasAnswered &&
                              optIdx === userChoice &&
                              optIdx !== effectiveCorrectIdx && (
                                <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                              )}
                          </button>
                        );
                      },
                    )}
                  </div>

                  {/* Answer Status & Explanation Action Buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                    <div className="flex items-center gap-2">
                      {hasAnswered && (
                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                          {checking && !check ? (
                            <span className="text-slate-400 flex items-center gap-1">
                              Checking…
                            </span>
                          ) : check?.error ? (
                            <span className="text-amber-300 flex items-center gap-1">
                              <XCircle className="w-4 h-4" /> {check.error}{' '}
                              <button
                                onClick={() =>
                                  void runServerCheck(q, userChoice)
                                }
                                className="underline"
                              >
                                Retry answer check
                              </button>
                            </span>
                          ) : isCorrect === null ? (
                            <span className="text-slate-400 flex items-center gap-1">
                              Checking…
                            </span>
                          ) : isCorrect ? (
                            <span className="text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" /> Correct (+4
                              Marks)
                            </span>
                          ) : (
                            <span className="text-rose-400 flex items-center gap-1">
                              <XCircle className="w-4 h-4" /> Incorrect (-1
                              Mark)
                            </span>
                          )}
                        </div>
                      )}
                      {q.formulaUsed && (
                        <span className="text-[11px] font-mono text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700">
                          Formula: {q.formulaUsed}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleFetchAIExplanation(q)}
                        disabled={loadingAiId === q.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 text-xs font-semibold transition"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                        <span>
                          {loadingAiId === q.id
                            ? 'Analyzing...'
                            : aiErrors[q.id]
                              ? 'Retry AI Breakdown'
                              : 'AI Step-by-Step Breakdown'}
                        </span>
                      </button>

                      <button
                        onClick={() => handleToggleExplanation(q)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium transition"
                      >
                        {showExp ? 'Hide Solution' : 'View Solution'}
                      </button>
                    </div>

                    {aiErrors[q.id] && (
                      <p
                        role="alert"
                        className="text-[11px] leading-relaxed text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2"
                      >
                        AI explanation nahi mila — {aiErrors[q.id]}
                      </p>
                    )}
                  </div>

                  {/* Solution & AI Explanation Box */}
                  {showExp && (
                    <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3 text-xs text-slate-300 animate-fadeIn">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                        <span className="font-bold text-white uppercase tracking-wide flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-blue-400" />
                          Detailed Answer & Solution:
                        </span>
                        {effectiveCorrectIdx !== undefined ? (
                          <span className="text-emerald-400 font-bold font-mono">
                            Correct: Option{' '}
                            {String.fromCharCode(65 + effectiveCorrectIdx)} (
                            {q.options[effectiveCorrectIdx]})
                          </span>
                        ) : (
                          <span className="text-amber-300 font-semibold">
                            {checking
                              ? 'Fetching the answer key…'
                              : check?.error ||
                                'Answer key unavailable — answer the question above first.'}
                          </span>
                        )}
                      </div>

                      <div className="leading-relaxed font-sans text-slate-200">
                        {explanation ? (
                          // The shared AI-answer renderer, not a one-line <RichText>: a
                          // written solution arrives with headings, steps and `$$` blocks,
                          // and this panel was the surface still showing them raw.
                          <AiAnswerBody text={explanation} tone="dark" />
                        ) : (
                          <span className="text-slate-400">
                            No written solution is available for this question
                            yet.
                          </span>
                        )}
                      </div>

                      {aiExp && (
                        <div className="p-3 rounded-lg bg-blue-950/40 border border-blue-500/30 space-y-2 mt-3 text-xs">
                          <div className="font-bold text-blue-300 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                            <span>Connect AI Intuition & Shortcut Trick</span>
                          </div>
                          {aiExp.note && (
                            <p className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded p-2">
                              {aiExp.note}
                            </p>
                          )}
                          <p className="text-slate-300 font-medium">
                            <RichText text={aiExp.intuition} />
                          </p>
                          <div className="text-amber-300 font-mono text-[11px] bg-slate-900 p-2 rounded border border-slate-800">
                            <strong>Shortcut Trick:</strong>{' '}
                            <RichText text={aiExp.shortcutTrick} />
                          </div>
                          <div className="text-rose-300 text-[11px]">
                            <strong>Common Pitfall:</strong>{' '}
                            <RichText text={aiExp.commonPitfall} />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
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
      </div>
    </div>
  );
};
