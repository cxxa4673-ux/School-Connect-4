import { logger } from '../../lib/logger';
import { createPortal } from 'react-dom';
import { useEscapeClose } from '../../lib/useEscapeClose';
import { usePreparation } from '../../context/PreparationContext';
import { questionStats, ownAttempts, type TestTemplate } from '../../lib/preparation';
import { button, PrepSyncNotice } from '../preparation/PrepUI';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Chip, ChipChoice } from '../ui/Chip';
import { CustomTestBuilder } from '../preparation/CustomTestBuilder';
import { TestSeriesList } from '../test-engine/TestSeriesList';
import { SubjectPage } from './SubjectPage';
import { ChapterPage } from './ChapterPage';
import { dropRetiredRecords } from '../../lib/retiredContent';
import { fetchQuestionsSafe, isCollectionTruncated } from '../../services/dataService';
import { getStorageMode } from '../../lib/config';
import { mergeDemoQuestions } from '../../lib/pyqEnrich';
import { examMatches, findBankExamLabel } from '../../lib/pyqExamMatch';
import { PYQ_SUBJECTS } from '../../lib/pyqSubjects';
import { markingFor } from '../../lib/questionTaxonomy';
import { isDemoRecord, isDemoUser, stripDemoRecords } from '../../lib/userScope';
import {
  scopeKey,
  resetAtFor,
  latestVerdicts,
  timeSpentSeconds,
  formatDuration,
  formatPaperTitle,
  paperShiftBadge,
  shortPaperSubjectLabel,
  subjectScopedVerdicts,
} from '../../lib/pyqStats';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { consumePyqOpen, requestAnalyticsOpen } from '../../lib/studyHandoff';
import { motion, AnimatePresence } from 'motion/react';
import { AnimatedCard, StaggerList, StaggerItem } from '../ui/animations';
import { useApp } from '../../context/AppContext';
import { SubjectName, type Question } from '../../types';
import {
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
  Play,
} from 'lucide-react';

/* ExamGoal-style PYQ home -------------------------------------------------- *
 * Levels: home (subjects/papers/stream) → subject page → chapter page.
 * Everything is painted with this app's theme tokens (slate surfaces, blue
 * primary, tinted accent chips) so the light-mode remap keeps working. */

const SUBJECTS = PYQ_SUBJECTS;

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
    English: { chip: 'bg-amber-950/60 border-amber-500/30 text-amber-300', icon: <BookOpen className="w-5 h-5" aria-hidden="true" /> },
    'English Proficiency': { chip: 'bg-amber-950/60 border-amber-500/30 text-amber-300', icon: <BookOpen className="w-5 h-5" aria-hidden="true" /> },
    'Logical Reasoning': { chip: 'bg-indigo-950/60 border-indigo-500/30 text-indigo-300', icon: <Layers className="w-5 h-5" aria-hidden="true" /> },
    Aptitude: { chip: 'bg-orange-950/60 border-orange-500/30 text-orange-300', icon: <Target className="w-5 h-5" aria-hidden="true" /> },
    // Class 6–10 ka NCERT Science (Library/Store me tag hota hai) — PYQ ke
    // subject chips me nahi, par Record<SubjectName> complete rehna chahiye.
    Science: {
      chip: 'bg-teal-950/60 border-teal-500/30 text-teal-300',
      icon: <Atom className="w-5 h-5" aria-hidden="true" />,
    },
  };

const statChip =
  'rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 font-medium text-slate-300';

interface PaperSubjectCount {
  subject: SubjectName;
  count: number;
}

