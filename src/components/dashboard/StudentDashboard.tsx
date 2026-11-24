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
import { Sparkles, Play, TrendingUp, Award, CircleCheck as CheckCircle2, ArrowRight, Flame, Target, Zap, ChartBar as BarChart3, Calendar, Clock, FileText, ChevronRight, UsersRound as UsersRoundIcon, MessageCircle, Copy, Check, BookOpen } from 'lucide-react';
import { HeatmapCalendar } from '../ui/HeatmapCalendar';
import { ExportButton } from '../ui/ExportButton';
import { shareToWhatsApp } from '../../utils/whatsappShare';
import { subjectScope } from '../../lib/subjectScope';
import { requestPyqOpen, requestRevisionOpen } from '../../lib/studyHandoff';
import type { SubjectName } from '../../types';
import {
  PageLoadFade,
  fireGoalConfetti,
} from '../ui/animations';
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

const CARD_SURFACE =
  'rounded-2xl border border-white/[0.08] shadow-[0_8px_30px_rgba(0,0,0,0.4)] bg-[#0D1526]/90';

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

  const [peopleMsg, setPeopleMsg] = useState<string | null>(null);
  const [peopleBusy, setPeopleBusy] = useState<string | null>(null);

  const linkedParent = (currentUser.incomingChildRequests || []).find((r) => r.status === 'accepted');
  const parentChannel = channels.find((c) => c.type === 'student_parent');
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

  const latestAttempt = useMemo(() => latestAttemptOf(testAttempts), [testAttempts]);
  const isIndependentAspirant = currentUser.accountType === 'independent' || !currentUser.institutionId;
  const schoolOnly = isSchoolOnly(currentUser);
  const schoolLinked = isSchoolLinked(currentUser);
  const onExamTrack = hasExamTrack(currentUser);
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

  const latestHadMiss =
    !!latestAttempt &&
    Number.isFinite(latestAttempt.correctAnswers) &&
    Number.isFinite(latestAttempt.totalQuestions) &&
    latestAttempt.correctAnswers < latestAttempt.totalQuestions;
  const showWeaknessCard = testAttempts.length > 0 && latestHadMiss;

  const scopedSyllabus = useMemo(() => {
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

  const myOwnRecord = ownSyllabusRecord(studentSyllabusRecords, currentUser);
  const myScopedSyllabus = withOwnProgress(scopedSyllabus, myOwnRecord);
  const { done: completedTopics, total: totalTopics, percent: syllabusPercent } = topicProgress(myScopedSyllabus);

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

  const currentStreakDays = computeStreak(dailyGoals);
  const goalsToday = todaysGoals(dailyGoals);
  const activeGoalsToday = goalsToday.filter((g) => g.isDone).length;
  const nextOpenGoal = goalsToday.find((g) => !g.isDone);

  const homeAudience = createTestAudienceGate(currentUser, institution, testAttempts);
  const mockTest = tests.find((t) => t.testType === 'Full Mock' && homeAudience.canSit(t));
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
      <div className="bg-[#060A13] min-h-screen">
        {/* Fixed Left Sidebar */}
        <aside className="fixed inset-y-0 left-0 w-60 shrink-0 bg-[#080E1A] border-r border-white/[0.06] flex flex-col justify-between p-4 z-40">
          {/* Top: App Logo */}
          <div className="flex items-center gap-2 mb-8">
            <div className="w-6 h-6 bg-gradient-to-br from-cyan-400 to-blue-600 rounded-lg flex items-center justify-center">
              <BookOpen className="w-3 h-3 text-white" />
            </div>
            <span className="text-sm font-bold text-white tracking-tight whitespace-nowrap">
              School-Connect
            </span>
          </div>

          {/* Middle: Navigation */}
          <nav className="flex-1 overflow-y-auto space-y-1 mt-6">
            <Button
              variant="primary"
              fullWidth
              align="left"
              onClick={() => setCurrentView('dashboard')}
              className="whitespace-nowrap bg-gradient-to-br from-blue-600 to-blue-700 text-white"
              aria-current="page"
            >
              Dashboard
            </Button>
            <Button
              variant="ghost"
              fullWidth
              align="left"
              onClick={() => setCurrentView('test-series')}
              className="whitespace-nowrap"
            >
              Tests
            </Button>
            <Button
              variant="ghost"
              fullWidth
              align="left"
              onClick={() => setCurrentView('syllabus')}
              className="whitespace-nowrap"
            >
              Syllabus
            </Button>
            <Button
              variant="ghost"
              fullWidth
              align="left"
              onClick={() => setCurrentView('pyq')}
              className="whitespace-nowrap"
            >
              PYQs
            </Button>
            <Button
              variant="ghost"
              fullWidth
              align="left"
              onClick={() => setCurrentView('revise')}
              className="whitespace-nowrap"
            >
              Revision
            </Button>
            <Button
              variant="ghost"
              fullWidth
              align="left"
              onClick={() => setCurrentView('analytics')}
              className="whitespace-nowrap"
            >
              Analytics
            </Button>
            <Button
              variant="ghost"
              fullWidth
              align="left"
              onClick={() => setCurrentView('bookmarks')}
              className="relative whitespace-nowrap group"
            >
              Bookmarks
              <span className="absolute right-2 top-1/2 -translate-y-1/2 bg-blue-600 text-[10px] px-1 py-0.5 rounded-full text-white">
                3
              </span>
            </Button>
            <Button
              variant="ghost"
              fullWidth
              align="left"
              onClick={() => setCurrentView('messages')}
              className="whitespace-nowrap"
            >
              Messages
            </Button>
            <Button
              variant="ghost"
              fullWidth
              align="left"
              onClick={() => setCurrentView('profile')}
              className="whitespace-nowrap"
            >
              Profile
            </Button>
            <Button
              variant="ghost"
              fullWidth
              align="left"
              onClick={() => setCurrentView('settings')}
              className="whitespace-nowrap"
            >
              Settings
            </Button>
          </nav>

          {/* Bottom: Go Premium pinned */}
          <div className="mt-4 rounded-2xl p-4 bg-gradient-to-b from-[#131D36] to-[#0B1120] border border-blue-500/20">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0">
                <Award className="w-4 h-4 text-amber-400" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xs font-bold text-white whitespace-nowrap">Go Premium</h2>
                <p className="mt-0.5 text-[10px] text-slate-400 truncate">
                  Unlock premium tests, detailed analytics, and more.
                </p>
              </div>
            </div>
            <div className="mt-3">
              <Button variant="primary" fullWidth onClick={() => setCurrentView('book-store')} className="text-[10px] py-2 whitespace-nowrap">
                Upgrade Now →
              </Button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-6 max-w-[1440px] mx-auto space-y-4">
          {/* Top Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-2">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold text-white whitespace-nowrap">
                Welcome back, {currentUser.name}
              </h1>
              <p className="text-sm text-slate-400 whitespace-nowrap">
                Keep learning. Keep growing. Keep winning. 🚀
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-cyan-900/30 border border-cyan-500/30">
                <Target className="w-3 h-3 text-cyan-400" />
                <div className="text-left whitespace-nowrap">
                  <span className="text-xs font-bold text-white">JEE Target</span>
                  <span className="text-[10px] text-cyan-200">99+ Percentile</span>
                </div>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800/50 border border-slate-700">
                <FileText className="w-3 h-3 text-slate-400" />
                <div className="text-left whitespace-nowrap">
                  <span className="text-xs font-bold text-white">Student ID</span>
                  <span className="text-[10px] text-slate-300 font-mono">
                    {currentUser.schoolConnectId}
                  </span>
                </div>
              </div>
              <Button variant="ghost" size="sm" className="p-2">
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
              </Button>
              <Button variant="ghost" size="sm" className="p-2">
                <Bell className="w-4 h-4" aria-hidden="true" />
              </Button>
              <div className="flex items-center gap-2 p-1.5 bg-[#111827] border border-white/[0.06] rounded-full">
                <span className="text-yellow-400 text-xs">☀️</span>
                <div className="w-5 h-2 bg-[#3B82F6] rounded-full"></div>
                <span className="text-indigo-400 text-xs">🌙</span>
              </div>
              <div className="flex items-center gap-2">
                <img
                  src={currentUser.avatar || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(currentUser.name)}
                  alt={currentUser.name}
                  className="w-8 h-8 rounded-full border border-white/[0.1]"
                />
              </div>
            </div>
          </div>

          {/* ==================== ROW 1: 4 Equal KPI Cards ==================== */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* Syllabus Completion */}
            <div className={`${CARD_SURFACE} h-[164px] p-5 flex flex-col justify-between overflow-hidden min-w-0`}>
              <h2 className="text-xs font-semibold text-cyan-300 whitespace-nowrap truncate">
                Syllabus Completion
              </h2>
              <div className="flex items-center gap-4 min-w-0">
                <div className="relative w-20 h-20 shrink-0">
                  <svg className="w-20 h-20 transform -rotate-90" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="40" fill="none" stroke="#1E293B" strokeWidth="8" />
                    <circle cx="50" cy="50" r="40" fill="none" stroke="#22D3EE" strokeWidth="8" strokeDasharray={`${syllabusPercent * 2.52}, 252`} strokeLinecap="round" className="transition-all duration-1000" />
                    <text x="50" y="52" fontSize="13" fontWeight="black" fill="#FFFFFF" textAnchor="middle">{syllabusPercent}%</text>
                  </svg>
                </div>
                <div className="min-w-0 text-right">
                  <span className="text-emerald-400 text-xs font-bold block whitespace-nowrap">Completed</span>
                  <span className="text-[10px] text-slate-400 block truncate">Keep going!</span>
                </div>
              </div>
              <div className="text-[10px] text-emerald-300 font-semibold flex items-center gap-0.5 whitespace-nowrap">
                <span>↑</span> <span>6% vs last test</span>
              </div>
            </div>

            {/* Recent Test Accuracy */}
            <div className={`${CARD_SURFACE} h-[164px] p-5 flex flex-col justify-between overflow-hidden min-w-0`}>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-semibold text-emerald-300 whitespace-nowrap truncate">
                  {accuracyMetricLabel}
                </h2>
                <TrendingUp className="w-3 h-3 text-emerald-400" />
              </div>
              <div className="flex items-end gap-2 mb-2 min-w-0">
                <span className="text-3xl font-black text-white">{latestAttempt?.accuracy ?? '--'}%</span>
              </div>
              <div className="flex items-center gap-0.5 text-[10px] text-emerald-300 font-semibold mb-2 whitespace-nowrap">
                <span>↑</span> <span>6% vs last test</span>
              </div>
              <div className="w-full h-6 flex items-end gap-0.5 relative min-w-0">
                {[80, 72, 86, 78, 84].map((v, i) => (
                  <div key={i} className="w-1/5 rounded-t-sm bg-emerald-500/30" style={{ height: `${v}%` }} />
                ))}
              </div>
            </div>

            {/* Daily Streak */}
            <div className={`${CARD_SURFACE} h-[164px] p-5 flex flex-col justify-between overflow-hidden min-w-0`}>
              <h2 className="text-xs font-semibold text-amber-300 whitespace-nowrap truncate">
                Daily Streak
              </h2>
              <div className="flex items-center gap-9 mb-2">
                <Flame className="w-5 h-5 text-amber-400" />
                <span className="text-3xl font-black text-amber-400">{currentStreakDays}</span>
                <span className="text-[10px] text-amber-200 align-bottom">days</span>
              </div>
              <p className="text-[10px] text-amber-300 font-semibold text-center mb-3 whitespace-nowrap">
                Keep the fire going!
              </p>
              <div className="grid grid-cols-7 gap-2 text-center">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => (
                  <div key={day} className="flex flex-col items-center gap-1">
                    <span className="text-[10px] text-slate-400">{day}</span>
                    <div className="w-2 h-2 rounded-full">
                      {i < currentStreakDays ? (
                        <span className="w-2 h-2 rounded-full bg-emerald-400 block" />
                      ) : (
                        <span className="w-2 h-2 rounded-full bg-slate-700 block" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Solved PYQs */}
            <div className={`${CARD_SURFACE} h-[164px] p-5 flex flex-col justify-between overflow-hidden min-w-0`}>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-semibold text-violet-300 whitespace-nowrap truncate">
                  {schoolOnly ? 'Solved Questions' : 'Solved PYQs'}
                </h2>
                <Award className="w-3 h-3 text-violet-400" />
              </div>
              <div className="text-center mb-1 min-w-0">
                <span className="text-3xl font-black text-white whitespace-nowrap">{solvedPyqCount}</span>
              </div>
              <span className="text-xs text-slate-400 block whitespace-nowrap truncate">Questions Solved</span>
              <div className="mt-4 flex items-center justify-center gap-2 min-w-0">
                <Button variant="ghost" size="sm" onClick={() => setCurrentView(schoolOnly ? 'syllabus' : 'pyq')} className="px-2 py-1.5 whitespace-nowrap">
                  <span className="text-[10px] text-cyan-300 font-bold">View PYQs</span>
                  <ChevronRight className="w-3 h-3 text-cyan-300" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>

          {/* ==================== ROW 2: 3-Column Bento ==================== */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1.15fr_0.9fr] gap-4 items-stretch lg:h-[248px]">
            {/* Col 1 — Aaj ka test */}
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
                <div className={`${CARD_SURFACE} h-full p-5 flex flex-col justify-between relative overflow-hidden min-w-0 lg:h-[248px]`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-cyan-400" />
                      <span className="text-xs font-bold text-cyan-300 tracking-tight whitespace-nowrap uppercase">
                        {today ? 'Aaj ka test' : 'Agla test'}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 text-[10px] font-bold border border-blue-500/20 whitespace-nowrap">
                      Upcoming Test
                    </span>
                  </div>
                  <h2 className="text-sm font-bold text-white mb-1 whitespace-nowrap truncate">{pick.title}</h2>
                  <p className="text-xs text-slate-400 mb-5 whitespace-nowrap truncate">
                    {pick.scheduledAt
                      ? new Date(pick.scheduledAt).toLocaleString([], {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : ''}{' '}
                    · {pick.durationMinutes} min
                  </p>
                  <div className="flex items-center justify-between pt-4 border-t border-white/[0.06]">
                    <Button variant="secondary" fullWidth onClick={() => setCurrentView('test-series')} className="px-4 py-2.5 text-xs whitespace-nowrap">
                      View Details <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    </Button>
                    <div className="w-12 h-12 flex items-center justify-center rounded-full bg-cyan-500/10 border border-cyan-500/20">
                      <Clock className="w-5 h-5 text-cyan-400" />
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Col 2 — Daily Goals */}
            <div className={`${CARD_SURFACE} h-full p-5 flex flex-col justify-between overflow-hidden min-w-0 lg:h-[248px]`}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <h2 className="text-sm font-bold text-white whitespace-nowrap truncate">
                    Daily Goals
                  </h2>
                </div>
                <span className="text-xs font-bold text-emerald-300 whitespace-nowrap">
                  {todaysGoals(dailyGoals).filter((g) => g.isDone).length}/{todaysGoals(dailyGoals).length} Completed
                </span>
              </div>
              <div className="space-y-3 min-w-0">
                {todaysGoals(dailyGoals).map((goal) => {
                  const pct = goal.targetCount > 0 ? Math.round((goal.completedCount / goal.targetCount) * 100) : 0;
                  const iconMap: Record<string, any> = {
                    pyq: Target,
                    chapter: BookOpen,
                    mock: Play,
                    notes: FileText,
                  };
                  const Icon = iconMap[goal.category.toLowerCase()] || Check;
                  return (
                    <div key={goal.id} className="group space-y-2 min-w-0">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-6 h-6 rounded bg-[#1E293B] flex items-center justify-center shrink-0">
                            <Icon className="w-3 h-3 text-emerald-400" />
                          </div>
                          <span className={`text-xs font-semibold ${goal.isDone ? 'line-through text-slate-500' : 'text-slate-100'}`} className="whitespace-nowrap truncate">
                            {goal.title}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono whitespace-nowrap">
                            {goal.completedCount}/{goal.targetCount}
                          </span>
                        </div>
                        {goal.isDone && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                      </div>
                      <div className="w-full bg-[#1E293B] h-1.5 rounded-full overflow-hidden min-w-0">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${goal.isDone ? 'bg-emerald-500 shadow-[0_0_10px_rgba(34,197,94,0.4)]' : 'bg-emerald-500/20'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                {todaysGoals(dailyGoals).length === 0 && (
                  <p className="text-xs text-slate-400 text-center whitespace-nowrap">No goals set for today.</p>
                )}
              </div>
            </div>

            {/* Col 3 — Stacked Chat Cards */}
            <div className="h-full flex flex-col gap-4 min-w-0 lg:h-[248px]">
              <div className="flex-1 p-5 flex items-center justify-between min-w-0">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center shrink-0">
                    <UsersRoundIcon className="w-4 h-4 text-emerald-400" />
                  </div>
                  <span className="text-xs font-bold text-emerald-200 whitespace-nowrap truncate">Chat with Parent</span>
                </div>
                <div className="w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center shrink-0">
                  <ChevronRight className="w-2.5 h-2.5 text-emerald-400" aria-hidden="true" />
                </div>
              </div>
              <div className="flex-1 p-5 flex items-center justify-between min-w-0">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-violet-500/20 border border-violet-500/30 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-violet-400" />
                  </div>
                  <span className="text-xs font-bold text-violet-200 whitespace-nowrap truncate">Chat with Teacher</span>
                </div>
                <div className="w-5 h-5 rounded-full bg-violet-500/20 border border-violet-500/30 flex items-center justify-center shrink-0">
                  <ChevronRight className="w-2.5 h-2.5 text-violet-400" aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>

          {/* ==================== ROW 3: 4 Equal Bottom Cards ==================== */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch xl:h-[268px]">
            {/* PYQ Practice */}
            {!schoolOnly && (
            <div className={`${CARD_SURFACE} h-full p-5 flex flex-col justify-between overflow-hidden min-w-0 xl:h-[268px]`}>
              <h2 className="text-sm font-bold text-white whitespace-nowrap truncate">PYQ Practice</h2>
              <div className="space-y-3 min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-bold text-slate-300 uppercase tracking-tighter mb-1">
                  <span className="w-1 h-1 rounded-full bg-cyan-400" />
                  <span className="whitespace-nowrap">Core Subjects</span>
                </div>
                <div className="grid grid-cols-3 gap-2 min-w-0">
                  {dashboardSubjectTabs.map((subj) => (
                    <Chip key={subj} selected={activeSubjectTab === subj} onClick={() => setActiveSubjectTab(subj)} className="text-[10px] px-2 py-1 whitespace-nowrap">
                      <span>{subjectTabLabel(subj)}</span>
                    </Chip>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-[10px] font-bold text-slate-300 uppercase tracking-tighter mb-1 whitespace-nowrap">
                  <span className="w-1 h-1 rounded-full bg-amber-400" />
                  <span className="whitespace-nowrap">More Subjects</span>
                </div>
                <div className="flex flex-wrap gap-2 min-w-0">
                  {!schoolOnly && (
                    <Chip onClick={() => setCurrentView('pyq')} className="text-[10px] px-2 py-1 whitespace-nowrap">
                      <Target className="w-2.5 h-2.5 text-cyan-300 shrink-0" aria-hidden="true" />
                      <span className="text-cyan-300 whitespace-nowrap">Solved Papers</span>
                    </Chip>
                  )}
                  <Chip onClick={() => setCurrentView('mind-maps')} className="text-[10px] px-2 py-1 whitespace-nowrap">
                    <Zap className="w-2.5 h-2.5 text-amber-300 shrink-0" aria-hidden="true" />
                    <span className="text-amber-300 whitespace-nowrap">Mind Map &amp; Flashcards</span>
                  </Chip>
                </div>
              </div>
              <div className="mt-auto pt-4 border-t border-white/[0.06] min-w-0">
                <Button variant="ghost" fullWidth onClick={() => setCurrentView('pyq')} className="text-[10px] py-2 whitespace-nowrap">
                  Browse All PYQs <ArrowRight className="w-3 h-3 text-slate-400" aria-hidden="true" />
                </Button>
              </div>
            </div>
            )}

            {/* Syllabus Progress */}
            <div className={`${CARD_SURFACE} h-full p-5 flex flex-col justify-between overflow-hidden min-w-0 xl:h-[268px]`}>
              <h2 className="text-sm font-bold text-white whitespace-nowrap truncate">Syllabus Progress</h2>
              <div className="space-y-4 min-w-0">
                {displayedSyllabus.slice(0, 3).map((ch, idx) => {
                  const comp = ch.topics.filter((t) => t.completed).length;
                  const total = ch.topics.length;
                  const pct = total > 0 ? Math.round((comp / total) * 100) : 0;
                  return (
                    <div key={ch.id} className="space-y-1.5 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-200 whitespace-nowrap truncate">{ch.name}</span>
                        <span className="text-xs font-mono text-slate-400 whitespace-nowrap">{pct}%</span>
                      </div>
                      <div className="w-full bg-[#1E293B] h-1.5 rounded-full overflow-hidden min-w-0">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${idx === 0 ? 'bg-cyan-500 shadow-[0_0_10px_rgba(34,211,238,0.4)]' : idx === 1 ? 'bg-violet-500 shadow-[0_0_10px_rgba(139,92,246,0.4)]' : 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.4)]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                {displayedSyllabus.length === 0 && (
                  <p className="text-xs text-slate-400 text-center whitespace-nowrap">No syllabus chapters added yet.</p>
                )}
              </div>
              <div className="mt-auto pt-3 border-t border-white/[0.06] min-w-0">
                <Button variant="ghost" fullWidth onClick={() => setCurrentView('syllabus')} className="text-[10px] py-2 whitespace-nowrap">
                  View Syllabus <ChevronRight className="w-3 h-3 text-cyan-400" aria-hidden="true" />
                </Button>
              </div>
            </div>

            {/* Revision Schedule */}
            <div className={`${CARD_SURFACE} h-full p-5 flex flex-col justify-between overflow-hidden min-w-0 xl:h-[268px]`}>
              <h2 className="text-sm font-bold text-white whitespace-nowrap truncate">Revision Schedule</h2>
              <div className="mt-auto flex-1 min-w-0">
                <RevisionSchedule />
              </div>
              <div className="mt-4 pt-3 border-t border-white/[0.06] min-w-0">
                <Button variant="ghost" fullWidth onClick={() => setCurrentView('revise')} className="text-[10px] py-2 whitespace-nowrap">
                  View Full Schedule <ChevronRight className="w-3 h-3 text-violet-400" aria-hidden="true" />
                </Button>
              </div>
            </div>

            {/* Study Heatmap — NO NESTED CARDS */}
            <div className={`${CARD_SURFACE} h-full p-5 flex flex-col justify-between overflow-hidden min-w-0 xl:h-[268px]`}>
              <div className="flex items-center justify-between mb-4 min-w-0">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-3 h-3 text-cyan-400" />
                  <h2 className="text-sm font-bold text-white whitespace-nowrap truncate">Study Heatmap</h2>
                </div>
                <div className="flex items-center gap-1 whitespace-nowrap">
                  <ChevronRight className="w-3 h-3 text-slate-400" />
                  <span className="text-[10px] text-cyan-300 font-bold whitespace-nowrap">May 2025</span>
                  <ChevronRight className="w-3 h-3 text-slate-400" />
                </div>
              </div>
              <div className="text-[10px] text-slate-400 mb-2 grid grid-cols-7 gap-1.5 text-center">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => (
                  <span key={d} className="whitespace-nowrap">{d}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5 flex-1 content-center min-w-0">
                {Array.from({ length: 35 }, (_, i) => (
                  <div
                    key={i}
                    className="w-full aspect-square max-h-6 rounded-[4px] bg-slate-800/80 border border-white/[0.03]"
                  />
                ))}
              </div>
              <div className="mt-auto flex items-center justify-between text-[11px] text-slate-400 pt-1 min-w-0">
                <span className="flex items-center gap-1 whitespace-nowrap"><span className="w-2 h-2 rounded bg-[#334155]" /> No Activity</span>
                <span className="flex items-center gap-1 whitespace-nowrap"><span className="w-2 h-2 rounded bg-[#1E3A8A]" /> Low</span>
                <span className="flex items-center gap-1 whitespace-nowrap"><span className="w-2 h-2 rounded bg-[#2563EB]" /> Medium</span>
                <span className="flex items-center gap-1 whitespace-nowrap"><span className="w-2 h-2 rounded bg-[#3B82F6]" /> High</span>
              </div>
            </div>
          </div>
        </main>
      </div>
    </PageLoadFade>
  );
};
