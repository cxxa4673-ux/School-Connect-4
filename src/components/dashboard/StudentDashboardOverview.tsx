import { TemplateButton } from '../ui/TemplateButton';
import { Button } from '../ui/Button';
import React, { useMemo, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Atom, BarChart3, Bell, BookOpen, CalendarDays,
  CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Clock3, FileText,
  Flame, FlaskConical, IdCard, Leaf, Menu, MessageCircle, Moon, Search,
  Sigma, Sun, Target,
} from 'lucide-react';
import { useApp, type AppView } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { usePreparation } from '../../context/PreparationContext';
import { useOptionalTheme } from '../../context/ThemeContext';
import { NotificationSettings } from '../settings/NotificationSettings';
import { useDashboardSeo } from './useDashboardSeo';
import { revisionSchedule } from './RevisionSchedule';
import { isDue } from '../../lib/studyKit';
import { ownSyllabusRecord, topicProgress, withOwnProgress } from '../../lib/syllabusProgress';
import { ownAttempts } from '../../lib/preparation';
import { currentStreakDays, localDayKey, todaysGoals } from '../../lib/dailyGoals';
import { createTestAudienceGate } from '../../lib/testListAudience';
import { examMatches } from '../../lib/pyqExamMatch';
import { subjectScope } from '../../lib/subjectScope';
import { canSelectExam, examSwitchOptions, isSchoolLinked, isSchoolOnly, seesPYQ, testFeedFor } from '../../lib/trackRules';
import { requestPyqOpen } from '../../lib/studyHandoff';
import { avatarSrc } from '../../lib/avatar';
import type { TestAttempt } from '../../types';

const CARD = 'min-w-0 rounded-[15px] border border-[#253349] bg-[linear-gradient(126.87deg,#081426_0%,#020F20_71.43%)]';
const HEADING = 'm-0 text-[17px] font-medium leading-6 text-[#f6f5fa] min-[87.5625rem]:text-[19px]';
const ACTION = 'inline-flex items-center gap-1 text-[13px] text-[#38BDF8] hover:text-sky-200 focus-visible:outline-2 focus-visible:outline-[#38BDF8]';
const subjectStyles: Record<string, { icon: typeof Atom; color: string; chip: string }> = {
  Physics: { icon: Atom, color: '#38BDF8', chip: 'border-[#006BB2] bg-[#06203C]' },
  Chemistry: { icon: FlaskConical, color: '#a855f7', chip: 'border-[#4A3E86] bg-[#17192E]' },
  Mathematics: { icon: Sigma, color: '#00c9dc', chip: 'border-[#047A8F] bg-[#00313B]' },
  Biology: { icon: Leaf, color: '#34D399', chip: 'border-[#496B29] bg-[#152B19]' },
  Science: { icon: FlaskConical, color: '#38BDF8', chip: 'border-[#006BB2] bg-[#06203C]' },
};
const score = (attempt: TestAttempt) => attempt.attemptedQuestions > 0 && Number.isFinite(attempt.accuracy) && attempt.accuracy >= 0 && attempt.accuracy <= 100 ? attempt.accuracy : null;

/** Decorative vector; no screenshot copy or missing external artwork is needed. */
function TestIllustration() {
  return <svg aria-hidden="true" viewBox="0 0 150 150" className="pointer-events-none absolute bottom-7 right-3 w-[31%] max-w-[150px]" fill="none">
    <defs><linearGradient id="dashboard-paper" x1="30" y1="12" x2="110" y2="135"><stop stopColor="#dbeafe"/><stop offset="1" stopColor="#818cf8"/></linearGradient><linearGradient id="dashboard-clock" x1="80" y1="75" x2="140" y2="140"><stop stopColor="#38bdf8"/><stop offset="1" stopColor="#1d4ed8"/></linearGradient></defs>
    <rect x="20" y="16" width="100" height="118" rx="13" fill="#1d4ed8" transform="rotate(6 70 75)"/><rect x="28" y="20" width="84" height="108" rx="8" fill="url(#dashboard-paper)" transform="rotate(6 70 75)"/>
    <rect x="53" y="10" width="45" height="13" rx="5" fill="#64748b"/>{[43, 69, 95].map(y => <g key={y}><rect x="39" y={y} width="14" height="14" rx="3" fill="#2563eb"/><path d={`M42 ${y + 7}l3 3 7-7`} stroke="#34d399" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><path d={`M61 ${y + 5}h32 M61 ${y + 10}h21`} stroke="#94a3b8" strokeWidth="3" strokeLinecap="round"/></g>)}
    <circle cx="111" cy="107" r="31" fill="url(#dashboard-clock)" stroke="#1e40af" strokeWidth="5"/><circle cx="111" cy="107" r="23" stroke="#93c5fd" strokeOpacity=".6"/><path d="M111 91v16l-7 8" stroke="white" strokeWidth="4" strokeLinecap="round"/>
  </svg>;
}

