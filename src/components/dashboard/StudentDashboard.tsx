import { AffiliationPanel } from '../institution/AffiliationPanel';
import { RevisionSchedule } from './RevisionSchedule';
import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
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
import { Sparkles, Play, TrendingUp, Award, CircleCheck as CheckCircle2, ArrowRight, Flame, Target, ChartBar as BarChart3, Calendar, FileText, ChevronRight, UsersRound as UsersRoundIcon, MessageCircle, Copy, Check } from 'lucide-react';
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
// ✨ Animation: shared motion primitives (page fade, spring buttons, lift cards, stagger lists, streak pop, confetti)
import {
  PageLoadFade,
  AnimatedButton,
  AnimatedCard,
  StaggerList,
  StaggerItem,
  StreakCounter,
  fireGoalConfetti,
} from '../ui/animations';
import { LibraryQuickCard } from './LibraryQuickCard';

const PYQ_CARD_TONE: Record<string, { text: string; badge: string; hover: string }> = {
  Physics: { text: 'text-blue-300', badge: 'bg-blue-500/20 text-blue-300', hover: 'group-hover:text-blue-400' },
  Chemistry: { text: 'text-emerald-300', badge: 'bg-emerald-500/20 text-emerald-300', hover: 'group-hover:text-emerald-400' },
  Mathematics: { text: 'text-purple-300', badge: 'bg-purple-500/20 text-purple-300', hover: 'group-hover:text-purple-400' },
  Biology: { text: 'text-rose-300', badge: 'bg-rose-500/20 text-rose-300', hover: 'group-hover:text-rose-400' },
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
  const copyStudentId = async () => {
    const id = currentUser.schoolConnectId || '';
    try {
      await navigator.clipboard.writeText(id);
      setIdCopied(true);
      setPeopleMsg('Your School-Connect ID was copied — send it to your parent so they can link you.');
      window.setTimeout(() => setIdCopied(false), 2500);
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

  const [activeSubjectTab, setActiveSubjectTab] = useState<'All' | 'Physics' | 'Chemistry' | 'Mathematics'>('All');

  const latestAttempt = testAttempts[0];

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
  const showWeaknessCard = testAttempts.length > 0;

  // Calculate syllabus stats
  const totalTopics = syllabus.reduce((acc, ch) => acc + ch.topics.length, 0);
  const completedTopics = syllabus.reduce(
    (acc, ch) => acc + ch.topics.filter((t) => t.completed).length,
    0
  );
  const syllabusPercent = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  // PYQ launcher cards: per-subject counts + year span from the loaded bank.
  // Only this student's exam counts here — a NEET aspirant must not see JEE
  // papers (or a Mathematics card) on their own dashboard.
  const examQuestions = useMemo(
    () => (questions || []).filter((q) => !currentExam || q.examType === currentExam),
    [questions, currentExam]
  );
  const pyqYearRange = useMemo(() => {
    const years = examQuestions.map((q) => q.year).filter(Boolean);
    if (years.length === 0) return '';
    return `(${Math.max(...years)} - ${Math.min(...years)})`;
  }, [examQuestions]);
  const pyqSubjects = useMemo(() => {
    const scoped = subjectScope(currentUser, institution, currentExam).subjects;
    return (scoped.length ? scoped : (['Physics', 'Chemistry', 'Mathematics'] as SubjectName[])).slice(0, 3);
  }, [currentUser, institution, currentExam]);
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
   * FIX(2026-09-19/N-11): computation moved to lib/dailyGoals so the app-shell
   * reminder scheduler and this card read from one implementation. */
  const currentStreakDays = computeStreak(dailyGoals);
  // Named "today" but previously counted every goal ever completed.
  const activeGoalsToday = todaysGoals(dailyGoals).filter((g) => g.isDone).length;

  // Scheduled local reminders (20:00 goal reminder, 22:00 streak warning,
  // 09:00 daily challenge): the minute-tick now lives in AppShell (see
  // FIX 2026-09-19/N-11 there) because mounting it HERE meant the reminders
  // stopped firing the moment the student navigated to any other view — the
  // dashboard is unmounted on every tab change.

  // FIX(2026-09-19 / N-7, audit): the `|| tests[0]` fallback used to launch ANY
  // paper (a chapter test, a booster) under the label "Launch Live CBT Mock
  // Test" for students with no Full Mock on file — the mislabel the AI-Booster
  // card below had already stopped doing. Same rule now: no Full Mock, no fake
  // launch; the CTA routes to Test Series instead and says so.
  const mockTest = tests.find((t) => t.testType === 'Full Mock');
  // No fallback: starting a Full Mock while calling it an "AI Booster" is a mislabel.
  const aiBoosterTest = tests.find((t) => t.testType === 'AI Booster');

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

  // ✨ Animation: complete a goal → fire the 100-particle confetti burst, then toggle state
  const handleToggleGoal = (goalId: string) => {
    const goal = dailyGoals.find((g) => g.id === goalId);
    if (goal && !goal.isDone) fireGoalConfetti();
    toggleGoal(goalId);
  };

  return (
    // ✨ Animation: page load — fade in + slide up (0.5s)
    <PageLoadFade>
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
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
          <button
            onClick={() => setCurrentView('test-series')}
            className="w-full text-left p-3 rounded-xl border border-blue-500/40 bg-blue-950/40 hover:bg-blue-950/60 transition flex flex-wrap items-center gap-x-3 gap-y-1"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/20 border border-blue-500/30 text-blue-300">
              <Calendar className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-blue-300">
                {today ? 'Aaj ka test' : 'Agla test'}
              </span>
              <span className="block text-sm font-bold text-white truncate">
                {pick.title}
              </span>
              <span className="block text-[11px] text-slate-400">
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
            <span className="flex items-center gap-1 text-xs font-semibold text-blue-300">
              Open <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </span>
          </button>
        );
      })()}
      {/* Main ki institution discovery se aaya panel — dono dikhte hain. */}
      <AffiliationPanel />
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
                <p className="text-[11px] text-slate-400">wants to link as your parent</p>
              </div>
              <div className="flex gap-2 shrink-0">
                {/* ✨ Animation: spring button (hover 1.05 / tap 0.95, stiffness 400) */}
                <AnimatedButton
                  onClick={() => void decideLinkRequest(req.id, true)}
                  disabled={linkReqBusy === req.id}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50"
                >
                  {linkReqBusy === req.id ? 'Working…' : 'Accept'}
                </AnimatedButton>
                {/* ✨ Animation: spring button (hover 1.05 / tap 0.95, stiffness 400) */}
                <AnimatedButton
                  onClick={() => void decideLinkRequest(req.id, false)}
                  disabled={linkReqBusy === req.id}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white text-xs font-bold disabled:opacity-50"
                >
                  Decline
                </AnimatedButton>
              </div>
            </div>
          ))}
          {linkReqMsg && <p className="text-xs text-amber-200">{linkReqMsg}</p>}
        </div>
      )}

      {/* Top Banner / Student Greeting */}
      <div className="p-5 rounded-xl bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 border border-slate-700/80 shadow-lg text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-400/30">
              {currentExam} Target
            </span>
            <span className="text-xs text-slate-400 font-mono">ID: {currentUser.schoolConnectId}</span>
          </div>
          {/* The H1 names the PAGE, not the visitor. "Welcome back, Aarav" is a
              greeting, and a greeting tells neither a reader nor a search
              engine what this screen is — the name is still right here in the
              line under it. */}
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
            {currentExam ? `${currentExam} Prep Dashboard` : 'Your Prep Dashboard'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Welcome back, {currentUser.name}!{' '}
            {currentUser.institutionName
              ? `Enrolled at ${currentUser.institutionName}${currentUser.targetExam ? ` • Targeting ${currentUser.targetExam}` : ''}`
              : 'Independent Aspirant • Pro-Active AI Mentorship Active'}
          </p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          {/* ✨ Animation: spring CTA button (hover 1.05 / tap 0.95) */}
          <AnimatedButton
            onClick={handleLaunchMock}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md shadow-blue-600/30 transition"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>{mockTest ? 'Launch Live CBT Mock Test' : 'Browse Test Series'}</span>
          </AnimatedButton>
          {/* ✨ Animation: spring CTA button (hover 1.05 / tap 0.95) */}
          <AnimatedButton
            onClick={() => setCurrentView('pyq')}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium text-xs transition"
          >
            <span>Solve PYQs</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </AnimatedButton>
          {/* WhatsApp share progress */}
          <AnimatedButton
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
            className="flex items-center justify-center p-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition"
            title="Share my progress on WhatsApp"
            aria-label="Share progress on WhatsApp"
          >
            <MessageCircle className="w-4 h-4" />
          </AnimatedButton>
          {/* PDF export dropdown */}
          <ExportButton />
        </div>
      </div>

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
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wide">
                  Pro-Active AI Weakness Alert
                </span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-300 font-medium">
                  Spaced Repetition Due
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1">
                You missed questions in <strong className="text-amber-200">{weakSubject || 'a few topics'}</strong> on your last mock test.{' '}
                {aiBoosterTest
                  ? 'A 10-minute targeted booster test is ready.'
                  : 'No booster test is published yet — ask the tutor below or browse the test series.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
            {/* ✨ Animation: spring CTA button (hover 1.05 / tap 0.95) */}
            <AnimatedButton
              onClick={handleLaunchBooster}
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-sm transition"
            >
              <Play className="w-3.5 h-3.5 fill-slate-950" />
              <span>{aiBoosterTest ? 'Start 10-Min AI Booster' : 'Browse Test Series'}</span>
            </AnimatedButton>
            {/* Weak-topic AI pack: flashcards + mind map + notes + plan + booster, saved in Revise */}
            <AnimatedButton
              onClick={() => {
                requestRevisionOpen({ tab: 'weak' });
                setCurrentView('revise');
              }}
              className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition"
              title="Flashcards, mind map, revision notes, 7-day plan and a booster test for your weak chapters"
              data-testid="dashboard-weak-pack"
            >
              Weak-Topic AI Pack
            </AnimatedButton>
            {/* ✨ Animation: spring button (hover 1.05 / tap 0.95) */}
            <AnimatedButton
              onClick={() => triggerAIQuickPrompt('Analyze my mistakes in ' + (weakSubject || 'my weakest topics') + ' and suggest 5 high-yield shortcut formulas.')}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium transition"
            >
              Ask Tutor
            </AnimatedButton>
          </div>
        </div>
      </div>
      )}

      {/* My people — the role-to-role links a student actually needs.
          Every button here resolves to a real conversation (or says exactly why
          it cannot yet); none of them is decorative. */}
      <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-md">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <MessageCircle className="w-4 h-4 text-cyan-400" />
            <span>My people</span>
          </div>
          <button
            onClick={() => setCurrentView('doubt-chat')}
            className="text-[11px] font-bold text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 transition"
          >
            All chats <ChevronRight className="w-3 h-3" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <AnimatedButton
            onClick={() => (parentLinked ? void runPeopleAction('parent', openParentChat) : void copyStudentId())}
            disabled={peopleBusy === 'parent'}
            className="p-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-left transition disabled:opacity-60"
            title={
              parentLinked
                ? 'Open the chat with your linked parent'
                : 'No parent linked yet — tap to copy your School-Connect ID and send it to your parent'
            }
          >
            <span className="flex items-center gap-2 text-xs font-bold text-emerald-300">
              {parentLinked ? (
                <UsersRoundIcon className="w-3.5 h-3.5" />
              ) : idCopied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {parentChannel ? parentChannel.title : linkedParent ? linkedParent.parentName : 'No parent linked yet'}
            </span>
            <span className="block text-[10px] text-slate-400 mt-0.5">
              {peopleBusy === 'parent'
                ? 'Opening…'
                : parentLinked
                ? 'Message your parent directly'
                : idCopied
                ? 'ID copied — send it to your parent'
                : 'Tap to copy your ID ' + currentUser.schoolConnectId}
            </span>
          </AnimatedButton>

          <AnimatedButton
            onClick={() => {
              if (classGroupChannel) {
                openClassGroupChat(classGroupChannel.subject);
                setPeopleMsg(`Opened “${classGroupChannel.title}”.`);
              } else {
                setPeopleMsg('No class group chat exists for your batch yet — ask your institution to add one.');
              }
            }}
            className="p-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-left transition"
            title="Open your batch's class group chat"
          >
            <span className="flex items-center gap-2 text-xs font-bold text-blue-300">
              <UsersRoundIcon className="w-3.5 h-3.5" />
              {classGroupChannel ? classGroupChannel.title : 'Class group'}
            </span>
            <span className="block text-[10px] text-slate-400 mt-0.5">
              {classGroupChannel ? 'Batch announcements & group doubts' : 'No batch group yet'}
            </span>
          </AnimatedButton>

          <AnimatedButton
            onClick={async () => {
              // FIX(C5): openChatWithTeacher is async now — it resolves a real
              // teacher and CREATES the channel when none exists, instead of
              // dead-ending with "ask your institution".
              if (facultyChannel) {
                const res = await openChatWithTeacher(facultyChannel.subject || ('Physics' as never));
                setPeopleMsg(res.message === 'opened' ? `Opened “${facultyChannel.title}”.` : res.message);
              } else {
                const res = await openChatWithTeacher('Physics' as never);
                setPeopleMsg(res.message === 'opened' ? 'Opened your faculty doubt chat.' : res.message);
              }
            }}
            className="p-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-left transition"
            title="Open your 1-on-1 teacher doubt chat"
          >
            <span className="flex items-center gap-2 text-xs font-bold text-purple-300">
              <Sparkles className="w-3.5 h-3.5" />
              {facultyChannel ? facultyChannel.title : 'My teacher'}
            </span>
            <span className="block text-[10px] text-slate-400 mt-0.5">
              {facultyChannel ? 'Ask a subject doubt 1-on-1' : 'No faculty chat yet'}
            </span>
          </AnimatedButton>
        </div>
        {peopleMsg && <p className="text-[11px] text-slate-300 mt-2.5">{peopleMsg}</p>}
      </div>

      {/* 4 Core Metric Cards - Stacks vertically on mobile */}
      {/* ✨ Animation: grid staggers each stats card in 0.1s apart */}
      <StaggerList className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* ✨ Animation: stats card lifts on hover (y:-8, spring 300) */}
        <StaggerItem>
        <AnimatedCard
          onClick={() => setCurrentView('syllabus')}
          className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-md flex flex-col justify-between cursor-pointer hover:border-slate-700"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold text-slate-300">Syllabus Completion</span>
            <Target className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-white">{syllabusPercent}%</span>
              <span className="text-[10px] text-slate-400 font-mono font-medium">{completedTopics}/{totalTopics} topics</span>
            </div>
            <div className="w-full bg-slate-800/90 h-2 rounded-full mt-2 overflow-hidden">
              <div
                className="bg-cyan-500 h-full rounded-full transition-all duration-500 shadow-sm shadow-cyan-500/50"
                style={{ width: `${syllabusPercent}%` }}
              />
            </div>
          </div>
        </AnimatedCard>
        </StaggerItem>

        {/* ✨ Animation: stats card lifts on hover + stagger entrance */}
        <StaggerItem>
        <AnimatedCard
          onClick={() => setCurrentView('test-series')}
          className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-md flex flex-col justify-between cursor-pointer hover:border-slate-700"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold text-slate-300">Recent CBT Accuracy</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-emerald-400">
                {latestAttempt ? `${latestAttempt.accuracy}%` : '--'}
              </span>
              <span className="text-[10px] text-emerald-300 font-mono font-semibold">
                {latestAttempt
                  ? latestAttempt.percentile != null
                    ? `Percentile: ${latestAttempt.percentile}`
                    : `${latestAttempt.correctAnswers}/${latestAttempt.totalQuestions} correct`
                  : 'Take your first test'}
              </span>
            </div>
            <div className="w-full bg-slate-800/90 h-2 rounded-full mt-2 overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-500 shadow-sm shadow-emerald-500/50"
                style={{ width: `${latestAttempt ? latestAttempt.accuracy : 0}%` }}
              />
            </div>
          </div>
        </AnimatedCard>
        </StaggerItem>

        {/* ✨ Animation: streak stats card lifts on hover + stagger entrance */}
        <StaggerItem>
        <AnimatedCard
          onClick={() => setCurrentView('daily-goals')}
          className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-md flex flex-col justify-between cursor-pointer hover:border-slate-700"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold text-slate-300">Daily Prep Streak</span>
            {/* ✨ Animation: 🔥 flame pops (scale+spin, spring 200) whenever the streak number changes */}
            <StreakCounter value={currentStreakDays}>
              <Flame className="w-4 h-4 text-amber-400 fill-amber-400" />
            </StreakCounter>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              {/* ✨ Animation: streak number spins/scales on change (spring stiffness 200) */}
              <StreakCounter value={currentStreakDays} className="text-2xl font-black text-amber-300">
                {currentStreakDays} Day{currentStreakDays === 1 ? '' : 's'}
              </StreakCounter>
              <span className="text-[10px] text-emerald-400 font-semibold">
                {activeGoalsToday > 0 ? `${activeGoalsToday} goal${activeGoalsToday === 1 ? '' : 's'} done` : 'No goals logged today'}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              {currentStreakDays > 0
                ? 'Keep the streak alive — finish a daily goal today.'
                : 'Complete a daily goal to start your streak.'}
            </p>
          </div>
        </AnimatedCard>
        </StaggerItem>

        {/* ✨ Animation: stats card lifts on hover + stagger entrance */}
        <StaggerItem>
        <AnimatedCard
          onClick={() => setCurrentView('pyq')}
          className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-md flex flex-col justify-between cursor-pointer hover:border-slate-700"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold text-slate-300">Solved PYQs Bank</span>
            <Award className="w-4 h-4 text-purple-400" />
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-purple-300">{solvedPyqCount}</span>
              <span className="text-[10px] text-purple-300 font-medium font-mono">
                {testAttempts.length} attempt{testAttempts.length === 1 ? '' : 's'}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              {firstTryAccuracy === null
                ? 'No questions attempted yet'
                : `${firstTryAccuracy}% first-try accuracy`}
            </p>
          </div>
        </AnimatedCard>
        </StaggerItem>
      </StaggerList>

      {/* Recharts-Powered Performance Trends Analytics (Supabase-integrated) */}
      <PerformanceTrendsAnalytics />

      {/* Study-consistency heatmap built from the student's real goals + test activity */}
      <HeatmapCalendar dailyGoals={dailyGoals} testAttempts={testAttempts} weeks={20} />

      {/* Horizontal Scrolling Chips for Quick Subject Focus */}
      {/* ✨ Animation: chip row staggers in 0.1s apart; each chip springs on hover/tap */}
      <StaggerList className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 pt-1 -mx-1 px-1">
        {(['All', 'Physics', 'Chemistry', 'Mathematics'] as const).map((subj) => (
          <StaggerItem key={subj}>
          {/* ✨ Animation: spring chip button (hover 1.05 / tap 0.95, stiffness 400) */}
          <AnimatedButton
            onClick={() => setActiveSubjectTab(subj)}
            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-colors shrink-0 flex items-center gap-1.5 min-h-[38px] ${
              activeSubjectTab === subj
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/30 border border-blue-400/40 ring-1 ring-blue-400/30'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
            }`}
          >
            <span>{subj === 'All' ? '🌟 All Subjects' : subj === 'Physics' ? '⚡ Physics' : subj === 'Chemistry' ? '🧪 Chemistry' : '📐 Mathematics'}</span>
          </AnimatedButton>
          </StaggerItem>
        ))}
        <StaggerItem>
        {/* ✨ Animation: spring chip button (hover 1.05 / tap 0.95) */}
        <AnimatedButton
          onClick={() => setCurrentView('pyq')}
          className="px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-500/30 flex items-center gap-1.5 min-h-[38px]"
        >
          <span>🎯 Solved Papers</span>
        </AnimatedButton>
        </StaggerItem>
        <StaggerItem>
        {/* ✨ Animation: spring chip button (hover 1.05 / tap 0.95) */}
        <AnimatedButton
          onClick={() => setCurrentView('mind-maps')}
          className="px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-500/30 flex items-center gap-1.5 min-h-[38px]"
        >
          <span>⚡ Mind Map &amp; Flashcards</span>
        </AnimatedButton>
        </StaggerItem>
      </StaggerList>

      {/* Main Grid: Left (Daily Goals & PYQ Quick launch) | Right (Syllabus & Recent Tests) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 cols on desktop) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Library / Book Store / Meri Study — ek tap me (Library hi base hai) */}
          <LibraryQuickCard />

          {/* Quick PYQ Launcher Box */}
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-400" />
                <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                  High-Yield PYQs Explorer {pyqYearRange}
                </h2>
              </div>
              {/* ✨ Animation: spring link button (hover 1.05 / tap 0.95) */}
              <AnimatedButton
                onClick={() => setCurrentView('pyq')}
                className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 font-medium"
              >
                <span>View All Papers</span>
                <ArrowRight className="w-3 h-3" />
              </AnimatedButton>
            </div>

            {/* ✨ Animation: PYQ exam cards stagger in + lift on hover (y:-8, spring 300) */}
            <StaggerList className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {pyqSubjectCards.map((card) => {
                const tone = PYQ_CARD_TONE[card.subj] || PYQ_CARD_TONE.Physics;
                return (
                  <StaggerItem key={card.subj}>
                    <AnimatedCard
                      onClick={() => openPyqSubject(card.subj, card.topChapter)}
                      lift={-5}
                      className="p-3 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700 cursor-pointer group"
                    >
                      <div className={`flex items-center justify-between text-xs font-semibold ${tone.text}`}>
                        <span>{card.subj}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded ${tone.badge}`}>{card.maxYear || '—'}</span>
                      </div>
                      <p className={`text-xs text-slate-300 font-bold mt-1.5 transition ${tone.hover}`}>
                        {card.topChapter || 'No questions yet'}
                      </p>
                      <span className="text-[10px] text-slate-400 mt-1 block">{card.count} Questions</span>
                    </AnimatedCard>
                  </StaggerItem>
                );
              })}
            </StaggerList>
          </div>

          {/* Daily Goals Checklist Section */}
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                  Today's Preparation Goals
                </h2>
              </div>
              {/* ✨ Animation: spring link button (hover 1.05 / tap 0.95) */}
              <AnimatedButton
                onClick={() => setCurrentView('daily-goals')}
                className="text-xs text-blue-400 hover:text-blue-300 font-medium"
              >
                Manage Goals
              </AnimatedButton>
            </div>

            {/* ✨ Animation: goals list staggers in one-by-one (0.1s, slide from left) */}
            <StaggerList className="space-y-2">
              {/* Sirf AAJ ke goals (Daily Goals page bhi yahi helper use karta
                  hai) — warna kal ka adhoora goal bhi yahan dikh jata tha. */}
              {todaysGoals(dailyGoals).slice(0, 4).map((goal) => (
                <StaggerItem
                  key={goal.id}
                  // ✨ Animation: completing a goal fires the confetti burst (spec #6)
                  onClick={() => handleToggleGoal(goal.id)}
                  className={`p-3 rounded-lg border flex items-center justify-between cursor-pointer transition ${
                    goal.isDone
                      ? 'bg-slate-900/60 border-slate-800 text-slate-500'
                      : 'bg-slate-800/60 border-slate-700 hover:border-slate-600 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-5 h-5 rounded flex items-center justify-center border transition ${
                        goal.isDone
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-slate-600 bg-slate-800'
                      }`}
                    >
                      {goal.isDone && <CheckCircle2 className="w-3.5 h-3.5" />}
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

                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400">
                    {goal.category}
                  </span>
                </StaggerItem>
              ))}
            </StaggerList>
          </div>
        </div>

        {/* Right Column: Pomodoro Timer, Daily Challenges, Syllabus & Repetition */}
        <div className="space-y-6">
          {/* Pomodoro Focus Timer */}
          <StudyTimer />

          {/* Daily Challenges with XP/coins */}
          <DailyChallenges />

          {/* Syllabus Progress Snapshot */}
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-indigo-400" />
                <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                  Syllabus Tracker
                </h2>
              </div>
              {/* ✨ Animation: spring link button (hover 1.05 / tap 0.95) */}
              <AnimatedButton
                onClick={() => setCurrentView('syllabus')}
                className="text-xs text-blue-400 hover:text-blue-300 font-medium"
              >
                Full Tracker
              </AnimatedButton>
            </div>

            <div className="space-y-3">
              {syllabus.slice(0, 4).map((ch) => {
                const comp = ch.topics.filter((t) => t.completed).length;
                const total = ch.topics.length;
                // A chapter with no topics (or a corrupt persisted row) would make
                // this 0/0 and render "NaN%" on the dashboard.
                const pct = total > 0 ? Math.round((comp / total) * 100) : 0;
                return (
                  <div key={ch.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200 truncate max-w-[180px]">{ch.name}</span>
                      <span className="text-[10px] font-mono text-blue-400 font-semibold">{pct}%</span>
                    </div>
                    <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          ch.status === 'Completed'
                            ? 'bg-emerald-500'
                            : ch.status === 'Needs Revision'
                            ? 'bg-amber-500'
                            : 'bg-blue-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 7-Day Spaced Repetition Card */}
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div className="flex items-center gap-2 mb-3">
              <Calendar className="w-4 h-4 text-purple-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                Smart Spaced Repetition
              </h2>
            </div>
            <RevisionSchedule />
          </div>

          {/* Notification preferences (reminders, quiet hours, test alert) */}
          <NotificationSettings />
        </div>
      </div>
    </div>
    </PageLoadFade>
  );
};
