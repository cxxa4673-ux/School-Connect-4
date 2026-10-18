import { logger } from '../../lib/logger';
import { usePreparation } from '../../context/PreparationContext';
import { chapterKey, questionStats, ownAttempts, type TestTemplate } from '../../lib/preparation';
import { button, PrepSyncNotice } from '../preparation/PrepUI';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { CustomTestBuilder } from '../preparation/CustomTestBuilder';
import { TestSeriesList } from '../test-engine/TestSeriesList';
import { SubjectPage } from './SubjectPage';
import { ChapterPage } from './ChapterPage';
import { dropRetiredRecords } from '../../lib/retiredContent';
import { fetchQuestionsSafe, isCollectionTruncated } from '../../services/dataService';
import { getStorageMode } from '../../lib/config';
import { mergeDemoQuestions } from '../../lib/pyqEnrich';
import { examMatches, findBankExamLabel } from '../../lib/pyqExamMatch';
import { isDemoRecord, isDemoUser, stripDemoRecords } from '../../lib/userScope';
import {
  scopeKey,
  resetAtFor,
  latestVerdicts,
  timeSpentSeconds,
  formatDuration,
} from '../../lib/pyqStats';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { consumePyqOpen } from '../../lib/studyHandoff';
import { motion, AnimatePresence } from 'motion/react';
import {
  AnimatedCard,
  AnimatedButton,
  StaggerList,
  StaggerItem,
} from '../ui/animations';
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
      chip: 'chip chip-phys',
      icon: <Atom className="w-5 h-5" aria-hidden="true" />,
    },
    Chemistry: {
      chip: 'chip chip-chem',
      icon: <FlaskConical className="w-5 h-5" aria-hidden="true" />,
    },
    Mathematics: {
      chip: 'chip chip-quiet',
      icon: <Sigma className="w-5 h-5" aria-hidden="true" />,
    },
    Biology: {
      chip: 'chip chip-sci',
      icon: <Leaf className="w-5 h-5" aria-hidden="true" />,
    },
    'Computer Science': {
      chip: 'chip chip-quiet',
      icon: <Cpu className="w-5 h-5" aria-hidden="true" />,
    },
    // Class 6–10 ka NCERT Science (Library/Store me tag hota hai) — PYQ ke
    // subject chips me nahi, par Record<SubjectName> complete rehna chahiye.
    Science: {
      chip: 'chip chip-sci',
      icon: <Atom className="w-5 h-5" aria-hidden="true" />,
    },
  };

