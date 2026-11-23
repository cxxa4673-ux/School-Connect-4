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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 pb-12">

        {/* ==================== HEADER ==================== */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Welcome back, {currentUser.name}
            </h1>
            <p className="text-xs text-slate-400">
              Keep learning. Keep growing. Keep winning. 🚀
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {/* JEE Target chip */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-cyan-900/30 border border-cyan-500/30">
              <Target className="w-3 h-3 text-cyan-400" />
              <div className="text-left">
                <span className="text-xs font-bold text-white">JEE Target</span>
                <span className="text-[10px] text-cyan-200">99+ Percentile</span>
              </div>
            </div>
            {/* Student ID chip */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800/50 border border-slate-700">
              <FileText className="w-3 h-3 text-slate-400" />
              <div className="text-left">
                <span className="text-xs font-bold text-white">Student ID</span>
                <span className="text-[10px] text-slate-300 font-mono">
                  {currentUser.schoolConnectId}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ==================== STAT CARDS (4 across) ==================== */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Syllabus Completion */}
          <AnimatedCard
            onClick={() => setCurrentView('syllabus')}
            className="h-full min-h-[200px] p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-cyan-500/30 shadow-lg shadow-cyan-500/20 cursor-pointer hover:shadow-cyan-500/40 transition-all duration-300"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-cyan-400" />
                <span className="text-xs font-semibold text-cyan-300">Syllabus Completion</span>
              </div>
              <div className="w-8 h-8 rounded-full bg-cyan-500/10 flex items-center justify-center">
                <BookOpen className="w-4 h-4 text-cyan-400" />
              </div>
            </div>
            <div className="relative w-24 h-24 mx-auto mb-3">
              <svg className="w-24 h-24 transform -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" fill="none" stroke="slate-800" strokeWidth="8" />
                <circle cx="50" cy="50" r="42" fill="none" stroke="cyan-500" strokeWidth="8" strokeDasharray={`${syllabusPercent * 2.64}, 264`} strokeLinecap="round" className="transition-all duration-1000" />
                <text x="50" y="55" fontSize="16" fontWeight="black" fill="white" textAnchor="middle">{syllabusPercent}%</text>
              </svg>
            </div>
            <div className="text-center">
              <span className="text-emerald-400 text-xs font-bold">Completed</span>
              <span className="text-xs text-slate-400 ml-1">Keep going!</span>
            </div>
            <div className="mt-3 flex items-center justify-center gap-1 text-[10px] text-emerald-300">
              <span className="flex items-center gap-0.5">↑</span>
              <span>6% vs last test</span>
            </div>
          </AnimatedCard>

          {/* Recent Test Accuracy */}
          <AnimatedCard
            onClick={() => setCurrentView('test-series')}
            className="h-full min-h-[200px] p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-emerald-500/30 shadow-lg shadow-emerald-500/20 cursor-pointer hover:shadow-emerald-500/40 transition-all duration-300"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-semibold text-emerald-300">{accuracyMetricLabel}</span>
              </div>
              <div className="w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center">
                <BarChart3 className="w-4 h-4 text-emerald-400" />
              </div>
            </div>
            <div className="text-center">
              <span className="text-3xl font-black text-white">{latestAttempt?.accuracy ?? '--'}%</span>
            </div>
            <div className="mt-3 flex items-center justify-center gap-1 text-[10px] text-emerald-300">
              <span className="flex items-center gap-0.5">↑</span>
              <span>6% vs last test</span>
            </div>
            <div className="mt-2 text-center">
              <span className="text-xs font-mono text-emerald-200">
                {latestAttempt?.percentile != null ? `Percentile: ${latestAttempt.percentile}` : `${latestAttempt?.correctAnswers ?? 0}/${latestAttempt?.totalQuestions ?? 0}`}
              </span>
            </div>
          </AnimatedCard>

          {/* Daily Streak */}
          <AnimatedCard
            onClick={() => setCurrentView('daily-goals')}
            className="h-full min-h-[200px] p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-amber-500/30 shadow-lg shadow-amber-500/20 cursor-pointer hover:shadow-amber-500/40 transition-all duration-300"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-400 fill-amber-400" />
                <span className="text-xs font-semibold text-amber-300">Daily Streak</span>
              </div>
              <div className="w-8 h-8 rounded-full bg-amber-500/10 flex items-center justify-center">
                <Calendar className="w-4 h-4 text-amber-400" />
              </div>
            </div>
            <div className="text-center">
              <span className="text-3xl font-black text-amber-400">{currentStreakDays}</span>
              <span className="text-xs text-amber-200">days</span>
            </div>
            <div className="mt-3 flex items-center justify-center gap-1 text-[10px] text-amber-300">
              <span>Keep the fire going!</span>
            </div>
            <div className="mt-3 flex items-center justify-center gap-1">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => (
                <span key={day} className="w-2 h-2 rounded-full shrink-0">
                  {i < currentStreakDays ? (
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-slate-700" />
                  )}
                </span>
              ))}
            </div>
          </AnimatedCard>

          {/* Solved PYQs */}
          <AnimatedCard
            onClick={() => setCurrentView(schoolOnly ? 'syllabus' : 'pyq')}
            className="h-full min-h-[200px] p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-violet-500/30 shadow-lg shadow-violet-500/20 cursor-pointer hover:shadow-violet-500/40 transition-all duration-300"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-violet-400" />
                <span className="text-xs font-semibold text-violet-300">{schoolOnly ? 'Solved Questions' : 'Solved PYQs'}</span>
              </div>
              <div className="w-8 h-8 rounded-full bg-violet-500/10 flex items-center justify-center">
                <FileText className="w-4 h-4 text-violet-400" />
              </div>
            </div>
            <div className="text-center">
              <span className="text-3xl font-black text-white">{solvedPyqCount}</span>
            </div>
            <div className="mt-1 text-center">
              <span className="text-xs text-slate-400">Questions Solved</span>
            </div>
            <div className="mt-3 flex items-center justify-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setCurrentView(schoolOnly ? 'syllabus' : 'pyq')} className="px-2 py-1.5">
                <span className="text-[10px] text-cyan-300 font-bold">View PYQs</span>
                <ChevronRight className="w-3 h-3 text-cyan-300" aria-hidden="true" />
              </Button>
            </div>
          </AnimatedCard>
        </div>

        {/* ==================== AAJ KA TEST ==================== */}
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
            <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-cyan-500/30 p-6 shadow-lg">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-bold text-cyan-300 tracking-tight uppercase">
                    {today ? 'Aaj ka test' : 'Agla test'}
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 text-[10px] font-bold border border-blue-500/20">
                  Upcoming Test
                </span>
              </div>
              <h2 className="text-sm font-bold text-white mb-1">{pick.title}</h2>
              <p className="text-xs text-slate-400 mb-4">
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
              <div className="flex items-center justify-between">
                <Button variant="secondary" fullWidth onClick={() => setCurrentView('test-series')} className="px-4 py-2.5 text-xs">
                  View Details <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                </Button>
                <div className="w-16 h-16 flex items-center justify-center rounded-full bg-cyan-500/10 border border-cyan-500/20">
                  <Clock className="w-6 h-6 text-cyan-400" />
                </div>
              </div>
            </div>
          );
        })()}

        {/* ==================== PARENT LINK REQUESTS ==================== */}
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

        {peopleMsg && <p className="text-xs text-slate-300 mb-4">{peopleMsg}</p>}

        {/* ==================== AI WEAKNESS CARD ==================== */}
        {showWeaknessCard && (
          <div className="p-4 rounded-xl bg-gradient-to-r from-amber-950/40 via-slate-900 to-slate-900 border border-amber-500/30 shadow-md">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                  <Sparkles className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-amber-400">Pro-Active AI Weakness Alert</span>
                    <span className="text-xs px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-300 font-medium">Spaced Repetition Due</span>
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

        {/* ==================== CHAT CARDS (Parent + Teacher) ==================== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5">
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
                <span className="text-xs font-bold text-emerald-400">{parentLinked ? 'Open Chat' : 'Copy ID'}</span>
                <ChevronRight className="w-3 h-3 text-emerald-400" aria-hidden="true" />
              </div>
            </div>
          </div>
          <div className="lg:col-span-4">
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
              <p className="text-[11px] text-slate-400 mb-4 leading-relaxed">Ask doubts and get guidance from your teachers</p>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-violet-400">Open Chat</span>
                <ChevronRight className="w-3 h-3 text-violet-400" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>

        {/* ==================== DAILY GOALS ==================== */}
        <div className="lg:col-span-3 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-emerald-500/30 shadow-lg shadow-emerald-500/20 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-bold text-white">Daily Goals</h2>
            </div>
            <span className="text-[10px] font-bold text-emerald-300">
              {todaysGoals(dailyGoals).filter((g) => g.isDone).length}/{todaysGoals(dailyGoals).length} Completed
            </span>
          </div>
          <div className="space-y-3">
            {todaysGoals(dailyGoals).map((goal) => (
              <div key={goal.id} className="group">
                <Button
                  variant={goal.isDone ? 'ghost' : 'secondary'}
                  fullWidth
                  align="left"
                  aria-pressed={goal.isDone}
                  onClick={() => handleToggleGoal(goal.id)}
                  className="justify-between gap-3 px-4 py-3 rounded-2xl border transition-all hover:border-emerald-500/50"
                >
                  <div className="flex items-center gap-3 w-full">
                    <div
                      className={`w-5 h-5 rounded flex items-center justify-center border transition shrink-0 ${goal.isDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-600 bg-slate-800'}`}
                    >
                      {goal.isDone && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                    </div>
                    <div className="min-w-0">
                      <span className={`block text-xs font-semibold ${goal.isDone ? 'line-through text-slate-500' : 'text-slate-100'}`}>{goal.title}</span>
                      <span className="block text-[10px] text-slate-400 font-mono">{goal.completedCount}/{goal.targetCount} {goal.unit}</span>
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400">{goal.category}</span>
                </Button>
              </div>
            ))}
            {todaysGoals(dailyGoals).length === 0 && (
              <p className="text-xs text-slate-400 text-center">No goals set for today.</p>
            )}
          </div>
          <div className="mt-4">
            <Button variant="ghost" fullWidth onClick={() => setCurrentView('daily-goals')} className="text-xs">
              Manage Goals <ChevronRight className="w-3 h-3 text-slate-400" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* ==================== BOTTOM GRID ==================== */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* Left column: PYQ Practice + Go Premium stacked */}
          <div className="lg:col-span-1 space-y-4">
            {/* PYQ Practice */}
            {!schoolOnly && (
            <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-cyan-500/30 p-5 shadow-lg">
              <div className="mb-4">
                <h2 className="text-sm font-bold text-white">PYQ Practice</h2>
                <p className="mt-0.5 text-xs text-slate-400">Previous year questions by subject</p>
              </div>
              <div className="flex flex-wrap gap-2 mb-3">
                {dashboardSubjectTabs.map((subj) => (
                  <Chip key={subj} selected={activeSubjectTab === subj} onClick={() => setActiveSubjectTab(subj)} className="text-xs">
                    <span>{subjectTabLabel(subj)}</span>
                  </Chip>
                ))}
                {!schoolOnly && (
                  <Chip onClick={() => setCurrentView('pyq')} className="text-xs">
                    <Target className="w-3 h-3 text-cyan-300 shrink-0" aria-hidden="true" />
                    <span className="text-cyan-300">Solved Papers</span>
                  </Chip>
                )}
                <Chip onClick={() => setCurrentView('mind-maps')} className="text-xs">
                  <Zap className="w-3 h-3 text-amber-300 shrink-0" aria-hidden="true" />
                  <span className="text-amber-300">Mind Map &amp; Flashcards</span>
                </Chip>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {displayedPyqSubjectCards.map((card) => {
                  const tone = PYQ_CARD_TONE[card.subj] || PYQ_CARD_TONE.Physics;
                  return (
                    <div key={card.subj} className="group">
                      <div className="p-3 rounded-2xl bg-slate-800/80 border border-slate-700/50 hover:border-cyan-500/50 transition-all">
                        <div className={`flex items-center justify-between text-xs font-semibold mb-2 ${tone.text}`}>
                          <span>{card.subj}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded ${tone.badge}`}>{card.maxYear || '—'}</span>
                        </div>
                        <p className="text-xs text-slate-300 font-bold line-clamp-2 transition group-hover:text-cyan-400">{card.topChapter || 'No questions yet'}</p>
                        <span className="block text-[10px] text-slate-400 mt-1">{card.count} Questions</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            )}

            {/* Go Premium */}
            <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-amber-500/30 p-5 shadow-lg shadow-amber-500/20">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-white">Go Premium</h2>
                  <p className="mt-0.5 text-xs text-slate-400">Unlock premium tests, detailed analytics, and more.</p>
                </div>
              </div>
              <Button variant="primary" fullWidth onClick={() => setCurrentView('book-store')} className="text-xs py-2">
                Upgrade Now <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </Button>
            </div>
          </div>

          {/* Syllabus Progress */}
          <div className="lg:col-span-1 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-cyan-500/30 p-5 shadow-lg shadow-cyan-500/20">
            <div className="mb-4">
              <h2 className="text-sm font-bold text-white">Syllabus Progress</h2>
            </div>
            <div className="space-y-3">
              {displayedSyllabus.slice(0, 3).map((ch) => {
                const comp = ch.topics.filter((t) => t.completed).length;
                const total = ch.topics.length;
                const pct = total > 0 ? Math.round((comp / total) * 100) : 0;
                return (
                  <div key={ch.id} className="group">
                    <div className="flex items-start justify-between gap-2 text-xs mb-1">
                      <span className="font-semibold text-slate-200 line-clamp-1">{ch.name}</span>
                      <span className="shrink-0 font-mono text-xs font-semibold text-cyan-400">{pct}%</span>
                    </div>
                    <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full transition-all duration-500 bg-cyan-500 shadow-lg shadow-cyan-500/40`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
              {displayedSyllabus.length === 0 && (
                <p className="text-xs text-slate-400 text-center">No syllabus chapters added yet.</p>
              )}
            </div>
            <div className="mt-3">
              <Button variant="ghost" fullWidth onClick={() => setCurrentView('syllabus')} className="text-xs">
                Full Tracker <ChevronRight className="w-3 h-3 text-cyan-400" aria-hidden="true" />
              </Button>
            </div>
          </div>

          {/* Revision Schedule */}
          <div className="lg:col-span-1 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-violet-500/30 p-5 shadow-lg shadow-violet-500/20">
            <div className="mb-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-3 h-3 text-violet-400" />
                <h2 className="text-sm font-bold text-white">Revision Schedule</h2>
              </div>
            </div>
            <RevisionSchedule />
          </div>

          {/* Study Heatmap */}
          <div className="lg:col-span-1 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 border border-cyan-500/30 p-5 shadow-lg shadow-cyan-500/20">
            <div className="mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-3 h-3 text-cyan-400" />
                <h2 className="text-sm font-bold text-white">Study Heatmap</h2>
              </div>
              <span className="text-[10px] text-cyan-300 font-bold tracking-tighter">Last 20 weeks</span>
            </div>
            <HeatmapCalendar dailyGoals={dailyGoals} testAttempts={testAttempts} weeks={20} />
          </div>
        </div>

        <PlanEntitlementBanner />
      </div>
    </PageLoadFade>
  );
};