function ChatIllustration({ teacher }: { teacher?: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 90 65" className="pointer-events-none absolute right-4 top-8 h-14 w-16 min-[87.5625rem]:right-6 min-[87.5625rem]:h-16 min-[87.5625rem]:w-20" fill="none">
    <defs><linearGradient id={teacher ? 'dashboard-chat-purple' : 'dashboard-chat-green'} x1="0" y1="0" x2="1" y2="1"><stop stopColor={teacher ? '#a855f7' : '#34d399'}/><stop offset="1" stopColor={teacher ? '#4c1d95' : '#065f46'}/></linearGradient></defs>
    <path d="M8 34a12 12 0 0 1 12-12h22a12 12 0 0 1 12 12v9a12 12 0 0 1-12 12H28l-9 7v-7A12 12 0 0 1 8 43V34Z" fill={teacher ? '#3b1d6f' : '#075e54'}/>
    <path d="M31 16A13 13 0 0 1 44 3h24a13 13 0 0 1 13 13v12a13 13 0 0 1-13 13h-8l-9 8v-8h-7a13 13 0 0 1-13-13V16Z" fill={`url(#dashboard-chat-${teacher ? 'purple' : 'green'})`}/><path d="M48 17h18M48 24h18" stroke="#e0f2fe" strokeWidth="3" strokeLinecap="round"/>
  </svg>;
}

/** Student dashboard content. Navigation is supplied once by StudentNavigationFrame. */
export function StudentDashboardOverview() {
  const { currentUser, currentExam, setCurrentExam, enrollExam, availableExams, institution, tests, testAttempts, syllabus, studentSyllabusRecords, dailyGoals, toggleGoal, channels, setCurrentView, setIsProfileModalOpen, openParentChat, openChatWithTeacher } = useApp();
  const { flashcards, allSessions } = useStudy();
  const { events } = usePreparation();
  const theme = useOptionalTheme();
  const [settings, setSettings] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  useDashboardSeo(currentExam);
  const isPyq = seesPYQ(currentUser);
  const schoolOnly = isSchoolOnly(currentUser);
  const examOptions = examSwitchOptions(currentUser, availableExams || []);
  const enrolled = examOptions.enrolled.includes(currentExam) ? examOptions.enrolled : [currentExam, ...examOptions.enrolled];
  const attempts = useMemo(() => ownAttempts(testAttempts, currentUser.id).filter(a => Number.isFinite(Date.parse(a.completedAt))).sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt)), [testAttempts, currentUser.id]);
  const scored = attempts.filter(a => score(a) !== null);
  const [latest, previous] = scored;
  const delta = latest && previous ? Math.round((score(latest)! - score(previous)!) * 10) / 10 : null;
  const scoped = useMemo(() => {
    const exam = syllabus.filter(ch => { const tags = [...(ch.exams || []), ...(ch.targetExam ? [ch.targetExam] : [])].filter(Boolean); return !tags.length || tags.some(t => examMatches(t, currentExam)); });
    const n = parseInt(String(currentUser.standardClass || '').replace(/\D/g, ''), 10);
    if (!(n >= 1 && n <= 12)) return exam;
    const filtered = exam.filter(ch => !ch.standardClass || parseInt(ch.standardClass.replace(/\D/g, ''), 10) === n);
    return filtered.length ? filtered : n >= 11 ? exam : [];
  }, [syllabus, currentExam, currentUser.standardClass]);
  const own = withOwnProgress(scoped, ownSyllabusRecord(studentSyllabusRecords, currentUser));
  const progress = topicProgress(own);
  const nextChapter = own.find(ch => ch.status === 'In Progress') || own.find(ch => ch.status === 'Not Started' || ch.status === 'Needs Revision');
  const subjects = subjectScope(currentUser, institution, currentExam).subjects;
  const subjectProgress = subjects.map(subject => ({ subject, ...topicProgress(own.filter(ch => ch.subject === subject)) }));
  const ownGoals = dailyGoals.filter(g => g.userId === currentUser.id);
  const goals = todaysGoals(ownGoals);
  const streak = currentStreakDays(ownGoals);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7 + i); const key = localDayKey(d); return { key, label: ['M', 'T', 'W', 'T', 'F', 'S', 'S'][i], done: ownGoals.some(g => g.isDone && String(g.date).slice(0, 10) === key) }; });
  const checked = new Set(events.filter(e => !schoolOnly && examMatches(e.exam, currentExam)).map(e => e.questionId)).size;
  const gate = createTestAudienceGate(currentUser, institution, attempts);
  const upcoming = tests.filter(t => {
    const ownSchool = isSchoolLinked(currentUser) && Boolean(t.institutionId) && t.institutionId === currentUser.institutionId;
    const sameClass = Boolean(t.standardClass && currentUser.standardClass && t.standardClass === currentUser.standardClass);
    const feed = testFeedFor(currentUser);
    const inFeed = feed === 'school' ? ownSchool || sameClass : feed === 'prep' ? examMatches(t.targetExam, currentExam) : examMatches(t.targetExam, currentExam) || ownSchool || sameClass;
    return !t.id.startsWith('practice_') && t.scheduledAt && Number.isFinite(Date.parse(t.scheduledAt)) && Date.parse(t.scheduledAt) >= Date.now() && gate.canSit(t) && inFeed;
  }).sort((a, b) => Date.parse(a.scheduledAt!) - Date.parse(b.scheduledAt!))[0];
  const ownCards = flashcards.filter(c => c.userId === currentUser.id);
  const reviews = revisionSchedule(ownCards);
  const dueCards = ownCards.filter(c => isDue(c)).length;
  const sampleIds = new Set(testAttempts.filter(a => a.isSample).map(a => `ss_${a.id}`));
  const minutes = new Map<string, number>();
  for (const session of allSessions) if (session.userId === currentUser.id && !sampleIds.has(session.id) && Number.isFinite(session.minutes) && session.minutes > 0) minutes.set(session.day, (minutes.get(session.day) || 0) + session.minutes);
  const now = new Date();
  const heatEnd = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth() ? now : new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const heatDays = Array.from({ length: 60 }, (_, i) => new Date(heatEnd.getFullYear(), heatEnd.getMonth(), heatEnd.getDate() - 59 + i));
  const mobileHeatDays = Array.from({ length: 60 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - 59 + i));
  const avatar = avatarSrc(currentUser.avatar);
  const nav = (view: AppView) => setCurrentView(view);
  const openPyq = (subject?: string) => { requestPyqOpen({ subject }); nav('pyq'); };
  const contact = async (kind: 'parent' | 'teacher') => {
    setBusy(true); setMessage('');
    try { const result = kind === 'parent' ? await openParentChat() : await openChatWithTeacher(channels.find(c => c.type === 'student_teacher')?.subject || subjects[0] || 'Physics'); setMessage(result.message === 'opened' ? 'Conversation opened.' : result.message); }
    catch { setMessage('Could not open chat. Please try again.'); }
    finally { setBusy(false); }
  };

  return <main className="h-full min-h-0 overflow-y-auto bg-[#030C1B] px-3 pb-8 pt-4 font-['Roboto',Inter,system-ui,sans-serif] text-[#f6f5fa] sm:px-5 min-[75rem]:px-[19px] min-[75rem]:pt-[26px]" data-testid="student-dashboard">
    <div className="mx-auto max-w-[1243px]">
      <TemplateButton type="button" aria-label="Open navigation" className="student-dashboard-menu mb-3 hidden rounded-lg p-1 text-white focus-visible:outline-2 focus-visible:outline-[#38BDF8]"><Menu size={23}/></TemplateButton>
      {settings ? <div><TemplateButton type="button" onClick={() => setSettings(false)} className={ACTION}><ArrowLeft size={16}/> Dashboard</TemplateButton><NotificationSettings/></div> : <>
        <div className="student-mobile-home" data-testid="student-mobile-home">
          <div className="student-mobile-greeting">
            <div><h1>Hi{currentUser.name?.trim() ? `, ${currentUser.name.trim().split(/\s+/)[0]}` : ''}</h1><p>{[currentUser.standardClass, institution?.name].filter(Boolean).join(' · ') || 'Your learning dashboard'}</p></div>
            <Button variant="ghost" wrap type="button" className="student-mobile-streak" onClick={() => nav('daily-goals')}><Flame size={14} aria-hidden="true"/> {streak}d streak</Button>
          </div>
        <section className="student-mobile-continue" aria-label="Continue learning">
          <div className="student-mobile-continue-main">
            <div><p className="student-mobile-overline">CONTINUE LEARNING</p><h2>{nextChapter?.name || (progress.total && progress.done === progress.total ? 'Syllabus completed' : 'Your syllabus')}</h2><p>{nextChapter ? [nextChapter.subject, nextChapter.standardClass].filter(Boolean).join(' · ') : 'Track your learning one topic at a time.'}</p></div>
            <div className="student-mobile-progress" role="img" aria-label={progress.total ? `${progress.percent}% syllabus complete` : 'No syllabus progress available'} style={{ background: `conic-gradient(#0056d2 ${progress.percent * 3.6}deg, var(--student-mobile-progress-track) 0deg)` }}><span>{progress.total ? `${progress.percent}%` : '—'}<small>Syllabus</small></span></div>
          </div>
          <Button variant="primary" type="button" className="student-mobile-continue-action" onClick={() => nav('syllabus')}><ArrowRight size={16} aria-hidden="true"/> View syllabus</Button>
        </section>
          <section className="student-mobile-kpis" aria-label="Quick learning stats">
            <Button variant="ghost" wrap type="button" className="student-mobile-kpi" onClick={() => nav('analytics')}><span>Accuracy</span><strong>{latest ? `${Math.round(score(latest)!)}%` : '—'}</strong><small>{delta !== null ? `${delta > 0 ? '+' : ''}${delta}% vs last test` : 'Latest test'}</small></Button>
            <Button variant="ghost" wrap type="button" className="student-mobile-kpi" onClick={() => nav(isPyq ? 'pyq' : 'study')}><span>{isPyq ? 'PYQs Solved' : 'Practice'}</span><strong>{isPyq ? checked : '—'}</strong><small>{isPyq ? 'Questions practised' : 'Open study'}</small></Button>
            <Button variant="ghost" wrap type="button" className="student-mobile-kpi" onClick={() => nav('revise')}><span>Due Revise</span><strong>{dueCards} cards</strong><small>Today</small></Button>
          </section>
          <section className="student-mobile-card student-mobile-upcoming">
            <div className="student-mobile-section-head"><h2>Upcoming Test</h2>{upcoming && <span className="student-mobile-date">{new Date(upcoming.scheduledAt!).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · {new Date(upcoming.scheduledAt!).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span>}</div>
            <p className="student-mobile-test-title">{upcoming?.title || 'No upcoming scheduled test'}</p>
            <div className="student-mobile-test-meta"><span>{upcoming ? `${upcoming.durationMinutes} min${upcoming.questions ? ` · ${upcoming.questions.length} questions` : ''} · ${upcoming.totalMarks} marks` : 'Explore available tests'}</span><Button variant="ghost" wrap type="button" onClick={() => nav('test-series')}>View tests <ChevronRight size={14}/></Button></div>
          </section>
          <section className="student-mobile-card student-mobile-goals">
            <div className="student-mobile-section-head"><h2>Today's Goals</h2><span className="student-mobile-goal-count">{goals.filter(g => g.isDone).length} of {goals.length} done</span></div>
            {goals.length ? goals.slice(0, 3).map(g => <Button variant="ghost" wrap type="button" key={g.id} className="student-mobile-goal" aria-label={`${g.isDone ? 'Mark incomplete' : 'Mark complete'}: ${g.title}`} onClick={() => toggleGoal(g.id)}><span className={`student-mobile-check${g.isDone ? ' is-done' : ''}`}>{g.isDone && <CheckCircle2 size={14}/>}</span><span className="student-mobile-goal-title">{g.title}</span><span className="student-mobile-goal-tag">{g.category}</span></Button>) : <p className="student-mobile-empty">No goals for today yet.</p>}
            <Button variant="ghost" wrap type="button" className="student-mobile-link" onClick={() => nav('daily-goals')}>Manage goals <ChevronRight size={14}/></Button>
          </section>
          <section className="student-mobile-subjects">
            <div className="student-mobile-section-head"><h2>{isPyq ? 'Practice PYQs by Subject' : 'Study by Subject'}</h2><Button variant="ghost" wrap type="button" className="student-mobile-link" onClick={() => nav(isPyq ? 'pyq' : 'study')}>View all <ChevronRight size={14}/></Button></div>
            <div className="student-mobile-subject-grid">{subjectProgress.map(({ subject, percent, total, done }) => <Button variant="ghost" wrap type="button" key={subject} className="student-mobile-card student-mobile-subject" onClick={() => isPyq ? openPyq(subject) : nav('study')}><span><strong>{subject}</strong><b>{total ? `${percent}%` : '—'}</b></span><small>{total ? `${done} of ${total} topics complete` : 'No syllabus topics yet'}</small><i><i style={{ width: `${percent}%` }}/></i></Button>)}</div>
          </section>
          <section className="student-mobile-card student-mobile-heatmap"><div className="student-mobile-section-head"><h2>Study Activity · Last 60 Days</h2><span>{mobileHeatDays.filter(day => (minutes.get(localDayKey(day)) || 0) > 0).length} active days</span></div><div className="student-mobile-heat-grid" aria-label="Mobile study activity for the last 60 days">{mobileHeatDays.map(day => { const key = localDayKey(day), value = minutes.get(key) || 0; return <i key={key} title={`${key}: ${value} study minutes`} data-level={value >= 120 ? 3 : value >= 45 ? 2 : value > 0 ? 1 : 0}/>; })}</div></section>
          <Button variant="ghost" wrap type="button" className="student-mobile-more" aria-expanded={mobileDetailsOpen} onClick={() => setMobileDetailsOpen(!mobileDetailsOpen)}>{mobileDetailsOpen ? 'Hide dashboard tools' : 'More dashboard tools'} <ChevronDown size={16}/></Button>
        </div>
        <div className="student-desktop-dashboard" data-mobile-open={mobileDetailsOpen}>
        <header className="student-dashboard-header mb-6 flex min-h-[67px] flex-wrap items-center justify-between gap-4 min-[75rem]:flex-nowrap">
          <div className="min-w-0 min-[75rem]:pl-2"><h1 className="m-0 text-[25px] font-medium leading-[1.27] tracking-[-.35px] min-[87.5625rem]:text-[30px]">Welcome back{currentUser.name?.trim() ? `, ${currentUser.name.trim().split(/\s+/)[0]}` : ''}</h1><p className="mt-1 text-[15px] text-[#d6d8e8] min-[87.5625rem]:text-[18px]">Keep learning. Keep growing. Keep winning. 🚀</p></div>
          <div className="flex flex-wrap items-center gap-3 min-[87.5625rem]:gap-[18px]">
            {!schoolOnly && <div className="flex h-[60px] items-center gap-2 rounded-xl border border-[#253349] bg-[#020F20] px-3 min-[87.5625rem]:h-[67px] min-[87.5625rem]:w-[179px]"><Target className="shrink-0 text-[#38BDF8]" size={27}/><span><small className="block text-xs text-[#cbd5e1]">Target Exam</small>{canSelectExam(currentUser.standardClass) ? <select aria-label="Target exam" value={currentExam} onChange={e => { const exam = e.target.value as typeof currentExam; if (examOptions.more.includes(exam)) enrollExam(exam); else setCurrentExam(exam); }} className="max-w-[120px] bg-transparent text-sm text-[#38BDF8]"><optgroup label="Your exams">{enrolled.filter(Boolean).map(exam => <option key={exam} value={exam}>{exam}</option>)}</optgroup>{examOptions.more.length > 0 && <optgroup label="Add another exam">{examOptions.more.map(exam => <option key={exam} value={exam}>{exam}</option>)}</optgroup>}</select> : <strong className="block text-sm font-normal text-[#38BDF8]">{currentExam || currentUser.targetExam || '—'}</strong>}</span></div>}
            <div className="flex h-[60px] items-center gap-2 rounded-xl border border-[#253349] bg-[#020F20] px-3 min-[87.5625rem]:h-[67px] min-[87.5625rem]:w-[169px]"><IdCard className="shrink-0 text-[#38BDF8]" size={27}/><span><small className="block text-xs text-[#cbd5e1]">Student ID</small><strong className="block text-sm font-normal">{currentUser.schoolConnectId || '—'}</strong></span></div>
            {isPyq && <TemplateButton type="button" aria-label="Search PYQs" onClick={() => setShowSearch(!showSearch)} className="p-1 text-white"><Search size={23}/></TemplateButton>}
            <TemplateButton type="button" aria-label="Notification settings" onClick={() => setSettings(true)} className="p-1 text-white"><Bell size={22}/></TemplateButton>
            {theme && <TemplateButton type="button" aria-label={`Switch to ${theme.theme === 'dark' ? 'light' : 'dark'} theme`} onClick={theme.toggleTheme} className="flex items-center gap-3 rounded-full border border-[#253349] bg-[#081426] px-3 py-2 text-[#facc15]"><Sun size={16}/><Moon size={16}/></TemplateButton>}
            <TemplateButton type="button" aria-label="Open profile" onClick={() => setIsProfileModalOpen(true)} className="flex items-center gap-2">{avatar ? <img src={avatar} alt="" className="h-12 w-12 rounded-full object-cover min-[87.5625rem]:h-14 min-[87.5625rem]:w-14"/> : <span className="grid h-12 w-12 place-items-center rounded-full bg-[#1e3a5f] text-lg min-[87.5625rem]:h-14 min-[87.5625rem]:w-14">{currentUser.name?.trim().charAt(0).toUpperCase() || 'S'}</span>}<ChevronDown size={16}/></TemplateButton>
          </div>
        </header>
        {showSearch && <form className="mb-4 flex gap-2" onSubmit={e => { e.preventDefault(); if (search.trim()) { requestPyqOpen({ search: search.trim() }); nav('pyq'); } }}><input aria-label="Search PYQ questions" value={search} onChange={e => setSearch(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-[#253349] bg-[#081426] p-2 text-white"/><TemplateButton type="submit" className="rounded-lg bg-[#2563EB] px-4">Search</TemplateButton></form>}



        <section aria-label="Dashboard summary" className="student-dashboard-summary mb-[19px] grid grid-cols-1 gap-4 sm:grid-cols-2 min-[75rem]:grid-cols-[289fr_312fr_288fr_303fr]">
          <article className={`${CARD} min-h-[198px] p-5`}><h2 className={HEADING}>Syllabus Completion</h2><div className="mt-3 flex items-center gap-3 min-[87.5625rem]:gap-5"><div className="grid h-[84px] w-[84px] shrink-0 place-items-center rounded-full min-[87.5625rem]:h-[108px] min-[87.5625rem]:w-[108px]" style={{ background: `conic-gradient(#38BDF8 ${progress.percent * 3.6}deg,${theme?.theme === 'light' ? '#dfe7f2' : '#1e293b'} 0deg)` }}><span className="grid h-[68px] w-[68px] place-items-center rounded-full bg-[#020F20] text-[27px] font-medium min-[87.5625rem]:h-[90px] min-[87.5625rem]:w-[90px] min-[87.5625rem]:text-[35px]">{progress.total ? `${progress.percent}%` : '—'}</span></div><div className="min-w-0"><strong className="text-[17px] font-normal text-[#38BDF8] min-[87.5625rem]:text-[21px]">Completed</strong>{progress.total > 0 && <p className="mt-1 text-sm text-[#cbd5e1]">{progress.done} / {progress.total} topics</p>}<TemplateButton type="button" onClick={() => nav('syllabus')} className={`${ACTION} mt-2`}>View syllabus <ArrowRight size={14}/></TemplateButton></div></div></article>
          <article className={`${CARD} relative min-h-[198px] p-5`}><h2 className={`${HEADING} pr-7`}>Recent Test Accuracy</h2><BarChart3 aria-hidden="true" className="absolute right-4 top-4 text-[#7C3AED]" size={30}/><strong className="mt-4 block text-[43px] font-medium leading-[1.2] min-[87.5625rem]:text-[49px]">{latest ? `${Math.round(score(latest)!)}%` : '—'}</strong>{delta !== null && <p className="mt-2 text-sm text-[#cbd5e1]"><span className={delta >= 0 ? 'text-[#34D399]' : 'text-rose-400'}>{delta > 0 ? '+' : ''}{delta}%</span> vs last test</p>}{scored.length >= 2 && <svg aria-label="Recent test accuracy trend" role="img" viewBox="0 0 120 65" className="absolute bottom-7 right-4 h-[75px] w-[36%]"><polyline points={scored.slice(0, 6).reverse().map((a, i, arr) => `${i * 120 / (arr.length - 1)},${60 - score(a)! * .55}`).join(' ')} fill="none" stroke="#7C3AED" strokeWidth="3"/></svg>}</article>
          <article className={`${CARD} min-h-[198px] p-5`}><h2 className={HEADING}>Daily Streak</h2><div className="mt-2 flex items-center gap-3"><Flame aria-hidden="true" size={42} className="fill-[#b45309] text-[#fb923c]"/><strong className="text-[42px] font-medium leading-[1.25] min-[87.5625rem]:text-[47px]">{streak}</strong><span className="self-end pb-2 text-base">days</span></div><p className="text-sm text-[#cbd5e1]">Completed goals streak</p><div className="mt-2 flex justify-between gap-1">{days.map(d => <span key={d.key} title={`${d.key}: ${d.done ? 'goal completed' : 'no completed goal'}`} className="grid justify-items-center gap-1 text-xs text-[#dcddeb]">{d.label}<i className={`h-[11px] w-[11px] rounded-full ${d.done ? 'bg-[#2563EB]' : 'bg-[#475569]'}`}/></span>)}</div></article>
          <article className={`${CARD} min-h-[198px] p-5`}><h2 className={HEADING}>{isPyq ? 'Solved PYQs' : 'Practice'}</h2><div className="mt-3 flex items-center justify-between"><strong className="text-[42px] font-medium leading-[1.25] min-[87.5625rem]:text-[47px]">{isPyq ? checked : '—'}</strong><FileText aria-hidden="true" size={42} className="text-[#a855f7]"/></div>{isPyq && <p className="text-sm text-[#cbd5e1]">Questions practised</p>}<TemplateButton type="button" onClick={() => nav(isPyq ? 'pyq' : 'study')} className="mt-3 inline-flex items-center gap-1 text-base text-[#c084fc]">{isPyq ? 'View PYQs' : 'Open Study'} <ArrowRight size={16}/></TemplateButton></article>
        </section>

        <div className="mb-[19px] grid grid-cols-1 gap-[15px] md:grid-cols-2 min-[75rem]:grid-cols-[443fr_403fr_368fr]">
          <section className={`${CARD} relative min-h-[297px] overflow-hidden p-5`}><div className="flex items-center justify-between gap-2"><h2 className={HEADING}>Upcoming Test</h2>{upcoming && <span className="rounded-md border border-[#253349] bg-[#081426] px-2 py-1 text-xs text-[#38BDF8]">Upcoming</span>}</div>{upcoming && <div className="relative z-10 mt-6 max-w-[62%]"><h3 className="break-words text-lg font-medium">{upcoming.title}</h3><p className="mt-5 flex items-center gap-2 text-sm text-[#cbd5e1]"><CalendarDays size={18}/>{new Date(upcoming.scheduledAt!).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</p><p className="mt-4 flex items-center gap-2 text-sm text-[#cbd5e1]"><Clock3 size={18}/>{new Date(upcoming.scheduledAt!).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} · {upcoming.durationMinutes} min</p></div>}<TemplateButton type="button" onClick={() => nav('test-series')} className="absolute bottom-5 left-5 z-10 inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#2563EB] bg-[#081426] px-4 text-sm text-[#38BDF8]">{upcoming ? 'View Details' : 'View Tests'} <ArrowRight size={16}/></TemplateButton><TestIllustration/></section>
          <section className={`${CARD} min-h-[297px] p-5`}><div className="flex items-center justify-between gap-2"><h2 className={HEADING}>Daily Goals</h2><span className="text-sm text-[#cbd5e1]"><span className="text-[#38BDF8]">{goals.filter(g => g.isDone).length}/{goals.length}</span> Completed</span></div><div className="mt-3 grid gap-3">{goals.slice(0, 4).map(g => { const value = g.targetCount > 0 ? Math.max(0, Math.min(100, g.completedCount / g.targetCount * 100)) : g.isDone ? 100 : 0; return <TemplateButton type="button" key={g.id} onClick={() => toggleGoal(g.id)} aria-label={`${g.isDone ? 'Mark incomplete' : 'Mark complete'}: ${g.title}`} className="flex w-full items-center gap-3 text-left"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#064e3b] text-[#34D399]"><CheckCircle2 size={21}/></span><span className="min-w-0 flex-1"><span className="flex justify-between gap-2 text-sm"><span className="truncate">{g.title}</span><span className="text-[#34D399]">{g.completedCount}/{g.targetCount}</span></span><span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[#1E293B]"><span className="block h-full rounded-full bg-[#34D399]" style={{ width: `${value}%` }}/></span></span></TemplateButton>; })}</div><TemplateButton type="button" onClick={() => nav('daily-goals')} className={`${ACTION} mt-4`}>Manage goals <ArrowRight size={14}/></TemplateButton></section>
          <div className="relative grid gap-[18px] sm:grid-cols-2 md:col-span-2 min-[75rem]:col-span-1 min-[75rem]:grid-cols-1 min-[75rem]:grid-rows-[143fr_136fr]">{(['parent', 'teacher'] as const).map(kind => <TemplateButton type="button" key={kind} disabled={busy} onClick={() => void contact(kind)} className={`${CARD} relative min-h-[136px] w-full overflow-hidden p-5 pr-[80px] text-left disabled:opacity-50 min-[87.5625rem]:pr-[104px]`}><span className={`absolute left-5 top-5 grid h-10 w-10 place-items-center rounded-xl ${kind === 'parent' ? 'bg-[#064e3b] text-[#34D399]' : 'bg-[#2e1065] text-[#a855f7]'}`}><MessageCircle size={21}/></span><span className="ml-[46px] block"><strong className="block text-sm font-medium min-[87.5625rem]:text-base">Chat with {kind === 'parent' ? 'Parent' : 'Teacher'}</strong><span className="mt-2 block text-xs leading-5 text-[#cbd5e1] min-[87.5625rem]:text-sm">{kind === 'parent' ? 'Stay connected with your parent.' : 'Clear doubts and stay ahead.'}</span></span><ChatIllustration teacher={kind === 'teacher'}/><ArrowRight aria-hidden="true" className="absolute bottom-4 right-4" size={16}/></TemplateButton>)}{message && <p role="status" className="col-span-full text-sm text-[#cbd5e1]">{message}</p>}</div>
        </div>

        <div className="grid grid-cols-1 gap-[14px] sm:grid-cols-2 min-[75rem]:grid-cols-[312fr_258fr_267fr_364fr]">
          <section className={`${CARD} min-h-[306px] p-4 min-[87.5625rem]:p-5`}><h2 className="text-[18px] font-medium">{isPyq ? 'PYQ Practice' : 'Study'}</h2><div className="mt-3 grid grid-cols-[81fr_91fr_98fr] gap-1">{subjects.slice(0, 3).map(subject => { const item = subjectStyles[subject] || { icon: BookOpen, color: '#38BDF8', chip: 'border-[#253349] bg-[#081426]' }; const Icon = item.icon; return <TemplateButton type="button" key={subject} onClick={() => isPyq ? openPyq(subject) : nav('study')} className={`flex min-h-[42px] min-w-0 flex-wrap items-center justify-center gap-0.5 rounded-lg border px-0.5 py-1 text-center text-xs leading-4 ${item.chip}`}><Icon size={16} className="shrink-0" style={{ color: item.color }}/>{subject}</TemplateButton>; })}</div>{subjects.length > 3 && <><p className="mb-3 mt-8 text-sm text-[#bbc1d7]">More Subjects</p><div className="flex flex-wrap gap-1.5">{subjects.slice(3).map(subject => { const item = subjectStyles[subject] || { icon: BookOpen, color: '#38BDF8', chip: 'border-[#253349] bg-[#081426]' }; const Icon = item.icon; return <TemplateButton type="button" key={subject} onClick={() => isPyq ? openPyq(subject) : nav('study')} className={`flex min-h-[42px] items-center gap-1 rounded-lg border px-2 text-xs ${item.chip}`}><Icon size={19} style={{ color: item.color }}/>{subject}</TemplateButton>; })}</div></>}</section>
          <section className={`${CARD} min-h-[306px] p-4 min-[87.5625rem]:p-5`}><h2 className="text-[18px] font-medium">Syllabus Progress</h2><div className="mt-5 grid gap-5">{subjectProgress.map(({ subject, total, percent }) => { const item = subjectStyles[subject] || { icon: BookOpen, color: '#38BDF8' }; const Icon = item.icon; return <TemplateButton type="button" key={subject} onClick={() => nav('syllabus')} className="flex items-start gap-2 text-left"><Icon size={23} className="shrink-0" style={{ color: item.color }}/><span className="min-w-0 flex-1"><span className="flex justify-between gap-1 text-xs"><span>{subject}</span><span>{total ? `${percent}%` : '—'}</span></span><span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[#1E293B]"><span className="block h-full rounded-full" style={{ width: `${percent}%`, background: item.color }}/></span></span></TemplateButton>; })}</div></section>
          <section className={`${CARD} min-h-[306px] p-4 min-[87.5625rem]:p-5`}><h2 className="text-[18px] font-medium">Revision Schedule</h2><div className="mt-3 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">{reviews.map(({ card, due }) => <TemplateButton type="button" key={card.id} onClick={() => nav('revise')} className="flex min-h-[63px] w-full min-w-0 items-center gap-2 rounded-lg border border-[#253349] bg-[#030C1B] p-2 text-left"><time dateTime={card.dueAt!} className="grid min-w-9 justify-items-center border-r border-[#253349] pr-2 text-[#38BDF8]"><strong className="text-lg font-normal">{new Date(card.dueAt!).getDate()}</strong><span className="text-xs">{new Date(card.dueAt!).toLocaleDateString(undefined, { month: 'short' })}</span></time><span className="min-w-0 flex-1"><span className="block truncate text-xs">{card.front}</span><span className="mt-1 block text-xs text-[#cbd5e1]">{due ? 'Due for review' : 'Next review'}</span></span><CalendarDays size={17} className="shrink-0 text-[#38BDF8]"/></TemplateButton>)}</div></section>
          <section className={`${CARD} min-h-[306px] p-4 min-[87.5625rem]:p-5`}><div className="flex items-center justify-between gap-1"><h2 className="text-[18px] font-medium">Study Heatmap</h2><div className="flex items-center gap-1 text-xs"><TemplateButton type="button" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={17}/></TemplateButton><span>{month.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</span><TemplateButton type="button" aria-label="Next month" disabled={month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth()} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="disabled:opacity-40"><ChevronRight size={17}/></TemplateButton></div></div><span className="sr-only">Last 60 days through {heatEnd.toLocaleDateString()}</span><div aria-label="Daily study activity for the last 60 days" className="mt-10 grid grid-cols-12 gap-1">{heatDays.map(day => { const key = localDayKey(day), value = minutes.get(key) || 0; const color = value >= 120 ? 'bg-[#2563EB] border-[#2563EB]' : value >= 45 ? 'bg-[#00326B] border-[#2563EB]' : value > 0 ? 'bg-[#38BDF8] border-[#2563EB]' : 'bg-[#1E293B] border-[#253349]'; return <i key={key} title={`${key}: ${value} study minutes`} aria-label={`${key}: ${value} study minutes`} className={`aspect-square max-h-6 rounded-[4px] border ${color}`}/>; })}</div><div className="mt-5 flex flex-wrap justify-between gap-1 text-xs text-[#cbd5e1]">{[['No Activity', theme?.theme === 'light' ? '#dfe7f2' : '#1E293B'], ['Low', '#38BDF8'], ['Medium', '#00326B'], ['High', '#2563EB']].map(([label, color]) => <span key={label} className="flex items-center gap-1"><i className="h-3 w-3 rounded-sm" style={{ background: color }}/>{label}</span>)}</div></section>
        </div>
        </div>
      </>}
    </div>
  </main>;
}
