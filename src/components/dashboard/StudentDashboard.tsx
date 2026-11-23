import { RevisionSchedule } from './RevisionSchedule';
import React, { useState, useEffect, useMemo } from 'react';
import { ownSyllabusRecord, withOwnProgress, topicProgress } from '../../lib/syllabusProgress';
import { useApp } from '../../context/AppContext';
import { userFacingMessage } from '../../lib/userFacingError';
import { createTestAudienceGate } from '../../lib/testListAudience';
import { todaysGoals, currentStreakDays as computeStreak } from '../../lib/dailyGoals';
import {
  SITE_URL,
  organizationNode,
  softwareApplicationNode,
  useJsonLd,
  useSEOMeta,
  useSuppressSiteSchema,
  webPageNode,
  websiteNode,
} from '../../lib/seo';
import { CONTENT_REVIEWED_ON } from '../../data/seoLandingContent';
import { Sparkles, Play, TrendingUp, Award, CircleCheck as CheckCircle2, ArrowRight, Flame, Target, Zap, ChartBar as BarChart3, Calendar, FileText, ChevronRight, UsersRound as UsersRoundIcon, MessageCircle, Copy, Check, BookOpen } from 'lucide-react';
import { PerformanceTrendsAnalytics } from './PerformanceTrendsAnalytics';
import { HeatmapCalendar } from '../ui/HeatmapCalendar';
import { ExportButton } from '../ui/ExportButton';
import { StudyTimer } from '../study/StudyTimer';
import { DailyChallenges } from './DailyChallenges';
import { NotificationSettings } from '../settings/NotificationSettings';
import { shareToWhatsApp } from '../../utils/whatsappShare';
import { subjectScope } from '../../lib/subjectScope';
import { requestPyqOpen, requestRevisionOpen } from '../../lib/studyHandoff';
import type { SubjectName } from '../../types';
import {
  PageLoadFade,
  AnimatedCard,
  StaggerList,
  StaggerItem,
  StreakCounter,
  fireGoalConfetti,
} from '../ui/animations';
import { LibraryQuickCard } from './LibraryQuickCard';
import { LearnerCampusCard } from './LearnerCampusCard';
import { PlanEntitlementBanner } from './PlanEntitlementBanner';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { examMatches } from '../../lib/pyqExamMatch';
import { latestAttempt as latestAttemptOf } from '../../lib/preparation';
import { canSelectExam, hasExamTrack, isSchoolOnly, isSchoolLinked, seesClassroomTests, studentStudyLabel } from '../../lib/trackRules';
import { rearmTimer } from '../../lib/dismissTimer';

const PYQ_CARD_TONE: Record<string, { text: string; badge: string; hover: string }> = {
  Physics: { text: 'text-cyan-300', badge: 'bg-cyan-500/20 text-cyan-300', hover: 'group-hover:text-cyan-400' },
  Chemistry: { text: 'text-emerald-300', badge: 'bg-emerald-500/20 text-emerald-300', hover: 'group-hover:text-emerald-400' },
  Mathematics: { text: 'text-violet-300', badge: 'bg-violet-500/20 text-violet-300', hover: 'group-hover:text-violet-400' },
  Biology: { text: 'text-rose-300', badge: 'bg-rose-500/20 text-rose-300', hover: 'group-hover:text-rose-400' },
};

type DashboardSubjectTab = 'All' | SubjectName;

const dashboardExamSubjects = (exam: string | null | undefined): SubjectName[] => {
  const e = String(exam || '').toLowerCase();
  if (/neet|medical|mbbs|bds|nursing/.test(e)) return ['Physics', 'Chemistry', 'Biology'];
  if (/jee|iit|engineering|bitsat|viteee|comedk|mht[- ]?cet|wbjee|kcet|eamcet/.test(e)) return ['Physics', 'Chemistry', 'Mathematics'];
  return ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
};

const subjectTabLabel = (subj: DashboardSubjectTab): string => {
  switch (subj) {
    case 'All':
      return 'All Subjects';
    case 'Physics':
      return 'Physics';
    case 'Chemistry':
      return 'Chemistry';
    case 'Mathematics':
      return 'Mathematics';
    case 'Biology':
      return 'Biology';
    default:
      return subj;
  }
};