const statChip = 'chip chip-quiet';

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
    hydrateQuestions,
    questionBankStatus,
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
  const [builderOpen, setBuilderOpen] = useState(false);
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
    void load().then((rows) => {
      if (!active || !rows.length) return;
      setCompleteExamBank({
        exam: selectedExam,
        rows: isDemoUser(currentUser) ? rows : stripDemoRecords(rows, currentUser),
      });
    });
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
    [directoryQuestions],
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
  /** Warm the text for a paper the student is hovering / focusing — cheap after the stub feed. */
  const prefetchPaper = (year: number, paper: PaperEntry) => {
    if (typeof hydrateQuestions !== 'function') return;
    const qs = paperQuestions(year, paper);
    if (qs.length && qs.length <= 400) void hydrateQuestions(qs).catch(() => {});
  };

  /** Chapter page shows question text: hydrate that chapter's rows on entry. */
  const [chapterHydrating, setChapterHydrating] = useState(false);
  useEffect(() => {
    if (level.t !== 'chapter' || typeof hydrateQuestions !== 'function') return;
    const rows = directoryQuestions.filter(
      (q) => q.subject === level.subject && q.chapter === level.chapter && !q.questionText,
    );
    if (!rows.length) return;
    let active = true;
    setChapterHydrating(true);
    hydrateQuestions(rows)
      .catch(() => {})
      .finally(() => { if (active) setChapterHydrating(false); });
    return () => { active = false; };
  }, [level.t, level.t === 'chapter' ? level.subject : '', level.t === 'chapter' ? level.chapter : '', directoryQuestions.length]);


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
          <p role="status" className="mb-2 gb-note">Loading questions…</p>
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
        <div role="status" className="card-desk space-y-1">
          <p className="font-semibold text-[var(--ink)]">No questions available yet</p>
          <p className="gb-note">
            {isNeetExam
              ? 'NEET-UG ke PYQ papers abhi live nahi hain. Admin verified question bank install karega, tab yahan year-wise papers, filters aur solutions dikhenge.'
              : isDemoUser(currentUser)
                ? 'Bank khaali hai; sirf labelled Computer Science demo flow dikhaya ja raha hai.'
                : 'Is exam ke liye bank mein abhi koi question nahi hai. Admin upload ke baad practice aur tests milenge.'}
          </p>
        </div>
      )}

      {/* header */}
      <section className="page-head">
        <div className="page-head-text">
          <p className="eyebrow">PYQ Practice Bank</p>
          <h1 className="page-title">Previous Year Questions</h1>
          <p className="lede">
            Browse subjects, chapters and year-wise papers, or build a custom
            test. Progress survives reloads and counts checked answers, not
            solution views.
          </p>
        </div>
        <div className="page-head-actions flex-wrap items-center">
          <span className={statChip}>{stats.total} questions</span>
          <span className={statChip}>{stats.attempted} attempted</span>
          <span className={statChip}>
            Accuracy: {stats.accuracy === null ? '—' : `${stats.accuracy}%`}
          </span>
          <span className={statChip}>{stats.coverage}% coverage</span>
        </div>
      </section>

      {/* tabs — normal page flow (scrolls away like everything else) */}
      <div className="seg seg-sm w-fit" role="group" aria-label="PYQ sections">
        <button
          type="button"
          className="seg-btn"
          aria-pressed={tab === 'subjects'}
          onClick={() => setTab('subjects')}
        >
          <Layers className="ic" aria-hidden="true" />
          Subjects &amp; Papers
        </button>
        <button
          type="button"
          className="seg-btn"
          aria-pressed={tab === 'mocks'}
          onClick={() => setTab('mocks')}
        >
          <Clock className="ic" aria-hidden="true" />
          Mock Tests
        </button>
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
                      className="card-desk flex h-full flex-col gap-3"
                    >
                      <div className="card-desk-head mb-0">
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center ${subjectAccent[card.subject].chip}`}
                          >
                            {subjectAccent[card.subject].icon}
                          </span>
                          <div className="min-w-0">
                            <h2 className="card-title truncate">
                              {card.subject}
                            </h2>
                            <p className="gb-note">
                              Chapter wise Questions with Solutions
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            className="btn btn-quiet btn-sm"
                            aria-label={`${card.subject} statistics`}
                            title={`${card.subject} statistics`}
                            onClick={() => setStatsTarget(card.subject)}
                          >
                            <BarChart3 className="ic" aria-hidden="true" />
                          </button>
                          <div className="relative">
                            <button
                              type="button"
                              className="btn btn-quiet btn-sm"
                              aria-label={`${card.subject} menu`}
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
                              <MoreHorizontal className="ic" aria-hidden="true" />
                            </button>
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
                                    className="dropdown-menu gb-open"
                                  >
                                    <button
                                      type="button"
                                      role="menuitem"
                                      className="dropdown-item"
                                      onClick={() => {
                                        setMenuOpen(null);
                                        setStatsTarget(card.subject);
                                      }}
                                    >
                                      <BarChart3
                                        className="ic text-[var(--brand-ink)]"
                                        aria-hidden="true"
                                      />
                                      View Statistics
                                    </button>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      className="dropdown-item"
                                      onClick={() => {
                                        setMenuOpen(null);
                                        setLevel({
                                          t: 'subject',
                                          subject: card.subject,
                                        });
                                      }}
                                    >
                                      <BookOpen
                                        className="ic text-[var(--brand-ink)]"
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
                      <p className="gb-note flex flex-wrap items-center gap-x-1.5">
                        <span className="font-semibold text-[var(--ink)]">
                          Years:
                        </span>
                        <span className="font-mono">
                          {card.lo} - {card.hi}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{card.chapters} chapters</span>
                        <span aria-hidden="true">·</span>
                        <span>{card.total} Qs</span>
                      </p>
                      <div className="mt-auto flex items-center justify-end">
                        <button
                          type="button"
                          className="link-more"
                          onClick={() =>
                            setLevel({ t: 'subject', subject: card.subject })
                          }
                        >
                          Explore chapters
                          <ArrowRight className="ic" aria-hidden="true" />
                        </button>
                      </div>
                    </AnimatedCard>
                  </StaggerItem>
                ))}
              </StaggerList>
              {subjectCards.length === 0 && (
                <div className="card-desk text-center gb-note">
                  No subjects available for this exam yet — questions will
                  appear here once the bank has them.
                </div>
              )}
            </section>

            {/* create your perfect test */}
            <section aria-label="Create your perfect test" className="card-desk">
              <div className="card-desk-head">
                <div>
                  <p className="card-eyebrow">Custom practice</p>
                  <h2 className="card-title">Create your perfect test</h2>
                  <p className="gb-note mt-1">
                    Build a personalized practice session, exactly the way you
                    want.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-primary shrink-0"
                  onClick={() => {
                    setBuilderPrefill(undefined);
                    setBuilderOpen(true);
                  }}
                >
                  Start Creating
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {builderFeatures.map((f) => (
                  <div
                    key={f.title}
                    className="flex items-start gap-2 rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] p-2.5"
                  >
                    <span className="chip chip-quiet shrink-0">{f.icon}</span>
                    <div>
                      <p className="text-xs font-semibold text-[var(--ink)]">
                        {f.title}
                      </p>
                      <p className="gb-note">{f.text}</p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="card-foot-note">
                <Save className="ic" aria-hidden="true" />
                Uses your PYQ bank · saved setups reuse anytime
              </p>
            </section>

            {/* papers by year */}
            <section aria-label="Papers by year" className="space-y-3">
              {yearSections.map((section) => (
                <div key={section.year} className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <span className="chip chip-quiet flex h-8 w-8 shrink-0 items-center justify-center">
                      <CalendarDays className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="text-base font-semibold text-[var(--ink)]">
                        {section.year}
                      </h2>
                      <p className="gb-note">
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
                          className="card-desk flex h-full flex-col gap-2.5"
                        >
                          <p
                            className="block w-full text-left truncate font-semibold text-[var(--ink)]"
                            title={paper.label}
                          >
                            {paper.label}
                          </p>
                          <p className="gb-note flex flex-wrap items-center gap-x-1.5">
                            <span>{paper.count} Qs</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {paper.subjects}{' '}
                              {paper.subjects === 1 ? 'subject' : 'subjects'}
                            </span>
                          </p>
                          <div className="mt-auto flex items-center justify-end">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => runPaper(section.year, paper)}
                              onMouseEnter={() => prefetchPaper(section.year, paper)}
                              onFocus={() => prefetchPaper(section.year, paper)}
                            >
                              Practice
                            </button>
                          </div>
                        </AnimatedCard>
                      </StaggerItem>
                    ))}
                  </StaggerList>
                </div>
              ))}
              {yearSections.length === 0 && (
                <div className="card-desk text-center gb-note">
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
              className="absolute inset-0 cursor-default bg-[rgba(20,30,26,0.55)] backdrop-blur-sm"
              onClick={() => setStatsTarget(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className="relative w-full max-w-md max-h-[85vh] overflow-y-auto custom-scrollbar card-desk space-y-2.5"
            >
              <header className="card-desk-head mb-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center ${subjectAccent[statsData.subject].chip}`}
                  >
                    {subjectAccent[statsData.subject].icon}
                  </span>
                  <h2 className="card-title truncate">{statsData.subject}</h2>
                </div>
                <button
                  type="button"
                  className="btn btn-quiet btn-sm"
                  aria-label="Close statistics"
                  title="Close"
                  onClick={() => setStatsTarget(null)}
                >
                  <X className="ic" aria-hidden="true" />
                </button>
              </header>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink)]">
                  Overall Progress
                </span>
                <span className="font-bold text-[var(--ink)]">
                  {statsData.progress}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[var(--surface-2)] overflow-hidden flex">
                <div
                  className="h-full bg-[var(--brand-fill)]"
                  style={{
                    width: `${
                      statsData.total
                        ? (statsData.correct / statsData.total) * 100
                        : 0
                    }%`,
                  }}
                />
                <div
                  className="h-full bg-[var(--accent-fill)]"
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
                <div className="flex items-center justify-between rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-2.5">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                    <CheckCircle2 className="ic text-[var(--brand-ink)]" aria-hidden="true" />
                    Correct Answers
                  </span>
                  <span className="text-sm font-black text-[var(--ink)]">
                    {statsData.correct}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-2.5">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                    <XCircle className="ic text-[var(--danger-ink)]" aria-hidden="true" />
                    Wrong Answers
                  </span>
                  <span className="text-sm font-black text-[var(--ink)]">
                    {statsData.wrong}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-2.5">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                    <Target className="ic text-[var(--brand-ink)]" aria-hidden="true" />
                    Accuracy Rate
                  </span>
                  <span className="text-sm font-black text-[var(--ink)]">
                    {statsData.accuracy === null
                      ? '—'
                      : `${statsData.accuracy}%`}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-2.5">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                    <Clock className="ic text-[var(--brand-ink)]" aria-hidden="true" />
                    Time Spent
                  </span>
                  <span className="text-sm font-black text-[var(--ink)]">
                    {formatDuration(statsData.spent)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-danger-text w-full"
                onClick={() =>
                  put('reset', scopeKey(['subject', statsData.subject]), {
                    at: new Date().toISOString(),
                  })
                }
              >
                <RotateCcw className="ic" aria-hidden="true" />
                Reset Progress
              </button>
              <p className="form-warn">
                <RotateCcw className="ic" aria-hidden="true" />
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
              className="absolute inset-0 cursor-default bg-[rgba(20,30,26,0.55)] backdrop-blur-sm"
              onClick={() => { setBuilderOpen(false); setBuilderPrefill(undefined); }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ type: 'spring', stiffness: 300, damping: 26 }}
              className="relative w-full max-w-3xl max-h-[85vh] overflow-y-auto custom-scrollbar card-desk"
            >
              <header className="card-desk-head">
                <h2 className="card-title">Create your perfect test</h2>
                <button
                  type="button"
                  className="btn btn-quiet btn-sm"
                  aria-label="Close custom test builder"
                  title="Close"
                  onClick={() => { setBuilderOpen(false); setBuilderPrefill(undefined); }}
                >
                  <X className="ic" aria-hidden="true" />
                </button>
              </header>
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
