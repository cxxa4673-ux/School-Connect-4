import { TemplateButton } from '../ui/TemplateButton';
import { logger } from '../../lib/logger';
import { canUserAccessView } from '../../lib/viewRoute';
import { useEscapeClose } from '../../lib/useEscapeClose';
import { usePreparation } from '../../context/PreparationContext';
import { questionStats, ownAttempts, type TestTemplate } from '../../lib/preparation';
import { button, PrepSyncNotice } from '../preparation/PrepUI';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { CustomTestBuilder } from '../preparation/CustomTestBuilder';
import { PYQMockTests } from './PYQMockTests';
import { SubjectPage } from './SubjectPage';
import { ChapterPage } from './ChapterPage';
import { dropRetiredRecords } from '../../lib/retiredContent';
import { fetchQuestionsSafe, isCollectionTruncated } from '../../services/dataService';
import { getStorageMode } from '../../lib/config';
import { mergeDemoQuestions } from '../../lib/pyqEnrich';
import { examMatches, findBankExamLabel } from '../../lib/pyqExamMatch';
import { PYQ_SUBJECTS } from '../../lib/pyqSubjects';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileTopbar } from '../mobile/MobileTopbar';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobilePillStrip, MobileSegmented, MobileRowCard, MobileBadge, MOBILE_TONES } from '../mobile/MobileLayout';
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
import { useApp } from '../../context/AppContext';
import { canSelectExam, examSwitchOptions, isSchoolOnly } from '../../lib/trackRules';
import './PYQExplorer.css';
import { SubjectName, type Question } from '../../types';
import {
  BookOpen,
  CalendarDays,
  Layers,
  Clock,
  Atom,
  FlaskConical,
  Sigma,
  Leaf,
  Cpu,
  X,
  BarChart3,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Target,
  RotateCcw,
  Play,
  Plus,
  ChevronDown,
  ChevronRight,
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

/** Phone subject cards: one plain colour per subject for the icon, bar and figure. */
const DEFAULT_SUBJECT_LOOK = { color: '#6366f1', icon: BookOpen };
const SUBJECT_LOOK: Partial<Record<SubjectName, typeof DEFAULT_SUBJECT_LOOK>> = {
  Physics: { color: '#38BDF8', icon: Atom },
  Chemistry: { color: '#a855f7', icon: FlaskConical },
  Mathematics: { color: '#00c9dc', icon: Sigma },
  Biology: { color: '#34D399', icon: Leaf },
  'Computer Science': { color: '#06b6d4', icon: Cpu },
  'Logical Reasoning': { color: '#6366f1', icon: Layers },
  Aptitude: { color: '#f97316', icon: Target },
  Science: { color: '#14b8a6', icon: Atom },
};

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

export const PYQExplorer: React.FC = () => {
  const {
    questions,
    currentUser,
    currentExam,
    testAttempts,
    hydrateQuestions,
    questionBankStatus,
    setCurrentView,
    setCurrentExam,
    enrollExam,
    availableExams,
    setIsProfileModalOpen,
  } = useApp();
  const { events, rows, put, startPractice } = usePreparation();

  /** Demo questions are strictly for demo accounts. Older versions cached
   *  q_bio_1 under real accounts and mislabelled it as a NEET 2024 PYQ. */
  const bank = useMemo(
    () =>
      isDemoUser(currentUser)
        ? mergeDemoQuestions(questions)
        : stripDemoRecords(questions, currentUser),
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
    if (subject && req?.chapter)
      return { t: 'chapter', subject, chapter: req.chapter };
    if (subject) return { t: 'subject', subject };
    return { t: 'home' };
  });
  const [statsTarget, setStatsTarget] = useState<SubjectName | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const isMobileViewport = useIsMobileViewport();
  // Escape closes the test builder.
  useEscapeClose(builderOpen, () => setBuilderOpen(false));
  // Escape closes the chapter statistics modal.
  useEscapeClose(statsTarget !== null, () => setStatsTarget(null));
  const [builderPrefill, setBuilderPrefill] = useState<
    Partial<TestTemplate> | undefined
  >();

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

  const [completeExamBank, setCompleteExamBank] = useState<{
    exam: string;
    rows: Question[];
  } | null>(null);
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
          rows: isDemoUser(currentUser)
            ? rows
            : stripDemoRecords(rows, currentUser),
        });
      })
      // The chapter list is already on screen from the directory rows; a failed
      // bank expansion must not surface as an unhandled rejection.
      .catch(() => {
        /* keep the rows we already have */
      });
    return () => {
      active = false;
    };
  }, [
    selectedExam,
    effectiveExam,
    questions.length,
    currentUser.id,
    currentUser.email,
    questionBankStatus,
  ]);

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
    for (const q of bank)
      if (examMatches(q.examType, effectiveExam)) merged.set(q.id, q);
    if (
      completeExamBank !== null &&
      examMatches(completeExamBank.exam, selectedExam)
    ) {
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
        const verdicts = latestVerdicts(
          qs,
          events,
          attempts,
          resetAtFor(rows, scopeKey(['subject', subject])),
        );
        const attempted = verdicts.size;
        const correct = [...verdicts.values()].filter((v) => v.correct).length;
        const accuracy = attempted
          ? Math.round((correct / attempted) * 100)
          : null;

        const chapterCounts = new Map<string, number>();
        for (const q of qs) {
          const ch = q.chapter || 'General';
          chapterCounts.set(ch, (chapterCounts.get(ch) ?? 0) + 1);
        }
        return {
          subject,
          total: qs.length,
          chapters: chapterCounts.size,
          attempted,
          accuracy,
        };
      }).filter(Boolean) as {
        subject: SubjectName;
        total: number;
        chapters: number;
        attempted: number;
        accuracy: number | null;
      }[],
    [directoryQuestions, events, attempts, rows],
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
    if (qs.length && qs.length <= 400)
      void hydrateQuestions(qs).catch(() => {});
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
      (q) =>
        q.subject === level.subject &&
        q.chapter === level.chapter &&
        !q.questionText,
    );
    if (!rows.length) return;
    let active = true;
    setChapterHydrating(true);
    setChapterHydrateFailed(false);
    hydrateQuestions(rows)
      .catch(() => {
        if (active) setChapterHydrateFailed(true);
      })
      .finally(() => {
        if (active) setChapterHydrating(false);
      });
    return () => {
      active = false;
    };
  }, [
    level.t,
    level.t === 'chapter' ? level.subject : '',
    level.t === 'chapter' ? level.chapter : '',
    directoryQuestions.length,
    chapterHydrateAttempt,
  ]);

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
    const subjectQs = directoryQuestions.filter(
      (q) => q.subject === level.subject,
    );
    return (
      <div className="max-w-7xl mx-auto pb-10 max-md:pb-0">
        <div className="max-md:hidden"><PrepSyncNotice /></div>
        <SubjectPage
          subject={level.subject}
          questions={subjectQs}
          onBack={() => setLevel({ t: 'home' })}
          onOpenChapter={(ch) =>
            setLevel({ t: 'chapter', subject: level.subject, chapter: ch })
          }
          onPrefetchChapter={(ch) => {
            if (typeof hydrateQuestions !== 'function') return;
            const rows = subjectQs.filter(
              (q) => q.chapter === ch && !q.questionText,
            );
            if (rows.length && rows.length <= 400)
              void hydrateQuestions(rows).catch(() => {});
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
      <div className="max-w-7xl mx-auto pb-10 max-md:pb-0">
        <div className="max-md:hidden"><PrepSyncNotice /></div>
        {chapterHydrating && (
          <p role="status" className="mb-2 text-xs text-slate-400">
            Loading questions…
          </p>
        )}
        {!chapterHydrating && chapterHydrateFailed && (
          <div
            role="alert"
            className="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-xs text-amber-100"
          >
            <span>
              Question text load nahi hua — rows khaali dikh rahi hain.
              Connection check karke dobara try karein.
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setChapterHydrateAttempt((n) => n + 1)}
            >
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
  const examOptions = examSwitchOptions(currentUser, availableExams || []);
  const canSwitchExam =
    currentUser.role !== 'student' ||
    (!isSchoolOnly(currentUser) && canSelectExam(currentUser.standardClass));
  const yearRange = yearSections.length
    ? `${yearSections[yearSections.length - 1].year} – ${yearSections[0].year}`
    : null;


  if (builderOpen) return <div className="pyq-home"><CustomTestBuilder embedded onClose={() => { setBuilderOpen(false); setBuilderPrefill(undefined); }} questionBank={directoryQuestions} initialFilters={builderPrefill}/></div>;

  return (<>{isMobileViewport && <MobileShell tone="student">
      <MobileTopbar title="Previous Year Questions" backHome />
      <MobileSegmented tone="student" items={[{id:'subjects',label:'Subject-wise',active:tab==='subjects'},{id:'mocks',label:'Papers & Mocks',active:tab==='mocks'},{id:'builder',label:'Custom Builder'}]} onSelect={id=>{if(id==='builder'){setBuilderPrefill(undefined);setBuilderOpen(true);}else setTab(id as 'subjects'|'mocks');}} />
      {tab==='subjects' ? <>
        {subjectCards.length ? <div className="space-y-2">
          {subjectCards.map(card=>{const progress=Math.round((card.attempted/Math.max(1,card.total))*100);const look=SUBJECT_LOOK[card.subject]||DEFAULT_SUBJECT_LOOK;const SubjectIcon=look.icon;return (
            <MobileCard key={card.subject} tone="student" className="flex items-center gap-2">
              <MobileButton tone="student" variant="ghost" ariaLabel={`Explore Chapters — ${card.subject}`} onClick={()=>setLevel({t:'subject',subject:card.subject})} className="!h-auto min-w-0 flex-1 !justify-start !gap-3 !border-0 !bg-transparent !p-0 text-left">
                <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border" style={{color:look.color,borderColor:`${look.color}66`,background:`${look.color}1f`}}><SubjectIcon size={20}/></span>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-sm font-bold ${MOBILE_TONES.student.text}`}>{card.subject}</span>
                  <span className={`block truncate sc-text-11 font-normal ${MOBILE_TONES.student.muted}`}>{card.chapters} Chapters · {card.attempted.toLocaleString()}/{card.total.toLocaleString()} PYQs solved</span>
                </span>
              </MobileButton>
              <MobileButton variant="ghost" ariaLabel={`${card.subject} statistics`} onClick={()=>setStatsTarget(card.subject)} className="shrink-0 !border-0 !bg-transparent !px-1 !py-1 font-mono !text-xs !font-bold">
                <span style={{color:look.color}}>{progress}%</span>
              </MobileButton>
              <ChevronRight size={16} aria-hidden="true" className={MOBILE_TONES.student.muted}/>
            </MobileCard>
          );})}
        </div> : <MobileCard tone="student"><p className={`text-center text-xs ${MOBILE_TONES.student.muted}`}>{isNeetExam?'NEET-UG PYQ papers are not available yet.':'Questions for this exam will appear when available.'}</p></MobileCard>}
      </> : yearSections.length ? <div className="space-y-3">
        {yearSections.map(section=>(
          <MobileCard key={section.year} tone="student">
            <div className="flex items-center justify-between gap-2">
              <div><h2 className="text-xs font-bold">{section.year} Shift Papers</h2><p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{section.papers.length} papers · {section.total.toLocaleString()} Qs</p></div>
            </div>
            <div className="mt-2 space-y-2">
              {section.papers.map(paper=>{const badge=paperShiftBadge(paper.label,paper.shift);return (
                <div key={paper.label} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-2.5 dark:border-slate-800">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5"><h3 className="truncate text-xs font-bold">{formatPaperTitle(paper.label)}</h3>{badge&&<MobileBadge tone="student">{badge.text}</MobileBadge>}</div>
                    <div className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{paper.count} Questions · {paper.totalMarks} Marks</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {canUserAccessView(currentUser, 'analytics') && <MobileButton variant="ghost" onClick={()=>openPaperStats(section.year, paper)}>Stats</MobileButton>}
                    <MobileButton variant="soft" onClick={()=>runPaper(section.year, paper)}>Run</MobileButton>
                  </div>
                </div>
              );})}
            </div>
          </MobileCard>
        ))}
      </div> : <MobileCard tone="student"><p className={`text-center text-xs ${MOBILE_TONES.student.muted}`}>No mock papers available yet.</p></MobileCard>}
      {statsTarget && <MobileCard tone="student" className="border-blue-500/40">
        <div className="flex items-center justify-between"><h2 className="text-sm font-bold">{statsTarget} statistics</h2><MobileButton variant="ghost" onClick={()=>setStatsTarget(null)}>Close</MobileButton></div>
        {(()=>{const card=subjectCards.find(c=>c.subject===statsTarget);return card?<div className="mt-2 grid grid-cols-1 min-[480px]:grid-cols-2 gap-2">
          <div className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-800"><div className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>Attempted</div><div className="text-sm font-bold">{card.attempted.toLocaleString()}</div></div>
          <div className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-800"><div className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>Accuracy</div><div className="text-sm font-bold">{card.accuracy===null?'—':`${card.accuracy}%`}</div></div>
        </div>:null})()}
      </MobileCard>}
    </MobileShell>}<DesktopShell className="h-full"><div className="pyq-home">
      <PrepSyncNotice />
      <header className="pyq-header">
        <div>
          <h1>Previous Year Questions</h1>
          <p>
            {stats.total.toLocaleString()} questions
            {yearRange ? ` · ${yearRange}` : ''}
          </p>
        </div>
        <div className="pyq-header-actions">
          <label className="pyq-exam">
            <CalendarDays size={16} />
            <span className="sr-only">Target exam</span>
            <select
              aria-label="Target exam"
              disabled={!canSwitchExam}
              value={selectedExam}
              onChange={(e) => {
                const exam = e.target.value as typeof currentExam;
                if (examOptions.more.includes(exam)) enrollExam?.(exam);
                else setCurrentExam?.(exam);
              }}
            >
              <optgroup label="Your exams">
                {[...new Set([selectedExam, ...examOptions.enrolled])]
                  .filter(Boolean)
                  .map((exam) => (
                    <option key={exam} value={exam}>
                      {exam}
                    </option>
                  ))}
              </optgroup>
              {examOptions.more.length > 0 && (
                <optgroup label="Add another exam">
                  {examOptions.more.map((exam) => (
                    <option key={exam} value={exam}>
                      {exam}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <ChevronDown size={14} />
          </label>
          <TemplateButton
            type="button"
            className="pyq-target"
            onClick={() => setIsProfileModalOpen?.(true)}
          >
            <Target size={16} />
            {currentUser.targetExam
              ? `${currentUser.targetExam} Target`
              : 'Set Target'}
          </TemplateButton>
          <TemplateButton
            type="button"
            className="pyq-primary"
            onClick={() => {
              setBuilderPrefill(undefined);
              setBuilderOpen(true);
            }}
          >
            <Plus size={16} /> Custom Test
          </TemplateButton>
        </div>
      </header>
      <div role="tablist" aria-label="PYQ sections" className="pyq-tabs">
        <TemplateButton
          type="button"
          role="tab"
          aria-selected={tab === 'subjects'}
          className={tab === 'subjects' ? 'active' : ''}
          onClick={() => setTab('subjects')}
        >
          Subjects &amp; Papers
        </TemplateButton>
        <TemplateButton
          type="button"
          role="tab"
          aria-selected={tab === 'mocks'}
          className={tab === 'mocks' ? 'active' : ''}
          onClick={() => setTab('mocks')}
        >
          Mock Tests
        </TemplateButton>
      </div>
      {tab === 'mocks' ? (
        <PYQMockTests />
      ) : (
        <>
          {directoryQuestions.length === 0 && (
            <div role="status" className="pyq-empty">
              <strong>No questions available yet</strong>
              <p>
                {isNeetExam
                  ? 'NEET-UG PYQ papers are not available yet.'
                  : 'Questions for this exam will appear when available.'}
              </p>
            </div>
          )}
          <section aria-label="Subjects" className="pyq-subject-section">
            <div className="pyq-section-heading">
              <h2>Subjects</h2>
              <p>
                Choose a subject to explore chapter-wise PYQs and practice sets.
              </p>
            </div>
            {subjectCards.length ? (
              <div className="pyq-subject-grid">
                {subjectCards.map((card) => {
                  const theme =
                    card.subject === 'Physics'
                      ? 'cyan'
                      : card.subject === 'Chemistry'
                        ? 'emerald'
                        : 'purple';
                  const progress = Math.round(
                    (card.attempted / card.total) * 100,
                  );
                  return (
                    <article
                      className={`pyq-subject-card pyq-${theme}`}
                      key={card.subject}
                    >
                      <div className="pyq-subject-top">
                        <div className="pyq-subject-identity">
                          <span className="pyq-subject-icon">
                            {subjectAccent[card.subject].icon}
                          </span>
                          <div>
                            <h3>{card.subject}</h3>
                            <p>
                              {card.chapters} Chapters ·{' '}
                              {card.total.toLocaleString()} Qs
                            </p>
                          </div>
                        </div>
                        <TemplateButton
                          type="button"
                          className="pyq-accuracy"
                          aria-label={`${card.subject} statistics`}
                          onClick={() => setStatsTarget(card.subject)}
                        >
                          {card.accuracy === null
                            ? '— Acc'
                            : `${card.accuracy}% Acc`}
                        </TemplateButton>
                      </div>
                      <div>
                        <div className="pyq-progress-label">
                          {progress}% solved
                        </div>
                        <div
                          className="pyq-progress"
                          role="progressbar"
                          aria-label={`${card.subject} solve progress`}
                          aria-valuemin={0}
                          aria-valuemax={card.total}
                          aria-valuenow={card.attempted}
                        >
                          <span style={{ width: `${progress}%` }} />
                        </div>
                        <TemplateButton
                          type="button"
                          className="pyq-explore"
                          aria-label="Explore chapters"
                          onClick={() =>
                            setLevel({ t: 'subject', subject: card.subject })
                          }
                        >
                          Explore Chapters <ArrowRight size={16} />
                        </TemplateButton>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="pyq-empty">
                No subjects available for this exam yet.
              </p>
            )}
          </section>
          <section aria-label="Papers by year" className="pyq-papers">
            {yearSections.map((section) => (
              <div key={section.year} className="pyq-year">
                <div className="pyq-papers-heading">
                  <div className="pyq-section-heading">
                    <h2>{section.year} Shift Papers</h2>
                    <p>
                      {section.papers.length} papers · {section.total.toLocaleString()} Qs
                    </p>
                  </div>

                </div>
                <div className="pyq-paper-grid">
                  {section.papers.map((paper) => {
                    const badge = paperShiftBadge(paper.label, paper.shift);
                    return (
                      <article key={paper.label} className="pyq-paper-card">
                        <div className="pyq-paper-details">
                          <div className="pyq-paper-head">
                            <h3 title={paper.label}>{formatPaperTitle(paper.label)}</h3>
                            {badge && (
                              <span className={`pyq-shift pyq-shift-${badge.kind}`}>
                                {badge.text}
                              </span>
                            )}
                            <p>
                              {paper.count} Questions · {paper.totalMarks} Marks · {paper.subjects} Subjects
                            </p>
                          </div>
                          <div className="pyq-paper-subjects">
                            {paper.subjectCounts.map((entry) => (
                              <span key={entry.subject} className={subjectAccent[entry.subject]?.chip}>
                                {shortPaperSubjectLabel(entry.subject)} · {entry.count}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="pyq-paper-progress">
                          <p>
                            <strong>{paper.solved} / {paper.count}</strong>{' '}
                            Solved ({paper.solvedPct}%)
                          </p>
                          <div className="pyq-not-started">
                            {paper.accuracy === null ? 'Not Started' : `${paper.accuracy}% Accuracy`}
                          </div>
                          <div
                            className="pyq-segments"
                            role="progressbar"
                            aria-label={`${paper.label} solve progress`}
                            aria-valuemin={0}
                            aria-valuemax={paper.count}
                            aria-valuenow={paper.solved}
                          >
                            <span className="correct" style={{ width: `${(paper.correct / paper.count) * 100}%` }} />
                            <span className="wrong" style={{ width: `${(paper.wrong / paper.count) * 100}%` }} />
                          </div>
                          <div className="pyq-paper-results">
                            <span>{paper.correct} Correct</span>
                            <span>{paper.wrong} Wrong</span>
                            <span>{paper.left} Left</span>
                          </div>
                          <div className="pyq-paper-actions">
                            <TemplateButton
                              type="button"
                              className="pyq-primary"
                              onClick={() => runPaper(section.year, paper)}
                              onMouseEnter={() => prefetchPaper(section.year, paper)}
                              onFocus={() => prefetchPaper(section.year, paper)}
                            >
                              <Play size={14} fill="currentColor" /> Practice
                            </TemplateButton>
                            {canUserAccessView(currentUser, 'analytics') && (
                            <TemplateButton
                              type="button"
                              className="pyq-secondary"
                              aria-label={`${paper.label} stats`}
                              onClick={() => openPaperStats(section.year, paper)}
                            >
                              <BarChart3 size={14} aria-hidden="true" /> Stats
                            </TemplateButton>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
            {!yearSections.length && (
              <p className="pyq-empty">
                No papers available yet — year-wise papers appear here as
                questions sync.
              </p>
            )}

          </section>
        </>
      )}

      {/* ------------------------------- ExamGoal-style statistics modal */}
      <AnimatePresence>
        {statsData && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`${statsData.subject} statistics`}
          >
            <Button
              variant="ghost"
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
                <Button
                  variant="ghost"
                  aria-label="Close statistics"
                  onClick={() => setStatsTarget(null)}
                  title="Close"
                >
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
              <Button
                variant="danger"
                className="w-full"
                onClick={() =>
                  put('reset', scopeKey(['subject', statsData.subject]), {
                    at: new Date().toISOString(),
                  })
                }
              >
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


    </div></DesktopShell></>);
};