export const StudentDashboard: React.FC = () => {
  const {
    currentUser,
    currentExam,
    setCurrentView,
    startCBTTest,
    tests,
    questions,
    institution,
    syllabus,
    studentSyllabusRecords,
    dailyGoals,
    toggleGoal,
    testAttempts,
    triggerAIQuickPrompt,
    acceptChildLinkRequest,
    rejectChildLinkRequest,
    openParentChat,
    openClassGroupChat,
    openChatWithTeacher,
    channels,
  } = useApp();

  /** Feedback line for the "My people" quick actions (they are async). */
  const [peopleMsg, setPeopleMsg] = useState<string | null>(null);
  const [peopleBusy, setPeopleBusy] = useState<string | null>(null);

  const linkedParent = (currentUser.incomingChildRequests || []).find((r) => r.status === 'accepted');
  const parentChannel = channels.find((c) => c.type === 'student_parent');
  // NH2: an unlinked student has nobody to chat with — the old card rendered a
  // live-looking "My parent" button whose only outcome was an error toast.
  // The unlinked state is now an invite CTA: one tap copies the student's
  // School-Connect ID so it can be sent to the parent.
  const parentLinked = !!(parentChannel || linkedParent);
  const [idCopied, setIdCopied] = useState(false);
  const idCopiedTimer = React.useRef<number | null>(null);
  const copyStudentId = async () => {
    const id = currentUser.schoolConnectId || '';
    try {
      await navigator.clipboard.writeText(id);
      setIdCopied(true);
      setPeopleMsg('Your School-Connect ID was copied — send it to your parent so they can link you.');
      rearmTimer(idCopiedTimer, () => setIdCopied(false), 2500);
    } catch {
      setPeopleMsg(`Copy this ID and send it to your parent: ${id}`);
    }
  };
  const classGroupChannel = channels.find((c) => c.type === 'class_group');
  const facultyChannel = channels.find((c) => c.type === 'student_teacher');

  const runPeopleAction = async (key: string, fn: () => Promise<{ ok: boolean; message: string }> | { ok: boolean; message: string }) => {
    setPeopleBusy(key);
    setPeopleMsg(null);
    try {
      const res = await fn();
      setPeopleMsg(res.message);
    } catch {
      setPeopleMsg('Could not open that chat. Please try again.');
    } finally {
      setPeopleBusy(null);
    }
  };

  /**
   * Metadata for the dashboard.
   *
   * This is a SIGNED-IN screen, so a crawler normally lands on the public
   * landing for `?view=dashboard` instead (see `components/seo/
   * PublicSeoLanding.tsx`). If this screen is ever rendered to one anyway, it
   * must still carry honest tags: the old title ran to ~72 characters, carried
   * no `og:image`, and its schema said nothing about who publishes the page.
   *
   * Deliberately absent: FAQPage / HowTo. An answer schema has to describe
   * content that is actually on the page, and a private app screen has no FAQ
   * to point at — the public landing supplies those.
   */
  const dashboardUrl = `${SITE_URL}/?view=dashboard`;
  const dashboardTitle = `Prep Dashboard · ${currentExam || 'JEE / NEET'} Coverage & Accuracy`;
  const dashboardDescription = `Track ${currentExam || 'JEE / NEET'} syllabus coverage, mock accuracy, pace and weak chapters in one view, with one clear next action. Measured from your own attempts.`;

  useSEOMeta({
    title: dashboardTitle,
    description: dashboardDescription,
    keywords: `student dashboard, ${currentExam || 'JEE NEET'} preparation tracker, syllabus coverage, mock test accuracy, weak chapter analysis, School-Connect`,
    canonicalUrl: dashboardUrl,
    ogTitle: dashboardTitle,
    ogDescription: dashboardDescription,
    ogType: 'website',
    ogUrl: dashboardUrl,
    ogImage: `${SITE_URL}/og/og-dashboard.png`,
    ogImageAlt:
      'School-Connect student dashboard — syllabus coverage, mock accuracy, pace and weak chapters.',
    twitterCard: 'summary_large_image',
    twitterTitle: dashboardTitle,
    twitterDescription: dashboardDescription,
    twitterImage: `${SITE_URL}/og/og-dashboard.png`,
    twitterImageAlt:
      'School-Connect student dashboard — syllabus coverage, mock accuracy, pace and weak chapters.',
  });

  // Same rule as the public landing: this page owns the page-shaped nodes, so
  // the static site-wide graph stands down and the entity nodes come with it.
  useSuppressSiteSchema(true);
  useJsonLd(
    'ld-view',
    useMemo(
      () => ({
        '@context': 'https://schema.org',
        '@graph': [
          organizationNode(),
          websiteNode(),
          softwareApplicationNode(),
          webPageNode({
            url: dashboardUrl,
            name: 'Student Dashboard: Syllabus Coverage, Mock Accuracy and Weak Chapters in One View',
            description: dashboardDescription,
            about: `Preparation tracking for ${currentExam || 'JEE / NEET'}`,
            audience: 'Class 10-12 students and dropper-batch aspirants',
            keywords: ['syllabus coverage', 'mock test accuracy', 'weak chapter analysis', 'exam readiness'],
            dateModified: CONTENT_REVIEWED_ON,
            breadcrumbId: `${dashboardUrl}#breadcrumb`,
          }),
          {
            '@type': 'BreadcrumbList',
            '@id': `${dashboardUrl}#breadcrumb`,
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
              { '@type': 'ListItem', position: 2, name: 'Dashboard', item: dashboardUrl },
            ],
          },
        ],
      }),
      [dashboardUrl, dashboardDescription, currentExam]
    )
  );

  const [activeSubjectTab, setActiveSubjectTab] = useState<DashboardSubjectTab>('All');

  /**
   * The scorecard the "latest attempt" cards talk about.
   *
   * `testAttempts[0]` assumed the array is newest-first. Supabase mode sorts it,
   * but the local buckets (restored backups, seeded demo data, an account that
   * came back from another device) keep insertion order — so the dashboard could
   * headline a months-old mock. `latestAttempt()` sorts by `completedAt`.
   */
  const latestAttempt = useMemo(() => latestAttemptOf(testAttempts), [testAttempts]);
  // An independent aspirant may still choose to take a test, but their home
  // dashboard must not imply that they belong to an institution's CBT setup.
  const isIndependentAspirant = currentUser.accountType === 'independent' || !currentUser.institutionId;
  // Prep track (UserProfile.enrolledExams). A school-only student has no exam
  // track at all, so every PYQ surface below stays hidden and the numbers are
  // framed as class/school work rather than "exam prep" they never opted into.
  const schoolOnly = isSchoolOnly(currentUser);
  const schoolLinked = isSchoolLinked(currentUser);
  const onExamTrack = hasExamTrack(currentUser);
  // Labels follow the TRACK, not "do you belong to an institution?": a
  // school-only student's numbers come from class papers and practice sets, and
  // calling that "Recent Test Accuracy" next to a JEE countdown was the kind of
  // label the exam switch audit flagged.
  const accuracyMetricLabel = schoolOnly && schoolLinked
    ? 'Recent School Test Accuracy'
    : isIndependentAspirant
      ? 'Recent Practice Accuracy'
      : 'Recent Test Accuracy';
  const emptyAccuracyHint = schoolOnly
    ? schoolLinked
      ? 'Attempt a school paper'
      : 'Try a practice set'
    : isIndependentAspirant
      ? 'Try a practice set'
      : 'Take your first test';
  const browseTestsCtaLabel = schoolOnly
    ? schoolLinked
      ? 'School Tests'
      : 'Explore Practice Tests'
    : isIndependentAspirant
      ? 'Explore Practice Tests'
      : 'Browse Test Series';
  const latestAttemptLabel = schoolOnly
    ? 'practice attempt'
    : isIndependentAspirant
      ? 'practice attempt'
      : 'mock test';

  // The "AI Weakness Alert" must never invent a topic for a user with no data.
  // Derive the weakest subject from the latest attempt's own subject scores;
  // with zero attempts the card is hidden entirely (a fresh account sees a
  // clean dashboard, not a made-up "Ray Optics" alert).
  const weakSubject = (() => {
    const scores = latestAttempt?.subjectScores;
    if (!scores) return null;
    let worst: string | null = null;
    let worstAcc = Infinity;
    for (const [subj, s] of Object.entries(scores)) {
      if (!s || !(s.attempted > 0)) continue;
      const acc = s.correct / s.attempted;
      if (acc < worstAcc) {
        worstAcc = acc;
        worst = subj;
      }
    }
    return worst;
  })();
  /**
   * Only when the latest attempt actually had a miss.
   *
   * This used to render for any student with at least one attempt, so a student
   * who scored full marks on their latest test was still told "You missed
   * questions in a few topics on your latest test" under a "Spaced Repetition
   * Due" badge. A perfect paper has no weakness to diagnose.
   */
  const latestHadMiss =
    !!latestAttempt &&
    Number.isFinite(latestAttempt.correctAnswers) &&
    Number.isFinite(latestAttempt.totalQuestions) &&
    latestAttempt.correctAnswers < latestAttempt.totalQuestions;
  const showWeaknessCard = testAttempts.length > 0 && latestHadMiss;

  // Calculate syllabus stats — scoped to student's class if set, otherwise all syllabus
  const scopedSyllabus = useMemo(() => {
    // Same exam rule as the Syllabus Tracker: chapters tagged for another
    // exam don't count towards this exam's coverage; untagged ones always do.
    const inExam = (ch: (typeof syllabus)[number]) => {
      const tags = [...(ch.exams || []), ...(ch.targetExam ? [ch.targetExam] : [])].filter(Boolean);
      return !tags.length || tags.some((t) => examMatches(t, currentExam));
    };
    const examScoped = syllabus.filter(inExam);
    if (!currentUser?.standardClass || currentUser.standardClass.toLowerCase().includes('dropper')) {
      return examScoped;
    }
    const num = parseInt(String(currentUser.standardClass).replace(/\D/g, ''), 10);
    if (!Number.isFinite(num) || num < 1 || num > 12) return examScoped;
    const match = `class ${num}`;
    const filtered = examScoped.filter((ch) => {
      if (!ch.standardClass) return true;
      const chNum = parseInt(String(ch.standardClass).replace(/\D/g, ''), 10);
      return chNum === num || ch.standardClass.toLowerCase() === match;
    });
    return filtered.length > 0 ? filtered : num >= 11 ? examScoped : [];
  }, [syllabus, currentUser?.standardClass, currentExam]);

  /**
   * Shared curriculum + the STUDENT'S own ticks (see lib/syllabusProgress).
   * Without the overlay this card said "0% · 0/490" for a student who had
   * finished more than half of their topics, because completion is stored on
   * `student_syllabus_records`, never on the published chapter row.
   */
  const myOwnRecord = ownSyllabusRecord(studentSyllabusRecords, currentUser);
  const myScopedSyllabus = withOwnProgress(scopedSyllabus, myOwnRecord);
  const { done: completedTopics, total: totalTopics, percent: syllabusPercent } = topicProgress(myScopedSyllabus);

  // PYQ launcher cards: per-subject counts + year span from the loaded bank.
  // Only this student's exam counts here — a NEET aspirant must not see JEE
  // papers (or a Mathematics card) on their own dashboard.
  const examQuestions = useMemo(
    () => (questions || []).filter((q) => examMatches(q.examType, currentExam)),
    [questions, currentExam]
  );
  const pyqYearRange = useMemo(() => {
    const years = examQuestions.map((q) => q.year).filter(Boolean);
    if (years.length === 0) return '';
    return `(${Math.max(...years)} - ${Math.min(...years)})`;
  }, [examQuestions]);
  const pyqSubjects = useMemo(() => {
    const scoped = subjectScope(currentUser, institution, currentExam).subjects;
    const examSubjects = dashboardExamSubjects(currentExam);
    // Institution accounts with no faculty roster used to fall back to
    // ALL_SUBJECTS and then `slice(0, 3)`, which reintroduced Mathematics on a
    // NEET dashboard. Intersect with the selected exam first.
    const examScoped = scoped.filter((s) => examSubjects.includes(s));
    const isExamSpecific = examSubjects.length < 4;
    const preferred = examScoped.length
      ? examScoped
      : isExamSpecific
        ? examSubjects
        : scoped.length
          ? scoped
          : examSubjects;
    return preferred.slice(0, 3);
  }, [currentUser, institution, currentExam]);
  const dashboardSubjectTabs = useMemo<DashboardSubjectTab[]>(
    () => ['All', ...pyqSubjects],
    [pyqSubjects],
  );
  useEffect(() => {
    if (activeSubjectTab !== 'All' && !dashboardSubjectTabs.includes(activeSubjectTab)) {
      setActiveSubjectTab('All');
    }
  }, [activeSubjectTab, dashboardSubjectTabs]);
  const pyqSubjectCards = useMemo(() => {
    const bySubj = new Map<string, { count: number; chapters: Map<string, number>; maxYear: number | null }>();
    for (const q of examQuestions) {
      const e = bySubj.get(q.subject) || { count: 0, chapters: new Map(), maxYear: null };
      e.count += 1;
      e.chapters.set(q.chapter, (e.chapters.get(q.chapter) || 0) + 1);
      if (q.year && (e.maxYear == null || q.year > e.maxYear)) e.maxYear = q.year;
      bySubj.set(q.subject, e);
    }
    return pyqSubjects.map((subj) => {
      const e = bySubj.get(subj);
      const topChapter = e ? Array.from(e.chapters.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] : null;
      return { subj, count: e?.count || 0, topChapter, maxYear: e?.maxYear ?? null };
    });
  }, [examQuestions, pyqSubjects]);
  const displayedPyqSubjectCards = useMemo(
    () =>
      activeSubjectTab === 'All'
        ? pyqSubjectCards
        : pyqSubjectCards.filter((card) => card.subj === activeSubjectTab),
    [activeSubjectTab, pyqSubjectCards],
  );
  const displayedSyllabus = useMemo(
    () =>
      activeSubjectTab === 'All'
        ? scopedSyllabus
        : scopedSyllabus.filter((ch) => ch.subject === activeSubjectTab),
    [activeSubjectTab, scopedSyllabus],
  );
  const openPyqSubject = (subj: string, chapter: string | null) => {
    requestPyqOpen({ subject: subj, chapter: chapter || undefined });
    setCurrentView('pyq');
  };

  // C: every number on this dashboard must come from the signed-in user's own
  // data. These used to be hardcoded ("6 Days", "420", "82% First-try accuracy"),
  // which made a brand-new, zero-activity account look like an active one.
  const solvedPyqCount = testAttempts.reduce((sum, a) => sum + (a.attemptedQuestions || 0), 0);
  const totalAnswered = testAttempts.reduce(
    (sum, a) => sum + (a.correctAnswers || 0) + (a.incorrectAnswers || 0),
    0
  );
  const firstTryAccuracy =
    totalAnswered > 0
      ? Math.round(
          (testAttempts.reduce((sum, a) => sum + (a.correctAnswers || 0), 0) / totalAnswered) * 100
        )
      : null;

  /** Consecutive days (ending today or yesterday) with a completed daily goal.
   * computation moved to lib/dailyGoals so the app-shell
   * reminder scheduler and this card read from one implementation. */
  const currentStreakDays = computeStreak(dailyGoals);
  // Named "today" but previously counted every goal ever completed.
  const goalsToday = todaysGoals(dailyGoals);
  const activeGoalsToday = goalsToday.filter((g) => g.isDone).length;
  const nextOpenGoal = goalsToday.find((g) => !g.isDone);

  // Scheduled local reminders (20:00 goal reminder, 22:00 streak warning,
  // 09:00 daily challenge): the minute-tick now lives in AppShell (see
  // FIX 2026-09-19/N-11 there) because mounting it HERE meant the reminders
  // stopped firing the moment the student navigated to any other view — the
  // dashboard is unmounted on every tab change.

  // the `|| tests[0]` fallback used to launch ANY
  // paper (a chapter test, a booster) under the label "Launch Live CBT Mock
  // Test" for students with no Full Mock on file — the mislabel the AI-Booster
  // card below had already stopped doing. Same rule now: no Full Mock, no fake
  // launch; the CTA routes to Test Series instead and says so.
  // The dashboard launches a paper directly, so it must honour the same
  // audience gate as the catalogue: without it, a draft or a paper targeted at
  // another batch could be started from the home card even though the list
  // correctly hid it.
  const homeAudience = createTestAudienceGate(currentUser, institution, testAttempts);
  const mockTest = tests.find((t) => t.testType === 'Full Mock' && homeAudience.canSit(t));
  // No fallback: starting a Full Mock while calling it an "AI Booster" is a mislabel.
  const aiBoosterTest = tests.find((t) => t.testType === 'AI Booster' && homeAudience.canSit(t));
  const mockCtaLabel = mockTest
    ? isIndependentAspirant
      ? 'Start Practice Test'
      : 'Start Full Mock'
    : browseTestsCtaLabel;

  const handleLaunchMock = () => {
    if (mockTest) {
      startCBTTest(mockTest);
    } else {
      setCurrentView('test-series');
    }
  };

  const handleLaunchBooster = () => {
    if (aiBoosterTest) {
      startCBTTest(aiBoosterTest);
    } else {
      setCurrentView('test-series');
    }
  };

  // Parent-link decisions are async (registry/server write) — await them and
  // surface the result instead of floating the promise.
  const [linkReqMsg, setLinkReqMsg] = useState<string | null>(null);
  const [linkReqBusy, setLinkReqBusy] = useState<string | null>(null);
  const decideLinkRequest = async (requestId: string, accept: boolean) => {
    setLinkReqBusy(requestId);
    setLinkReqMsg(null);
    try {
      const res = accept ? await acceptChildLinkRequest(requestId) : await rejectChildLinkRequest(requestId);
      setLinkReqMsg(res.message);
    } catch {
      setLinkReqMsg('Could not reach the server. Please retry.');
    } finally {
      setLinkReqBusy(null);
    }
  };

  const handleToggleGoal = (goalId: string) => {
    const goal = dailyGoals.find((g) => g.id === goalId);
    if (goal && !goal.isDone) fireGoalConfetti();
    toggleGoal(goalId);
  };

  return (
    <PageLoadFade>
    <div className="space-y-3 sm:space-y-4 max-w-7xl mx-auto pb-8">
      {/* Aaj ka test — the student's next classroom test, top of dashboard */}
      {currentUser.role === 'student' && currentUser.institutionId && (() => {
        const mine = tests.filter(
          (t) =>
            !t.id.startsWith('practice_') &&
            t.institutionId === currentUser.institutionId,
        );
        const now = Date.now();
        const byDate = (a: { scheduledAt?: string }, b: { scheduledAt?: string }) =>
          (a.scheduledAt || '').localeCompare(b.scheduledAt || '');
        const today = mine
          .filter(
            (t) =>
              t.scheduledAt &&
              new Date(t.scheduledAt).toDateString() ===
                new Date().toDateString(),
          )
          .sort(byDate)[0];
        const next = mine
          .filter((t) => t.scheduledAt && Date.parse(t.scheduledAt) > now)
          .sort(byDate)[0];
        const pick = today || next;
        if (!pick) return null;
        return (
          <Button
            variant="secondary"
            fullWidth
            align="left"
            onClick={() => setCurrentView('test-series')}
            className="gap-x-3 gap-y-1"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-cyan-500/20 border border-cyan-500/30 text-cyan-300">
              <Calendar className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              {/* a 12-character label is
                  not a place for all-caps — and it was 11px. */}
              <span className="block text-xs font-bold text-cyan-300">
                {today ? 'Aaj ka test' : 'Agla test'}
              </span>
              <span className="block text-sm font-bold text-white">
                {pick.title}
              </span>
              <span className="block text-xs text-slate-400">
                {pick.scheduledAt
                  ? new Date(pick.scheduledAt).toLocaleString([], {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : ''}{' '}
                · {pick.durationMinutes} min
              </span>
            </span>
            <span className="flex items-center gap-1 text-xs font-semibold text-cyan-300">
              Open <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </span>
          </Button>
        );
      })()}
      {/* Parent link requests — student accepts/rejects before parent sees data */}
      {currentUser.incomingChildRequests && currentUser.incomingChildRequests.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/40 space-y-3">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
            <UsersRoundIcon />
            <span>Parent link requests</span>
          </div>
          {currentUser.incomingChildRequests.map((req) => (
            <div key={req.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-900 border border-amber-500/20">
              <div className="min-w-0">
                <p className="text-sm font-bold text-white">{req.parentName}</p>
                <p className="text-xs text-slate-400">wants to link as your parent</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button
                  variant="success"
                  onClick={() => void decideLinkRequest(req.id, true)}
                  loading={linkReqBusy === req.id}
                >
                  {linkReqBusy === req.id ? 'Working…' : 'Accept'}
                </Button>
                <Button
                  variant="danger"
                  onClick={() => void decideLinkRequest(req.id, false)}
                  loading={linkReqBusy === req.id}
                >
                  Decline
                </Button>
              </div>
            </div>
          ))}
          {linkReqMsg && <p className="text-xs text-amber-200">{linkReqMsg}</p>}
        </div>
      )}

      {/* Top Banner / Student Greeting */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-slate-800/50 shadow-xl text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 md:gap-3">
            <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono">
              {schoolOnly
                ? `${studentStudyLabel(currentUser)}${currentUser.standardClass ? ` · ${currentUser.standardClass}` : ''}`
                : `${currentExam} Target: 99+ Percentile`}
            </span>
            <span className="text-xs font-mono text-cyan-200 bg-slate-800/50 px-2 py-0.5 rounded border border-slate-700">
              ID: {currentUser.schoolConnectId}
            </span>
          </div>
          {/* The H1 names the PAGE, not the visitor. "Welcome back, Aarav" is a
              greeting, and a greeting tells neither a reader nor a search
              engine what this screen is — the name is still right here in the
              line under it. */}
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
            {schoolOnly ? 'Student Dashboard' : currentExam ? `${currentExam} Prep Dashboard` : 'Your Prep Dashboard'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Welcome back, {currentUser.name}!{' '}
            {schoolLinked && currentUser.institutionName
              ? `Enrolled at ${currentUser.institutionName}${
                  onExamTrack && currentUser.targetExam ? ` • Targeting ${currentUser.targetExam}` : ` • ${studentStudyLabel(currentUser)}`
                }`
              : schoolOnly
                ? `${studentStudyLabel(currentUser)} • No exam prep selected`
                : 'Independent Aspirant • Pro-Active AI Mentorship Active'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto md:gap-3">
          <Button
            variant="primary"
            onClick={handleLaunchMock}
            className="flex-1 sm:flex-none px-4 py-2.5"
          >
            <Play className="w-4 h-4 fill-white" aria-hidden="true" />
            <span>{mockCtaLabel}</span>
          </Button>
          {/* School-only students have no PYQ screen (trackRules.seesPYQ), so
              the CTA points at the school side instead of a refused view. */}
          <Button
            variant="secondary"
            onClick={() => setCurrentView(schoolOnly ? 'syllabus' : 'pyq')}
            className="px-4 py-2.5"
          >
            <span>{schoolOnly ? 'My Syllabus' : 'Solve PYQs'}</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          </Button>
          {/* WhatsApp share progress */}
          <Button
            variant="secondary"
            onClick={() =>
              shareToWhatsApp({
                type: 'progress',
                studentName: currentUser.name,
                data: {
                  syllabusPercent,
                  totalTests: testAttempts.length,
                  avgAccuracy: firstTryAccuracy ?? '--',
                  streakDays: currentStreakDays,
                },
              })
            }
            className="px-3"
            title="Share my progress on WhatsApp"
            aria-label="Share progress on WhatsApp"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
          </Button>
          {/* PDF export dropdown */}
          <ExportButton />
        </div>
      </div>

      {/* Mobile-first decision card: the full dashboard has rich analytics, but
          a phone user should not have to scan every panel to discover the next
          useful action. This summary stays deliberately compact and hands off
          to the complete goals screen when more detail is needed. */}
      <section className="rounded-2xl bg-slate-900 p-4 shadow-sm sm:hidden" aria-labelledby="mobile-next-step-heading">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-cyan-300">Your next step</p>
            <h2 id="mobile-next-step-heading" className="mt-1 text-base font-black text-white">
              {nextOpenGoal?.title || (goalsToday.length ? 'Today’s goals are complete' : 'Start a focused practice session')}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {goalsToday.length
                ? `${activeGoalsToday} of ${goalsToday.length} goals completed today`
                : 'Choose one short task now; detailed analytics can wait.'}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-1 text-sm font-bold text-emerald-300">
            {goalsToday.length ? `${Math.round((activeGoalsToday / goalsToday.length) * 100)}%` : 'Ready'}
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {nextOpenGoal ? (
            <Button variant="primary" fullWidth onClick={() => handleToggleGoal(nextOpenGoal.id)}>
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Mark done
            </Button>
          ) : (
            <Button variant="primary" fullWidth onClick={handleLaunchMock}>
              <Play className="h-4 w-4" aria-hidden="true" /> {mockTest ? 'Start practice' : 'Find a test'}
            </Button>
          )}
          <Button variant="secondary" fullWidth onClick={() => setCurrentView('daily-goals')}>
            All goals <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </section>

      {/* Proactive Connect AI Weakness Diagnostic Card — only with real attempts */}
      {showWeaknessCard && (
      <div className="p-4 rounded-xl bg-gradient-to-r from-amber-950/40 via-slate-900 to-slate-900 border border-amber-500/30 shadow-md">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-amber-400">
                  Pro-Active AI Weakness Alert
                </span>
                <span className="text-xs px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-300 font-medium">
                  Spaced Repetition Due
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1">
                {weakSubject ? (
                  <>
                    You missed questions in{' '}
                    <strong className="text-amber-200">{weakSubject}</strong> on your latest{' '}
                    {latestAttemptLabel}.{' '}
                  </>
                ) : (
                  <>You missed questions on your latest {latestAttemptLabel}.{' '}</>
                )}
                {aiBoosterTest
                  ? 'A 10-minute targeted booster test is ready.'
                  : `No booster test is published yet — ask the tutor below or ${browseTestsCtaLabel.toLowerCase()}.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
            <Button
              variant="primary"
              onClick={handleLaunchBooster}
              className="flex-1 sm:flex-none"
            >
              <Play className="w-3.5 h-3.5 fill-white" aria-hidden="true" />
              <span>{aiBoosterTest ? 'Start 10-Min AI Booster' : browseTestsCtaLabel}</span>
            </Button>
            {/* Weak-topic AI pack: flashcards + mind map + notes + plan + booster, saved in Revise */}
            <Button
              variant="secondary"
              onClick={() => {
                requestRevisionOpen({ tab: 'weak' });
                setCurrentView('revise');
              }}
              title="Flashcards, mind map, revision notes, 7-day plan and a booster test for your weak chapters"
              data-testid="dashboard-weak-pack"
            >
              <span className="text-violet-300">Weak-Topic AI Pack</span>
            </Button>
            <Button
              variant="ghost"
              onClick={() => triggerAIQuickPrompt('Analyze my mistakes in ' + (weakSubject || 'my weakest topics') + ' and suggest 5 high-yield shortcut formulas.')}
            >
              Ask Tutor
            </Button>
          </div>
        </div>
      </div>
      )}

            {/* Chat with Parent & Teacher — Night theme cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        <div
          className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-emerald-500/30 shadow-lg shadow-emerald-500/20 cursor-pointer hover:shadow-emerald-500/40 transition-all duration-300"
          onClick={() => (parentLinked ? void runPeopleAction('parent', openParentChat) : void copyStudentId())}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && (parentLinked ? void runPeopleAction('parent', openParentChat) : void copyStudentId())}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
              <UsersRoundIcon className="w-5 h-5 text-emerald-400" />
            </div>
            <span className="text-xs font-bold text-emerald-200 tracking-tight">Chat with Parent</span>
          </div>
          <p className="text-[11px] text-slate-400 mb-4 leading-relaxed">
            {parentLinked ? 'Open the chat with your linked parent' : 'No parent linked yet — copy your ID to share'}
          </p>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-emerald-400">
              {parentLinked ? 'Open Chat' : 'Copy ID'}
            </span>
            <ChevronRight className="w-3 h-3 text-emerald-400" aria-hidden="true" />
          </div>
        </div>

        <div
          className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-violet-500/30 shadow-lg shadow-violet-500/20 cursor-pointer hover:shadow-violet-500/40 transition-all duration-300"
          onClick={async () => {
            try {
              if (facultyChannel) {
                const res = await openChatWithTeacher(facultyChannel.subject || ('Physics' as never));
                setPeopleMsg(res.message === 'opened' ? `Opened “${facultyChannel.title}”.` : res.message);
              } else {
                const res = await openChatWithTeacher('Physics' as never);
                setPeopleMsg(res.message === 'opened' ? 'Opened your faculty doubt chat.' : res.message);
              }
            } catch (err) {
              setPeopleMsg(
                userFacingMessage(String((err as Error)?.message || err), 'Faculty chat khul nahi paya — connection check karke dobara try karein.'),
              );
            }
          }}
          role="button"
          tabIndex={0}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 rounded-2xl bg-violet-500/20 border border-violet-500/30 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-violet-400" />
            </div>
            <span className="text-xs font-bold text-violet-200 tracking-tight">Chat with Teacher</span>
          </div>
          <p className="text-[11px] text-slate-400 mb-4 leading-relaxed">
            Ask doubts and get guidance from your teachers
          </p>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-violet-400">Open Chat</span>
            <ChevronRight className="w-3 h-3 text-violet-400" aria-hidden="true" />
          </div>
        </div>
      </div>

      {peopleMsg && <p className="text-xs text-slate-300 mb-4">{peopleMsg}</p>}

{/* 4 Core Metric Cards - Stacks vertically on mobile */}
      <StaggerList className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StaggerItem className="h-full">
        <AnimatedCard
          onClick={() => setCurrentView('syllabus')}
          className="h-full min-h-44 p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-cyan-500/30 shadow-lg shadow-cyan-500/20 flex flex-col justify-between cursor-pointer hover:shadow-cyan-500/40 transition-all duration-300"
        >
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-semibold text-cyan-300">Syllabus Completion</span>
            </div>
            <div className="relative w-16 h-16">
              <svg className="w-16 h-16 transform -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" fill="none" stroke="slate-800" strokeWidth="8" />
                <circle cx="50" cy="50" r="42" fill="none" stroke="cyan-500" strokeWidth="8" strokeDasharray={`${syllabusPercent * 2.64}, 264`} strokeLinecap="round" className="transition-all duration-1000" />
                <text x="50" y="55" fontSize="14" fontWeight="black" fill="white" textAnchor="middle">{syllabusPercent}%</text>
              </svg>
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2 text-center">
              <span className="text-xs font-mono text-cyan-200">{completedTopics}/{totalTopics} topics</span>
            </div>
          </div>
        </AnimatedCard>
        </StaggerItem>

        <StaggerItem className="h-full">
        <AnimatedCard
          onClick={() => setCurrentView('test-series')}
          className="h-full min-h-44 p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-emerald-500/30 shadow-lg shadow-emerald-500/20 flex flex-col justify-between cursor-pointer hover:shadow-emerald-500/40 transition-all duration-300"
        >
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-semibold text-emerald-300">{accuracyMetricLabel}</span>
            </div>
            <div className="relative w-16 h-16">
              <svg className="w-16 h-16 transform -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" fill="none" stroke="slate-800" strokeWidth="8" />
                <circle cx="50" cy="50" r="42" fill="none" stroke="emerald-500" strokeWidth="8" strokeDasharray={`${(latestAttempt?.accuracy || 0) * 2.64}, 264`} strokeLinecap="round" className="transition-all duration-1000" />
                <text x="50" y="55" fontSize="14" fontWeight="black" fill="white" textAnchor="middle">{latestAttempt?.accuracy ?? '--'}%</text>
              </svg>
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2 text-center">
              <span className="text-xs font-mono text-emerald-200">
                {latestAttempt?.percentile != null ? `Percentile: ${latestAttempt.percentile}` : `${latestAttempt?.correctAnswers ?? 0}/${latestAttempt?.totalQuestions ?? 0}`}
              </span>
            </div>
          </div>
        </AnimatedCard>
        </StaggerItem>

        <StaggerItem className="h-full">
        <AnimatedCard
          onClick={() => setCurrentView('daily-goals')}
          className="h-full min-h-44 p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-amber-500/30 shadow-lg shadow-amber-500/20 flex flex-col justify-between cursor-pointer hover:shadow-amber-500/40 transition-all duration-300"
        >
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-400 fill-amber-400" />
              <span className="text-xs font-semibold text-amber-300">Daily Prep Streak</span>
            </div>
            <div className="relative w-16 h-16">
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-black text-amber-400">{currentStreakDays}</span>
              </div>
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2 text-center">
              <span className="text-xs font-mono text-amber-200">{currentStreakDays} Day{currentStreakDays === 1 ? '' : 's'}</span>
            </div>
            <div className="mt-1">
              <span className="text-[10px] text-emerald-400 font-semibold">
                {activeGoalsToday > 0 ? `${activeGoalsToday} goal${activeGoalsToday === 1 ? '' : 's'} done` : 'No goals logged today'}
              </span>
            </div> {/* It is body copy (it explains what to do next), so it obeys the 12px floor. */}
            <p className="text-xs text-slate-400 mt-1">
              {currentStreakDays > 0
                ? 'Keep the streak alive — finish a daily goal today.'
                : 'Complete a daily goal to start your streak.'}
            </p>
          </div>
        </AnimatedCard>
        </StaggerItem>

        <StaggerItem className="h-full">
        <AnimatedCard
          onClick={() => setCurrentView(schoolOnly ? 'syllabus' : 'pyq')}
          className="h-full min-h-44 p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-violet-500/30 shadow-lg shadow-violet-500/20 flex flex-col justify-between cursor-pointer hover:shadow-violet-500/40 transition-all duration-300"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold text-slate-300">
              {/* A school-only student never sits PYQ papers, so the tile
                  reports their own attempts instead of an exam bank they do
                  not have. */}
              {schoolOnly ? 'Solved Questions' : 'Solved PYQs Bank'}
            </span>
            <Award className="w-4 h-4 text-violet-400" />
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2 text-center">
              <span className="text-xs font-mono text-violet-200">
                {testAttempts.length} attempt{testAttempts.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="mt-1">
              <span className="text-[10px] text-violet-200 font-semibold">
                {firstTryAccuracy === null ? 'No questions attempted yet' : `${firstTryAccuracy}% first-try accuracy`}
              </span>
            </div>
          </div>
        </AnimatedCard>
        </StaggerItem>
      </StaggerList>

      {/* Deep analytics are one tap away on phones instead of occupying several
          screens before the student's actionable goals. Tablet/desktop CSS
          expands this wrapper permanently and hides the disclosure summary. */}
      <details className="mobile-dashboard-disclosure rounded-2xl bg-slate-900/70 sm:bg-transparent">
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-bold text-slate-200 sm:hidden">
          <span className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-cyan-400" /> Performance &amp; study patterns</span>
            <span className="text-cyan-300">View details</span>
          </span>
        </summary>
        <div className="space-y-4 pt-2 sm:pt-0">
          {/* Recharts-Powered Performance Trends Analytics (Supabase-integrated) */}
          <PerformanceTrendsAnalytics />

          {/* Study-consistency heatmap built from the student's real goals + test activity */}
          <HeatmapCalendar dailyGoals={dailyGoals} testAttempts={testAttempts} weeks={20} />
        </div>
      </details>

      {/* Horizontal Scrolling Chips for Quick Subject Focus */}
      <StaggerList className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 pt-1 -mx-1 px-1">
        {dashboardSubjectTabs.map((subj) => (
          <StaggerItem key={subj}>
          <Chip
            selected={activeSubjectTab === subj}
            onClick={() => setActiveSubjectTab(subj)}
          >
            <span>{subjectTabLabel(subj)}</span>
          </Chip>
          </StaggerItem>
        ))}
        {!schoolOnly && (
        <StaggerItem>
        <Chip onClick={() => setCurrentView('pyq')}>
          <Target className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
          <span className="text-cyan-300">Solved Papers</span>
        </Chip>
        </StaggerItem>
        )}
        <StaggerItem>
        <Chip onClick={() => setCurrentView('mind-maps')}>
          <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
          <span className="text-amber-300">Mind Map &amp; Flashcards</span>
        </Chip>
        </StaggerItem>
      </StaggerList>

      {/* Main Grid: Left (Daily Goals & PYQ Quick launch) | Right (Syllabus & Recent Tests) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Column (2 cols on desktop) */}
        <div className="lg:col-span-2 space-y-4">
          {/* Library / Book Store / Meri Study — ek tap me (Library hi base hai) */}
          <LibraryQuickCard />

          {/* Quick PYQ Launcher Box — prep track only. A school-only student
              gets the school-side panel instead: their own class subjects and
              how much of the syllabus is done, which is the work they are
              actually doing. */}
          {schoolOnly && (
            <div className="p-4 rounded-2xl bg-slate-900 shadow-sm">
              <div className="flex items-start gap-2">
                <BookOpen className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" aria-hidden="true" />
                <div className="min-w-0">
                  <h2 className="text-sm font-bold leading-snug text-white">
                    {studentStudyLabel(currentUser)}{schoolLinked ? ` · ${currentUser.institutionName || 'your school'}` : ''}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {currentUser.standardClass ? `${currentUser.standardClass} · ` : ''}
                    {syllabusPercent}% of your syllabus ticked off.{' '}
                    {/* Class 1–8 cannot hold an entrance track at all
                        (canSelectExam), so pointing them at Profile → Exam prep
                        would send them looking for a control that is not there. */}
                    {canSelectExam(currentUser.standardClass)
                      ? 'Exam prep (PYQ) add karni ho to Profile → Exam prep se koi exam chuno.'
                      : studentStudyLabel(currentUser) === 'Class study'
                        ? 'Apni class ke syllabus aur chapters se padhai jaari rakho.'
                        : 'Apne syllabus aur study resources se padhai jaari rakho.'}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Chip onClick={() => setCurrentView('syllabus')}>
                  <span className="text-emerald-300">Syllabus Tracker</span>
                </Chip>
                <Chip onClick={() => setCurrentView('study')}>
                  <span className="text-sky-300">Study chapters</span>
                </Chip>
                {seesClassroomTests(currentUser) && (
                  <Chip onClick={() => setCurrentView('test-series')}>
                    <span className="text-amber-300">Classroom Tests</span>
                  </Chip>
                )}
              </div>
            </div>
          )}

          {!schoolOnly && (
          <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-cyan-500/30 shadow-lg shadow-cyan-500/20">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-3">
              <div className="min-w-0 flex items-start gap-2">
                <FileText className="w-4 h-4 shrink-0 mt-0.5 text-cyan-400" />
                <div className="min-w-0">
                  <h2 className="text-sm font-bold leading-snug text-white">
                    Class Study
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Apni class ke syllabus aur chapters se padhai jaari rakho.
                  </p>
                </div>
              </div>
            </div>
          </div>
          )}
          
          {!schoolOnly && (
          <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-cyan-500/30 shadow-lg shadow-cyan-500/20">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
              <div className="min-w-0 flex items-start gap-2">
                <FileText className="w-4 h-4 shrink-0 mt-0.5 text-cyan-400" />
                <div className="min-w-0">
                  <h2 className="text-sm font-bold leading-snug text-white">
                    High-Yield PYQs Explorer
                  </h2>
                  {pyqYearRange && <p className="mt-0.5 text-xs font-medium text-slate-400">{pyqYearRange}</p>}
                </div>
              </div>
              <Button
                variant="ghost"
                className="shrink-0 self-start sm:self-center px-3 py-2"
                onClick={() => setCurrentView('pyq')}
              >
                <span className="text-cyan-400 text-xs font-bold">View All Papers</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {displayedPyqSubjectCards.map((card) => {
                const tone = PYQ_CARD_TONE[card.subj] || PYQ_CARD_TONE.Physics;
                return (
                  <div key={card.subj} className="group">
                    <AnimatedCard
                      onClick={() => openPyqSubject(card.subj, card.topChapter)}
                      lift={-5}
                      className="h-full min-h-28 p-4 rounded-2xl bg-slate-800/80 border border-slate-700/50 shadow-sm cursor-pointer hover:border-cyan-500/50 transition-all"
                    >
                      <div className={`flex items-center justify-between text-xs font-semibold ${tone.text}`}>
                        <span>{card.subj}</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded ${tone.badge}`}>{card.maxYear || '—'}</span>
                      </div>
                      <p
                        title={card.topChapter || 'No questions yet'}
                        className={`min-h-9 text-xs text-slate-300 font-bold mt-2 line-clamp-2 transition ${tone.hover}`}
                      >
                        {card.topChapter || 'No questions yet'}
                      </p>
                      <span className="text-xs text-slate-400 mt-1 block">{card.count} Questions</span>
                    </AnimatedCard>
                  </div>
                );
              })}
            </div>
          </div>
          )}
          {/* Daily Goals Checklist Section */}
          <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-emerald-500/30 shadow-lg shadow-emerald-500/20">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-bold text-white">
                  Today's Preparation Goals
                </h2>
              </div>
              <Button variant="ghost" onClick={() => setCurrentView('daily-goals')}>
                <span className="text-emerald-400 text-xs font-bold">Manage Goals</span>
                <ChevronRight className="w-3 h-3 text-emerald-400" aria-hidden="true" />
              </Button>
            </div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-[10px] font-bold text-emerald-200 tracking-tighter uppercase">
                {todaysGoals(dailyGoals).filter((g) => g.isDone).length}/{todaysGoals(dailyGoals).length} Completed
              </span>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-500 h-full rounded-full transition-all duration-500 shadow-lg shadow-emerald-500/40"
                  style={{ width: `${Math.round((todaysGoals(dailyGoals).filter((g) => g.isDone).length / Math.max(todaysGoals(dailyGoals).length, 1)) * 100)}%` }}
                />
              </div>
            </div>
            <div className="space-y-2">
              {todaysGoals(dailyGoals).slice(0, 4).map((goal) => (
                <div key={goal.id} className="group">
                  <Button
                    variant={goal.isDone ? 'ghost' : 'secondary'}
                    fullWidth
                    align="left"
                    aria-pressed={goal.isDone}
                    onClick={() => handleToggleGoal(goal.id)}
                    className="justify-between gap-3 px-4 py-2.5 rounded-2xl border transition-all hover:border-emerald-500/50"
                  >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-5 h-5 rounded flex items-center justify-center border transition ${
                        goal.isDone
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-slate-600 bg-slate-800'
                      }`}
                    >
                      {goal.isDone && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                    </div>
                    <div>
                      <span className={`text-xs font-semibold ${goal.isDone ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                        {goal.title}
                      </span>
                      <span className="block text-[10px] text-slate-400 font-mono">
                        {goal.completedCount}/{goal.targetCount} {goal.unit}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                    {goal.category}
                  </span>
                  </Button>
                </div>
              ))}
            </div>
          </div>
          {currentUser.role === 'student' && <LearnerCampusCard />}
        </div>

        {/* Right Column: Pomodoro Timer, Daily Challenges, Syllabus & Repetition */}
        <div className="space-y-4">
          {/* Pomodoro Focus Timer */}
          <StudyTimer />

          {/* Daily Challenges with XP/coins */}
          <DailyChallenges />

                {/* Syllabus Progress Snapshot — Night theme */}
          <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-cyan-500/30 shadow-lg shadow-cyan-500/20">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-cyan-400" />
                <h2 className="text-sm font-bold text-white">
                  Syllabus Tracker
                </h2>
              </div>
              <Button variant="ghost" onClick={() => setCurrentView('syllabus')}>
                <span className="text-cyan-400 text-xs font-bold">Full Tracker</span>
                <ChevronRight className="w-3 h-3 text-cyan-400" aria-hidden="true" />
              </Button>
            </div>

            <div className="space-y-3">
              {displayedSyllabus.slice(0, 4).map((ch) => {
                const comp = ch.topics.filter((t) => t.completed).length;
                const total = ch.topics.length;
                const pct = total > 0 ? Math.round((comp / total) * 100) : 0;
                return (
                  <div key={ch.id} className="group">
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                        {ch.standardClass && (
                          <span className="text-xs font-bold px-1.5 py-0.2 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 font-mono">
                            {ch.standardClass}
                          </span>
                        )}
                        <span className="font-semibold text-slate-200">{ch.name}</span>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold text-cyan-400">{pct}%</span>
                    </div>
                    <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          ch.status === 'Completed'
                            ? 'bg-emerald-500 shadow-lg shadow-emerald-500/40'
                            : ch.status === 'Needs Revision'
                            ? 'bg-amber-500 shadow-lg shadow-amber-500/40'
                            : 'bg-cyan-500 shadow-lg shadow-cyan-500/40'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              {displayedSyllabus.length === 0 && (
                <p className="rounded-lg border border-slate-800 bg-slate-950/40 px-3 py-2 text-xs text-slate-400">
                  {activeSubjectTab === 'All'
                    ? 'No syllabus chapters added yet.'
                    : `No ${activeSubjectTab} syllabus chapters added yet.`}
                </p>
              )}
            </div>
          </div>

          {/* Revision Schedule — Night theme */}
          <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-violet-500/30 shadow-lg shadow-violet-500/20">
            <div className="flex items-center gap-2 mb-4">
              <Calendar className="w-4 h-4 text-violet-400" />
              <h2 className="text-sm font-bold text-white">
                Smart Spaced Repetition
              </h2>
            </div>
            <RevisionSchedule />
          </div>

          {/* Study Heatmap — Night theme */}
          <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-cyan-500/30 shadow-lg shadow-cyan-500/20">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" />
                <h2 className="text-sm font-bold text-white">
                  Study Heatmap
                </h2>
              </div>
              <span className="text-[10px] text-cyan-300 font-bold tracking-tighter">Last 20 weeks</span>
            </div>
            <HeatmapCalendar dailyGoals={dailyGoals} testAttempts={testAttempts} weeks={20} />
          </div>

          {/* Notification preferences (reminders, quiet hours, test alert) — Night theme */}
          <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-slate-700/50 shadow-lg">
            <NotificationSettings />
          </div>{/* Live 3-in-1 Pro Pass, Auto-Freeze Personal Pass Bank, AI Quota & BYOK Gemini Key */}
        </div>
      </div>
      <PlanEntitlementBanner />
    </div>
    </PageLoadFade>
  );
};