interface PaperEntry {
  label: string;
  shift?: string;
  count: number;
  subjects: number;
  totalMarks: number;
  subjectCounts: PaperSubjectCount[];
  correct: number;
  wrong: number;
  solved: number;
  left: number;
  solvedPct: number;
  accuracy: number | null;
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
    hydrateQuestions,
    questionBankStatus,
    setCurrentView,
  } = useApp();
  const { events, rows, put, startPractice } = usePreparation();

  /** Demo questions are strictly for demo accounts. Older versions cached
   *  q_bio_1 under real accounts and mislabelled it as a NEET 2024 PYQ. */
  const bank = useMemo(
    () => isDemoUser(currentUser) ? mergeDemoQuestions(questions) : stripDemoRecords(questions, currentUser),
    [questions, currentUser.id, currentUser.email],
  );

  const [tab, setTab] = useState<'subjects' | 'mocks'>('subjects');
  /**
   * Cross-screen handoff: revision deck / formula sheet / mistake notebook
   * "isi chapter ke PYQ kholo" bol sakte hain. Request ek baar mount par
   * padhi jaati hai aur seedha usi chapter (ya subject) par le jaati hai —
   * warna user home par land karke khud dhoondhta rehta tha.
   */
  const pendingOpen = useRef(consumePyqOpen());
  const [level, setLevel] = useState<Level>(() => {
    const req = pendingOpen.current;
    const subject =
      req?.subject && (SUBJECTS as string[]).includes(req.subject)
        ? (req.subject as SubjectName)
        : null;
    if (subject && req?.chapter) return { t: 'chapter', subject, chapter: req.chapter };
    if (subject) return { t: 'subject', subject };
    return { t: 'home' };
  });
  const [menuOpen, setMenuOpen] = useState<SubjectName | null>(null);
  const [statsTarget, setStatsTarget] = useState<SubjectName | null>(null);
  const [hoveredStats, setHoveredStats] = useState<SubjectName | null>(null);
  const [statsAnchorRect, setStatsAnchorRect] = useState<{
    top: number;
    bottom: number;
    right: number;
  } | null>(null);
  const statsHoverTimer = React.useRef<number | null>(null);
  const openStatsHover = (subject: SubjectName, el: HTMLElement | null) => {
    if (statsHoverTimer.current) window.clearTimeout(statsHoverTimer.current);
    if (el) {
      const r = el.getBoundingClientRect();
      setStatsAnchorRect({ top: r.top, bottom: r.bottom, right: r.right });
    }
    statsHoverTimer.current = window.setTimeout(() => setHoveredStats(subject), 120);
  };
  const cancelStatsClose = () => {
    if (statsHoverTimer.current) window.clearTimeout(statsHoverTimer.current);
  };
  const closeStatsHover = () => {
    if (statsHoverTimer.current) window.clearTimeout(statsHoverTimer.current);
    statsHoverTimer.current = window.setTimeout(() => setHoveredStats(null), 120);
  };
  const [builderOpen, setBuilderOpen] = useState(false);
  // Escape closes the test builder.
  useEscapeClose(builderOpen, () => setBuilderOpen(false));
  // Escape closes the chapter statistics modal.
  useEscapeClose(statsTarget !== null, () => setStatsTarget(null));
  const [builderPrefill, setBuilderPrefill] = useState<Partial<TestTemplate> | undefined>();

  /** The home filter panel is gone — the chapter flow owns filtering now,
   *  so the exam scope simply follows the app-wide current exam.
   *  Student ka exam profile se lock hota hai, par admin bank me label thoda
   *  alag ho sakta hai ('NEET' vs 'NEET UG', 'JEE Mains' vs 'JEE Main'). Pehle
   *  EXACT match tha — us case me student ko EK bhi question nahi dikhta tha
   *  (admin panel ko dikhta tha). Ab: exact label bank me ho to wahi, warna
   *  tolerant match se bank ka asli label use karo. */
  const selectedExam = currentExam;
  const isNeetExam = examMatches(selectedExam, 'NEET UG');
  /** Exam switch (navbar / profile) while a subject or chapter page is open:
   *  that page belongs to the OLD exam (a NEET student has no Mathematics
   *  chapter), so go back to the explorer home for the new exam. */
  const lastExamRef = useRef(selectedExam);
  useEffect(() => {
    if (lastExamRef.current === selectedExam) return;
    lastExamRef.current = selectedExam;
    setLevel({ t: 'home' });
    setMenuOpen(null);
    setStatsTarget(null);
  }, [selectedExam]);
  const effectiveExam = useMemo(() => {
    if (String(selectedExam) === 'All') return 'All';
    if (bank.some((q) => q.examType === selectedExam)) return selectedExam;
    return (
      findBankExamLabel(
        bank.map((q) => q.examType).filter(Boolean) as string[],
        selectedExam,
      ) ?? selectedExam
    );
  }, [bank, selectedExam]);

  const [completeExamBank, setCompleteExamBank] = useState<{ exam: string; rows: Question[] } | null>(null);
  useEffect(() => {
    // The shared context reads the bank with a bounded, paged query (5,000
    // rows). Past that bound the snapshot is TRUNCATED — and the rows that fall
    // off are the ones sorted last, which is exactly where freshly uploaded
    // PYQs land. That is why a new upload showed in the admin panel (narrow,
    // filtered reads) but never in this explorer. Whenever the bank is
    // truncated, re-read the selected exam subject-by-subject so every paper is
    // present regardless of how large the bank has grown.
    if (getStorageMode() !== 'supabase') {
      setCompleteExamBank(null);
      return;
    }
    // The boot-time questions read is capped at 5,000 rows. For JEE Main the
    // installed bank is ~15,000 rows, so the boot snapshot is ALWAYS short —
    // and because of RLS / cold-start timing the length check can sit just
    // below 5,000 while still being truncated. Always do a subject-scoped
    // re-read (10,000 rows per subject, i.e. up to 30k) for JEE Main so every
    // PYQ is loaded regardless of how the boot read landed. For other exams,
    // fall back to the earlier heuristic: re-read when truncated OR the bank
    // is already large enough to risk truncation.
    // With the compact bank feed (src/services/pyqBank.ts) the shared context
    // already holds EVERY question's id + tags for the current exam, so no
    // re-read is needed — and the old one moved ~15 MB per visit. The
    // subject-by-subject re-read survives only as the fallback for a deploy
    // that is behind migration 20261007090000 (no `pyq_bank_stubs` RPC).
    const needsFullReread =
      questionBankStatus === 'fallback' &&
      (selectedExam === 'JEE Main' ||
        isCollectionTruncated('questions') ||
        questions.length >= 4000);
    if (!needsFullReread) {
      setCompleteExamBank(null);
      return;
    }
    let active = true;
    const exam = effectiveExam;
    const load = async (): Promise<Question[]> => {
      // Subject-scoped reads get a 10,000-row bound each, which covers every
      // subject in the 15k ExamGOAL bank and leaves headroom for more.
      const perSubject = await Promise.all(
        SUBJECTS.map((s) => fetchQuestionsSafe(exam, s)),
      );
      const merged = new Map<string, Question>();
      for (const rows of perSubject) for (const q of rows) merged.set(q.id, q);
      // A question with no subject (or a subject outside this list) would be
      // invisible otherwise — pick those up with one unscoped exam read.
      for (const q of await fetchQuestionsSafe(exam)) merged.set(q.id, q);
      return [...merged.values()];
    };
    void load()
      .then((rows) => {
        if (!active || !rows.length) return;
        setCompleteExamBank({
          exam: selectedExam,
          rows: isDemoUser(currentUser) ? rows : stripDemoRecords(rows, currentUser),
        });
      })
      // The chapter list is already on screen from the directory rows; a failed
      // bank expansion must not surface as an unhandled rejection.
      .catch(() => { /* keep the rows we already have */ });
    return () => { active = false; };
  }, [selectedExam, effectiveExam, questions.length, currentUser.id, currentUser.email, questionBankStatus]);

  const attempts = useMemo(
    () => ownAttempts(testAttempts, currentUser.id),
    [testAttempts, currentUser.id],
  );

  const directoryQuestions = useMemo(() => {
    // Union, not replacement: the scoped re-read is the authoritative server
    // copy, but the local bank can still hold rows that have not been read back
    // yet (a question this device just uploaded). Dropping either one made
    // questions disappear from this screen.
    const merged = new Map<string, Question>();
    for (const q of bank) if (examMatches(q.examType, effectiveExam)) merged.set(q.id, q);
    if (completeExamBank !== null && examMatches(completeExamBank.exam, selectedExam)) {
      for (const q of completeExamBank.rows) merged.set(q.id, q);
    }
    // Retired practice rows (see src/lib/retiredContent.ts) never reach any PYQ view.
    const rows = dropRetiredRecords([...merged.values()]);
    // Even a demo account must not mistake the hardcoded q_bio_1 for a
    // verified 2024 NEET PYQ. Keep demo examples out of NEET paper/test views.
    return isNeetExam ? rows.filter((q) => !isDemoRecord(q)) : rows;
  }, [bank, selectedExam, effectiveExam, isNeetExam, completeExamBank]);

  const subjectCards = useMemo(
    () =>
      SUBJECTS.map((subject) => {
        const qs = directoryQuestions.filter((q) => q.subject === subject);
        if (!qs.length) return null;
        const ys = qs.map((q) => q.year).filter(Boolean);
        const qIds = new Set(qs.map((q) => q.id));
        const subEvents = events.filter((e) => qIds.has(e.questionId));
        const attempted = new Set(subEvents.map((e) => e.questionId)).size;
        const correct = subEvents.filter((e) => e.correct).length;
        const accuracy = subEvents.length > 0 ? Math.round((correct / subEvents.length) * 100) : 0;

        const chapterCounts = new Map<string, number>();
        for (const q of qs) {
          const ch = q.chapter || 'General';
          chapterCounts.set(ch, (chapterCounts.get(ch) ?? 0) + 1);
        }
        const topChapters = [...chapterCounts.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([name, count]) => ({
            name,
            count,
            pct: Math.max(8, Math.round((count / qs.length) * 100)),
          }));

        return {
          subject,
          total: qs.length,
          chapters: chapterCounts.size,
          lo: ys.length ? Math.min(...ys) : 0,
          hi: ys.length ? Math.max(...ys) : 0,
          attempted,
          accuracy,
          topChapters,
        };
      }).filter(Boolean) as {
    subject: SubjectName;
    total: number;
    chapters: number;
    lo: number;
    hi: number;
    attempted: number;
    accuracy: number;
    topChapters: { name: string; count: number; pct: number }[];
  }[],
    [directoryQuestions, events],
  );

  const paperVerdicts = useMemo(
    () => subjectScopedVerdicts(directoryQuestions, events, attempts, rows),
    [directoryQuestions, events, attempts, rows],
  );

  const yearSections = useMemo(() => {
    const marksPerQuestion = markingFor(effectiveExam).marksPerQuestion;
    const subjectOrder = new Map<string, number>(
      SUBJECTS.map((s, idx) => [s, idx]),
    );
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
          .map(([label, pqs]) => {
            const perSubj = new Map<SubjectName, number>();
            let correct = 0;
            let wrong = 0;
            for (const q of pqs) {
              perSubj.set(q.subject, (perSubj.get(q.subject) ?? 0) + 1);
              const v = paperVerdicts.get(q.id);
              if (v) {
                if (v.correct) correct++;
                else wrong++;
              }
            }
            const subjectCounts: PaperSubjectCount[] = [...perSubj.entries()]
              .sort(
                (a, b) =>
                  (subjectOrder.get(a[0]) ?? 99) -
                  (subjectOrder.get(b[0]) ?? 99),
              )
              .map(([subject, count]) => ({ subject, count }));
            const solved = correct + wrong;
            const count = pqs.length;
            return {
              label,
              shift: pqs.some((q) => q.shiftOrSet) ? label : undefined,
              count,
              subjects: perSubj.size,
              totalMarks: Math.round(count * marksPerQuestion * 100) / 100,
              subjectCounts,
              correct,
              wrong,
              solved,
              left: Math.max(0, count - solved),
              solvedPct: count ? Math.round((solved / count) * 100) : 0,
              accuracy: solved ? Math.round((correct / solved) * 100) : null,
            };
          })
          .sort((a, b) => a.label.localeCompare(b.label));
        return { year, total: yqs.length, papers };
      });
  }, [directoryQuestions, effectiveExam, paperVerdicts]);

  const paperQuestions = (year: number, paper: PaperEntry) =>
    directoryQuestions.filter(
      (q) => q.year === year && (q.shiftOrSet || '') === (paper.shift ?? ''),
    );
  const runPaper = (year: number, paper: PaperEntry) => {
    const qs = paperQuestions(year, paper);
    if (!qs.length) return;
    try {
      // startPractice hydrates stub rows (text only, never answers) before
      // the paper opens; the hover prefetch below usually makes that instant.
      startPractice(qs, `${year} · ${paper.label}`);
    } catch (e) {
      logger.warn('practice start failed', e);
    }
  };
  /** Open the Analytics tab focused on this exact shift paper's solve status. */
  const openPaperStats = (year: number, paper: PaperEntry) => {
    const qs = paperQuestions(year, paper);
    requestAnalyticsOpen({
      tab: 'performance',
      paper: {
        exam: effectiveExam,
        year,
        label: paper.label,
        shift: paper.shift,
        questionStubs: qs.map((q) => ({
          id: q.id,
          subject: q.subject,
          chapter: q.chapter,
        })),
      },
    });
    if (typeof setCurrentView === 'function') {
      setCurrentView('analytics');
    }
  };
  /** Warm the text for a paper the student is hovering / focusing — cheap after the stub feed. */
  const prefetchPaper = (year: number, paper: PaperEntry) => {
    if (typeof hydrateQuestions !== 'function') return;
    const qs = paperQuestions(year, paper);
    if (qs.length && qs.length <= 400) void hydrateQuestions(qs).catch(() => {});
  };

  /** Chapter page shows question text: hydrate that chapter's rows on entry. */
  const [chapterHydrating, setChapterHydrating] = useState(false);
  // A failed hydration used to be swallowed: the chapter opened, the spinner
  // stopped, and every question row stayed blank with no explanation and no way
  // to try again — indistinguishable from "this chapter has no questions".
  const [chapterHydrateFailed, setChapterHydrateFailed] = useState(false);
  const [chapterHydrateAttempt, setChapterHydrateAttempt] = useState(0);
  useEffect(() => {
    if (level.t !== 'chapter' || typeof hydrateQuestions !== 'function') return;
    const rows = directoryQuestions.filter(
      (q) => q.subject === level.subject && q.chapter === level.chapter && !q.questionText,
    );
    if (!rows.length) return;
    let active = true;
    setChapterHydrating(true);
    setChapterHydrateFailed(false);
    hydrateQuestions(rows)
      .catch(() => { if (active) setChapterHydrateFailed(true); })
      .finally(() => { if (active) setChapterHydrating(false); });
    return () => { active = false; };
  }, [level.t, level.t === 'chapter' ? level.subject : '', level.t === 'chapter' ? level.chapter : '', directoryQuestions.length, chapterHydrateAttempt]);


  /** ExamGoal statistics popover payload (subject scope, reset-aware). */
  const statsData = useMemo(() => {
    if (!statsTarget) return null;
    const qs = directoryQuestions.filter((q) => q.subject === statsTarget);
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
  }, [statsTarget, directoryQuestions, rows, events, attempts]);

  const scope = directoryQuestions;
  const stats = questionStats(scope, events, attempts);

  /* ---------------------------------------------------- deeper levels */
  if (level.t === 'subject') {
    const subjectQs = directoryQuestions.filter((q) => q.subject === level.subject);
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
          onPrefetchChapter={(ch) => {
            if (typeof hydrateQuestions !== 'function') return;
            const rows = subjectQs.filter((q) => q.chapter === ch && !q.questionText);
            if (rows.length && rows.length <= 400) void hydrateQuestions(rows).catch(() => {});
          }}
        />
      </div>
    );
  }
  if (level.t === 'chapter') {
    const chapterQs = directoryQuestions.filter(
      (q) => q.subject === level.subject && q.chapter === level.chapter,
    );
    return (
      <div className="max-w-7xl mx-auto pb-10">
        <PrepSyncNotice />
        {chapterHydrating && (
          <p role="status" className="mb-2 text-xs text-slate-400">Loading questions…</p>
        )}
        {!chapterHydrating && chapterHydrateFailed && (
          <div role="alert" className="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-xs text-amber-100">
            <span>Question text load nahi hua — rows khaali dikh rahi hain. Connection check karke dobara try karein.</span>
            <Button variant="secondary" size="sm" onClick={() => setChapterHydrateAttempt((n) => n + 1)}>
              Retry
            </Button>
          </div>
        )}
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

      {directoryQuestions.length === 0 && (
        <div
          role="status"
          className="p-3 rounded-xl border border-blue-500/40 bg-blue-950/40 text-sm text-blue-200 space-y-1"
        >
          <p className="font-bold text-white">No questions available yet</p>
          <p className="text-xs text-slate-300">
            {isNeetExam
              ? 'NEET-UG ke PYQ papers abhi live nahi hain. Admin verified question bank install karega, tab yahan year-wise papers, filters aur solutions dikhenge.'
              : isDemoUser(currentUser)
                ? 'Bank khaali hai; sirf labelled Computer Science demo flow dikhaya ja raha hai.'
                : 'Is exam ke liye bank mein abhi koi question nahi hai. Admin upload ke baad practice aur tests milenge.'}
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
                PYQs &amp; Practice Questions
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-black text-white mt-1">
              Previous Year Questions
            </h1>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Browse subjects, chapters and year-wise papers, or build a
              custom test. Progress survives reloads and counts checked
              answers, not solution views.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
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
          <ChipChoice selected={tab === 'subjects'} className="flex-1 justify-center" role="tab" aria-selected={tab === 'subjects'} onClick={() => setTab('subjects')}>
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            Subjects & Papers
          </ChipChoice>
          <ChipChoice selected={tab === 'mocks'} className="flex-1 justify-center" role="tab" aria-selected={tab === 'mocks'} onClick={() => setTab('mocks')}>
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            Mock Tests
          </ChipChoice>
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
            {/* Mocks tab = the PREP feed, always: PYQ Explorer itself is only reachable
                on the exam track, so there is no school feed to show here. */}
            <TestSeriesList source="prep" />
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
                      className="rounded-xl border border-slate-800 hover:border-blue-500/40 bg-slate-900 shadow-sm overflow-hidden transition-colors"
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
                            <p className="text-xs text-slate-400">
                              Chapter wise Questions with Solutions
                            </p>
                            <p className="text-xs text-slate-300 mt-1">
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
                          <div
                            className="relative"
                            onMouseEnter={(e) => openStatsHover(card.subject, e.currentTarget)}
                            onMouseLeave={closeStatsHover}
                          >
                            <Button
                              variant="secondary"
                              aria-label={`${card.subject} statistics`}
                              title={`${card.subject} statistics`}
                              onFocus={(e) => openStatsHover(card.subject, e.currentTarget.parentElement)}
                              onBlur={closeStatsHover}
                              onClick={() => {
                                setHoveredStats(null);
                                setLevel({ t: 'subject', subject: card.subject });
                              }}
                            >
                              <BarChart3 className="w-4 h-4" aria-hidden="true" />
                            </Button>
                            {typeof document !== 'undefined' &&
                              statsAnchorRect &&
                              createPortal(
                                <AnimatePresence>
                                  {hoveredStats === card.subject && (
                                    <motion.button
                                      type="button"
                                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                                      animate={{ opacity: 1, y: 0, scale: 1 }}
                                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                                      transition={{ duration: 0.16, ease: 'easeOut' }}
                                      onMouseEnter={cancelStatsClose}
                                      onMouseLeave={closeStatsHover}
                                      onClick={() => {
                                        setHoveredStats(null);
                                        setLevel({ t: 'subject', subject: card.subject });
                                      }}
                                      style={{
                                        position: 'fixed',
                                        zIndex: 9999,
                                        display: 'block',
                                        height: 'auto',
                                        right: Math.max(12, window.innerWidth - statsAnchorRect.right),
                                        ...(statsAnchorRect.bottom + 240 > window.innerHeight
                                          ? { bottom: window.innerHeight - statsAnchorRect.top + 8 }
                                          : { top: statsAnchorRect.bottom + 8 }),
                                      }}
                                      className="w-72 rounded-xl border border-slate-700/80 bg-slate-900/95 backdrop-blur-md p-3.5 text-left shadow-2xl ring-1 ring-white/5 hover:border-blue-500/50 transition-colors cursor-pointer"
                                    >
                                  <div className="flex items-center justify-between mb-2.5">
                                    <span className="text-xs font-semibold text-slate-100">
                                      {card.subject} · Quick Stats
                                    </span>
                                    <span className="text-[11px] font-mono text-emerald-400">
                                      {card.attempted}/{card.total} Done
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-3.5">
                                    {/* Left: Animated Accuracy Donut Ring */}
                                    <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                                      <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                                        <circle
                                          cx="32"
                                          cy="32"
                                          r="26"
                                          fill="none"
                                          stroke="currentColor"
                                          strokeWidth="6"
                                          className="text-slate-800"
                                        />
                                        <motion.circle
                                          cx="32"
                                          cy="32"
                                          r="26"
                                          fill="none"
                                          stroke="currentColor"
                                          strokeWidth="6"
                                          strokeLinecap="round"
                                          strokeDasharray={2 * Math.PI * 26}
                                          initial={{ strokeDashoffset: 2 * Math.PI * 26 }}
                                          animate={{
                                            strokeDashoffset:
                                              2 * Math.PI * 26 * (1 - card.accuracy / 100),
                                          }}
                                          transition={{ duration: 0.55, ease: 'easeOut' }}
                                          className="text-emerald-400"
                                        />
                                      </svg>
                                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                                        <span className="text-xs font-bold text-white leading-none">
                                          {card.accuracy}%
                                        </span>
                                        <span className="text-[9px] text-slate-400 mt-0.5">
                                          Accuracy
                                        </span>
                                      </div>
                                    </div>

                                    {/* Right: Top 3 Chapters */}
                                    <div className="flex-1 min-w-0 space-y-2">
                                      {card.topChapters.map((ch, idx) => (
                                        <div key={ch.name} className="space-y-0.5">
                                          <div className="flex items-center justify-between gap-1.5 text-[11px]">
                                            <span className="truncate text-slate-200 font-medium">
                                              {ch.name}
                                            </span>
                                            <span className="shrink-0 font-mono text-slate-400 text-[10px]">
                                              {ch.count}
                                            </span>
                                          </div>
                                          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                                            <motion.div
                                              initial={{ width: 0 }}
                                              animate={{ width: `${ch.pct}%` }}
                                              transition={{
                                                duration: 0.45,
                                                delay: idx * 0.06,
                                                ease: 'easeOut',
                                              }}
                                              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400"
                                            />
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>

                                  <div className="mt-3 pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-blue-400 font-medium">
                                    <span>Click to open full analytics</span>
                                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                                  </div>
                                </motion.button>
                              )}
                            </AnimatePresence>,
                                document.body,
                              )}
                          </div>
                          <div className="relative">
                            <Button variant="secondary" aria-label={`${card.subject} menu`} aria-haspopup="menu" aria-expanded={menuOpen === card.subject} title={`${card.subject} menu`} onClick={() =>
                                setMenuOpen(
                                  menuOpen === card.subject
                                    ? null
                                    : card.subject,
                                )
                              }>
                              <MoreHorizontal
                                className="w-4 h-4"
                                aria-hidden="true"
                              />
                            </Button>
                            <AnimatePresence>
                              {menuOpen === card.subject && (
                                <>
                                  <Button variant="ghost"
                                    data-structural=""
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
                                    <Chip role="menuitem" aria-pressed={undefined} className="w-full justify-start" onClick={() => {
                                        setMenuOpen(null);
                                        setStatsTarget(card.subject);
                                      }}>
                                      <BarChart3
                                        className="w-3.5 h-3.5 text-blue-400"
                                        aria-hidden="true"
                                      />
                                      View Statistics
                                    </Chip>
                                    <Chip role="menuitem" aria-pressed={undefined} className="w-full justify-start" onClick={() => {
                                        setMenuOpen(null);
                                        setLevel({
                                          t: 'subject',
                                          subject: card.subject,
                                        });
                                      }}>
                                      <BookOpen
                                        className="w-3.5 h-3.5 text-blue-400"
                                        aria-hidden="true"
                                      />
                                      Explore chapters
                                    </Chip>
                                  </motion.div>
                                </>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                      </div>
                      <Button variant="secondary" className="w-full justify-between" onClick={() =>
                          setLevel({ t: 'subject', subject: card.subject })
                        }>
                        Explore chapters
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Button>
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
              <div className="space-y-3">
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
                        <p className="text-xs text-slate-400">{f.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-col items-center gap-1.5 pt-1 text-center">
                  <Button variant="primary" onClick={() => { setBuilderPrefill(undefined); setBuilderOpen(true); }}>
                    Start Creating
                  </Button>
                  <p className="text-xs text-slate-400">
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
                      <p className="text-xs text-slate-400">
                        {section.papers.length} papers · {section.total}{' '}
                        questions
                      </p>
                    </div>
                  </div>
                  <StaggerList className="grid gap-3 xl:grid-cols-2">
                    {section.papers.map((paper) => {
                      const badge = paperShiftBadge(paper.label, paper.shift);
                      const badgeClass =
                        badge?.kind === 'morning'
                          ? 'bg-amber-950/60 border-amber-500/30 text-amber-300'
                          : badge?.kind === 'evening'
                            ? 'bg-indigo-950/60 border-indigo-500/30 text-indigo-300'
                            : 'bg-sky-950/60 border-sky-500/30 text-sky-300';
                      return (
                        <StaggerItem key={paper.label}>
                          <AnimatedCard
                            lift={-3}
                            className="rounded-2xl border border-slate-750 bg-slate-900 p-4 sm:p-5 shadow-sm hover:border-blue-500/40 transition-colors"
                          >
                            <div className="grid gap-4 sm:grid-cols-[1.18fr_1fr] sm:items-center">
                              {/* Left: Paper Identity, Marks & Subject Breakdown */}
                              <div className="flex flex-col justify-between gap-2.5 min-w-0">
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h3
                                      className="text-base sm:text-lg font-extrabold tracking-tight text-slate-100"
                                      title={paper.label}
                                    >
                                      {formatPaperTitle(paper.label)}
                                    </h3>
                                    {badge && (
                                      <span
                                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
                                      >
                                        {badge.text}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-400">
                                    {paper.count}{' '}
                                    {paper.count === 1 ? 'Question' : 'Questions'} ·{' '}
                                    {paper.totalMarks} Marks · {paper.subjects}{' '}
                                    {paper.subjects === 1 ? 'Subject' : 'Subjects'}
                                  </p>
                                </div>

                                {paper.subjectCounts.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                    {paper.subjectCounts.map((entry) => (
                                      <span
                                        key={entry.subject}
                                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                          subjectAccent[entry.subject]?.chip ?? statChip
                                        }`}
                                      >
                                        {shortPaperSubjectLabel(entry.subject)} ·{' '}
                                        {entry.count}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Right: Live Solve Status, Segmented Bar & Actions */}
                              <div className="flex flex-col gap-2.5 border-t border-slate-800 pt-3.5 sm:border-t-0 sm:pt-0 sm:border-l sm:pl-4 min-w-0">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <span className="text-xs font-medium text-slate-300">
                                    <span className="font-bold text-slate-100">
                                      {paper.solved} / {paper.count}
                                    </span>{' '}
                                    Solved ({paper.solvedPct}%)
                                  </span>
                                  <span
                                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                      paper.accuracy !== null
                                        ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-300'
                                        : 'bg-slate-800/80 border-slate-700 text-slate-400'
                                    }`}
                                  >
                                    {paper.accuracy !== null
                                      ? `${paper.accuracy}% Accuracy`
                                      : 'Not Started'}
                                  </span>
                                </div>

                                <div
                                  className="h-2 w-full rounded-full bg-slate-800 overflow-hidden flex gap-0.5"
                                  role="progressbar"
                                  aria-label={`${paper.label} solve progress`}
                                  aria-valuemin={0}
                                  aria-valuemax={paper.count}
                                  aria-valuenow={paper.solved}
                                >
                                  {paper.correct > 0 && (
                                    <div
                                      className="h-full rounded-full bg-emerald-500 transition-all"
                                      style={{
                                        width: `${(paper.correct / paper.count) * 100}%`,
                                      }}
                                    />
                                  )}
                                  {paper.wrong > 0 && (
                                    <div
                                      className="h-full rounded-full bg-rose-500 transition-all"
                                      style={{
                                        width: `${(paper.wrong / paper.count) * 100}%`,
                                      }}
                                    />
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                                  <span className="inline-flex items-center gap-1.5">
                                    <span
                                      className="h-2 w-2 rounded-full bg-emerald-500 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>{paper.correct} Correct</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1.5">
                                    <span
                                      className="h-2 w-2 rounded-full bg-rose-500 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>{paper.wrong} Wrong</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1.5">
                                    <span
                                      className="h-2 w-2 rounded-full bg-slate-400 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>{paper.left} Left</span>
                                  </span>
                                </div>

                                <div className="flex items-center gap-2 pt-0.5">
                                  <Button
                                    variant="primary"
                                    className="flex-1"
                                    onClick={() => runPaper(section.year, paper)}
                                    onMouseEnter={() =>
                                      prefetchPaper(section.year, paper)
                                    }
                                    onFocus={() =>
                                      prefetchPaper(section.year, paper)
                                    }
                                  >
                                    <Play
                                      className="w-3.5 h-3.5 fill-current"
                                      aria-hidden="true"
                                    />
                                    Practice
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    aria-label={`${paper.label} stats`}
                                    title={`Open ${paper.label} status in Analytics`}
                                    onClick={() =>
                                      openPaperStats(section.year, paper)
                                    }
                                  >
                                    <BarChart3
                                      className="w-3.5 h-3.5"
                                      aria-hidden="true"
                                    />
                                    Stats
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </AnimatedCard>
                        </StaggerItem>
                      );
                    })}
                  </StaggerList>
                </div>
              ))}
              {yearSections.length === 0 && (
                <div className="p-6 rounded-xl border border-slate-800 bg-slate-900 text-center text-sm text-slate-400">
                  {isNeetExam
                    ? 'NEET-UG ke PYQ papers abhi live nahi hain. Admin verified question bank install karega, tab yahan year-wise papers dikhenge.'
                    : 'No papers available yet — year-wise papers appear here as questions sync.'}
                </div>
              )}
            </section>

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
            <Button variant="ghost"
              data-structural=""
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
                <Button variant="ghost" aria-label="Close statistics" onClick={() => setStatsTarget(null)} title="Close">
                  <X className="w-4 h-4" aria-hidden="true" />
                </Button>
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
              <Button variant="danger" className="w-full" onClick={() =>
                  put('reset', scopeKey(['subject', statsData.subject]), {
                    at: new Date().toISOString(),
                  })
                }>
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset Progress
              </Button>
              <p className="rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-300">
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
            <Button variant="ghost"
              data-structural=""
              tabIndex={-1}
              aria-label="Close test builder"
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm cursor-default"
              onClick={() => { setBuilderOpen(false); setBuilderPrefill(undefined); }}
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
                <Button variant="ghost" aria-label="Close custom test builder" onClick={() => { setBuilderOpen(false); setBuilderPrefill(undefined); }} title="Close">
                  <X className="w-4 h-4" aria-hidden="true" />
                </Button>
              </div>
              <CustomTestBuilder
                questionBank={isNeetExam ? directoryQuestions : undefined}
                initialFilters={builderPrefill}
                startExpanded={Boolean(builderPrefill)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
