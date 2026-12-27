import React from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileMiniStat, MobileSectionTitle, MOBILE_TONES, MobileTap } from '../mobile/MobileLayout';
import {
  CalendarDays,
  BookOpen,
  ChevronRight,
  FilePlus2,
  HelpCircle,
  Inbox,
  Library,
  ListChecks,
  MessageCircle,
  Sparkles,
  Target,
  Timer,
  Users,
} from 'lucide-react';
import { canUserAccessView } from '../../lib/viewRoute';
import type { UserProfile } from '../../types';
import type { Batch, EnrolledStudent, Question, Test, TestAttempt } from '../../types';
import { todayKey,
  DEFAULT_CLASS_TARGET,
  normaliseClassTarget,
  readTeacherRecords,
  writeTeacherRecords,
} from '../../lib/teacherRecords';
import { teacherSubjectTone } from './TeacherPortalShell';
import type { TeacherDoubt, TeacherTab } from './TeacherPortalShell';
import TeacherAttendance from './TeacherAttendance';
import { FamilyRequests } from '../family/FamilyRequests';
import { NoticeBoard } from '../family/NoticeBoard';

interface TeacherOverviewProps {
  currentUser: UserProfile;
  isLinkedToInstitution: boolean;
  institutionName: string;
  institutionStudents: number;
  /** "Student" / "Students" — the linked count is never left un-pluralised. */
  institutionStudentsLabel?: string;
  batches: Batch[];
  students: EnrolledStudent[];
  questions: Question[];
  tests: Test[];
  attempts: TestAttempt[];
  doubts: TeacherDoubt[];
  doubtChannels: { subject?: string; isResolved?: boolean }[];
  listings: number;
  reviewCount: number;
  /** "12 Verified Student Reviews" — derived from the real count, never literal. */
  reviewLabel?: string;
  avgRating: number;
  founderSlot?: React.ReactNode;
  goTo: (tab: TeacherTab) => void;
  openChat: (channelId?: string) => void;
  openGroups: () => void;
  openSyllabus: () => void;
  openLibrary: () => void;
  /** Opens the Book Store, where a teacher lists and edits their own books. */
  openStore: () => void;
  /** Opens the Library's publish panel with the Book type preselected. */
  publishBook?: () => void;
  /** Opens the Classroom Tests screen (scheduled series). */
  openClassroomTests?: () => void;
  previewTest: (test: Test) => void;
}

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

const subjectLabel = (doubt: TeacherDoubt) => doubt.subject || 'General';

const TeacherOverview: React.FC<TeacherOverviewProps> = ({
  currentUser,
  isLinkedToInstitution,
  institutionName,
  institutionStudents,
  institutionStudentsLabel,
  batches,
  students,
  questions,
  tests,
  attempts,
  doubts,
  doubtChannels,
  listings,
  reviewCount,
  reviewLabel,
  avgRating,
  founderSlot,
  goTo,
  openChat,
  openGroups,
  openSyllabus,
  openLibrary,
  openStore,
  publishBook,
  openClassroomTests,
  previewTest,
}) => {
  const nameParts = (currentUser.name || 'Teacher').trim().split(/\s+/);
  // "Dr. Anil Verma" is greeted as "Dr. Anil", not "Dr.".
  const firstName = /^(dr|mr|mrs|ms|prof)\.?$/i.test(nameParts[0]) && nameParts[1] ? `${nameParts[0]} ${nameParts[1]}` : nameParts[0];
  const questionCount = questions.length;
  const studentCount = students.length
    ? students.length
    : batches.reduce((sum, batch) => sum + (Number(batch.studentCount) || 0), 0);
  const mix = (['Easy', 'Medium', 'Hard'] as const).map((level) => ({
    level,
    count: questions.filter((question) => (question.difficulty || 'Medium') === level).length,
  }));
  const myTestIds = new Set(tests.map((test) => test.id));
  const myAttempts = attempts.filter((attempt) => myTestIds.has(attempt.testId));
  const satTestIds = new Set(myAttempts.map((attempt) => attempt.testId));

  /**
   * Class averages — computed only from attempts this teacher's own tests
   * actually received. A batch with no attempt shows "No attempts yet"
   * instead of a made-up average; a student is matched through their
   * School-Connect ID, which is the one field both rows share.
   */
  const batchAverages = batches
    .map((batch) => {
      const roster = students.filter((student) => student.batchId === batch.id);
      const ids = new Set(roster.map((student) => student.studentId));
      const rows = myAttempts.filter(
        (attempt) => attempt.userSchoolConnectId && ids.has(attempt.userSchoolConnectId),
      );
      const average = rows.length
        ? Math.round(rows.reduce((sum, attempt) => sum + (attempt.accuracy || 0), 0) / rows.length)
        : null;
      return {
        id: batch.id,
        name: batch.name,
        standardClass: batch.standardClass,
        targetExam: batch.targetExam,
        students: roster.length,
        attempts: rows.length,
        average,
      };
    })
    .filter((batch) => batch.students > 0);

  const trend = [...myAttempts]
    .sort((a, b) => String(a.completedAt).localeCompare(String(b.completedAt)))
    .slice(-12);
  const trendPoints = trend
    .map((attempt, index) => {
      const x = trend.length === 1 ? 50 : (index / (trend.length - 1)) * 100;
      const y = 30 - (Math.max(0, Math.min(100, attempt.accuracy || 0)) / 100) * 30;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(' ');
  /* The chart's target is the teacher's own preference, stored with the rest
     of the desk records so it survives a reload and applies to every batch. */
  const [classTarget, setClassTarget] = React.useState<number>(
    () => readTeacherRecords(currentUser.id).settings?.classTarget ?? DEFAULT_CLASS_TARGET,
  );
  const saveTarget = (value: number) => {
    const next = normaliseClassTarget(value);
    setClassTarget(next);
    const records = readTeacherRecords(currentUser.id);
    writeTeacherRecords(currentUser.id, { ...records, settings: { classTarget: next } });
  };

  /** "Show table" reveals the same numbers as rows, exactly as the template does. */
  const [showAverageTable, setShowAverageTable] = React.useState(false);
  const isMobileViewport = useIsMobileViewport();

  /* The template sizes the SVG from its container; measure it so the bars keep
     their spacing instead of stretching with the viewBox. */
  const plotRef = React.useRef<HTMLDivElement | null>(null);
  const [plotWidth, setPlotWidth] = React.useState(0);
  React.useEffect(() => {
    const node = plotRef.current;
    if (!node) return;
    const measure = () => setPlotWidth(node.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  /* Two-line axis label, same shape as the template's "10B / Phys": the section
     comes from the batch itself, the subject from the teacher's own profile. */
  const shortSubject: Record<string, string> = {
    Physics: 'Phys',
    Chemistry: 'Chem',
    Biology: 'Bio',
    Mathematics: 'Maths',
    Science: 'Sci',
    'Computer Science': 'Comp Sci',
  };
  const teacherSubject =
    (currentUser.subjects && currentUser.subjects[0]) || currentUser.subject || '';
  const averageRows = batchAverages.map((batch) => {
    const section = String(batch.name).match(/\b(1[0-2]|[6-9])\s?([A-H])\b/);
    const classNumber = String(batch.standardClass || '').match(/(\d{1,2})/);
    const code = section
      ? `${section[1]}${section[2]}`
      : classNumber
        ? classNumber[1]
        : batch.name.split(/\s+/)[0];
    /* The teacher's own subject is the honest second line; without one, the
       exam the batch is preparing for is the next real label. */
    const subject = teacherSubject || String(batch.targetExam || '').split(/[\s(]/)[0] || batch.name;
    return {
      ...batch,
      code,
      subject,
      subjectShort: shortSubject[subject] || subject,
    };
  });
  const scoredRows = averageRows.filter((row) => row.average !== null);
  const highest = scoredRows.reduce<(typeof scoredRows)[number] | null>(
    (best, row) => (!best || (row.average || 0) > (best.average || 0) ? row : best),
    null,
  );
  const lowest = scoredRows.reduce<(typeof scoredRows)[number] | null>(
    (worst, row) => (!worst || (row.average || 0) < (worst.average || 0) ? row : worst),
    null,
  );

  /* Chart geometry mirrors the template's dashboard chart: fixed 270px frame,
     0/25/50/75/100 gridlines, a 64px right gutter for the target label. */
  const chartW = Math.max(280, plotWidth || 560);
  const chartH = 270;
  const chartPad = { t: 18, r: 64, b: 44, l: 34 };
  const innerW = chartW - chartPad.l - chartPad.r;
  const innerH = chartH - chartPad.t - chartPad.b;
  const yAt = (value: number) => chartPad.t + innerH - (value / 100) * innerH;
  const barSlot = innerW / Math.max(1, averageRows.length);
  const barW = Math.min(24, barSlot * 0.55);
  const columnPath = (x: number, y: number, width: number, height: number) => {
    if (height <= 0) return '';
    const radius = Math.min(4, height, width / 2);
    return `M${x},${y + height}V${y + radius}Q${x},${y} ${x + radius},${y}H${x + width - radius}Q${x + width},${y} ${x + width},${y + radius}V${y + height}Z`;
  };

  const doubtTotal = doubtChannels.length;
  const cleared = doubtTotal
    ? Math.round(((doubtTotal - doubts.length) / doubtTotal) * 100)
    : 0;

  /** Group the open doubts by subject so the queue carries a real number. */
  const groups = Array.from(
    doubts.reduce((map, doubt) => {
      const key = subjectLabel(doubt);
      const list = map.get(key) || [];
      list.push(doubt);
      map.set(key, list);
      return map;
    }, new Map<string, TeacherDoubt[]>()),
  ).map(([subject, list]) => {
    const subjectThreads = doubtChannels.filter((channel) => (channel.subject || 'General') === subject);
    const openShare = subjectThreads.length
      ? Math.round(((subjectThreads.length - list.length) / subjectThreads.length) * 100)
      : 0;
    return { subject, list, total: subjectThreads.length, cleared: Math.max(0, openShare) };
  });

  const upcoming = tests
    .filter((test) => test.scheduledAt && Date.parse(test.scheduledAt) >= Date.now())
    .sort((a, b) => String(a.scheduledAt).localeCompare(String(b.scheduledAt)));

  /* Phone desk: what today's records say needs doing. */
  const deskRecords = readTeacherRecords(currentUser.id);
  const today = todayKey();
  const todaysPlans = (deskRecords.plans || [])
    .filter((plan) => plan.date === today)
    .sort((a, b) => (a.slot || '').localeCompare(b.slot || '', undefined, { numeric: true }));
  const toMark = (deskRecords.assignments || []).reduce(
    (sum, item) => sum + Object.values(item.records || {}).filter((record) => record.status === 'submitted').length,
    0,
  );
  const markedToday = batches.filter((batch) => Object.keys(deskRecords.attendance?.[batch.id]?.[today] || {}).length > 0).length;
  const deskActions = [
    { title: doubts.length ? `Answer ${doubts.length} student doubt${doubts.length === 1 ? '' : 's'}` : 'No doubts waiting', sub: doubtTotal ? `${cleared}% of ${doubtTotal} cleared` : 'No doubt threads yet', go: 'Reply', run: () => openChat() },
    { title: "Mark today's register", sub: batches.length ? `${markedToday} of ${batches.length} batch${batches.length === 1 ? '' : 'es'} marked on this device` : 'No batch assigned yet', go: 'Open', run: () => goTo('attendance') },
    { title: toMark ? `Mark ${toMark} submission${toMark === 1 ? '' : 's'}` : 'Assignments', sub: toMark ? 'Handed in and waiting for marks' : 'No submission waiting for marks', go: 'Review', run: () => goTo('assignments') },
    { title: upcoming[0] ? upcoming[0].title : 'Check the gradebook', sub: upcoming[0] ? `Scheduled ${new Date(upcoming[0].scheduledAt as string).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : `${myAttempts.length} attempt${myAttempts.length === 1 ? '' : 's'} recorded`, go: upcoming[0] ? 'Tests' : 'Marks', run: () => goTo(upcoming[0] ? 'create-test' : 'gradebook') },
  ];

  return (<>{isMobileViewport && <MobileShell tone="teacher">
      <MobileCard tone="teacher" className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className={`sc-text-10 font-semibold uppercase tracking-wider ${MOBILE_TONES.teacher.accent}`}>Teaching desk · {new Date().toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}</p>
            <h1 className="mt-0.5 text-base font-bold leading-snug">{greeting()}, {firstName}</h1>
            <p className={`mt-0.5 sc-text-11 ${MOBILE_TONES.teacher.muted}`}>{[teacherSubject, `${batches.length} active batch${batches.length === 1 ? '' : 'es'}`, isLinkedToInstitution && institutionName ? institutionName : 'Independent faculty'].filter(Boolean).join(' · ')}</p>
          </div>
          <MobileButton tone="teacher" onClick={()=>goTo('create-test')} className="shrink-0">+ New CBT</MobileButton>
        </div>
        <div className="grid grid-cols-4 gap-2">
          <MobileMiniStat tone="teacher" label="Batches" value={batches.length} />
          <MobileMiniStat tone="teacher" label="Papers" value={tests.length} valueClass={MOBILE_TONES.teacher.accent} />
          <MobileMiniStat tone="teacher" label="To Grade" value={toMark} valueClass="text-amber-600 dark:text-amber-400" />
          <MobileMiniStat tone="teacher" label="Class Avg" value={scoredRows.length ? `${Math.round(scoredRows.reduce((sum, row) => sum + (row.average || 0), 0) / scoredRows.length)}%` : '—'} valueClass="text-emerald-600 dark:text-emerald-400" />
        </div>
      </MobileCard>
      <MobileCard tone="teacher" className="space-y-2.5">
        <MobileSectionTitle tone="teacher" action={<span className={`sc-text-11 ${MOBILE_TONES.teacher.muted}`}>{deskActions.length} actions</span>}>Keep the Desk Moving</MobileSectionTitle>
        <div className="space-y-2">
          {deskActions.map(action=>(
            <MobileTap key={action.title} type="button" onClick={action.run} className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left ${MOBILE_TONES.teacher.cardSoft}`}>
              <span className="min-w-0"><span className="block truncate text-xs font-semibold">{action.title}</span><span className={`block truncate sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{action.sub}</span></span>
              <span className={`shrink-0 sc-text-11 font-semibold ${MOBILE_TONES.teacher.accent}`}>{action.go} →</span>
            </MobileTap>
          ))}
        </div>
      </MobileCard>
      {isLinkedToInstitution && <><FamilyRequests tone="teacher" hideWhenEmpty /><NoticeBoard tone="teacher" /></>}
      <MobileCard tone="teacher" className="space-y-2.5">
        <MobileSectionTitle tone="teacher" action={<MobileTap onClick={()=>goTo('plans')} className={`sc-text-11 font-semibold ${MOBILE_TONES.teacher.accent}`}>Lesson Plans →</MobileTap>}>Today's Periods</MobileSectionTitle>
        {todaysPlans.length ? <div className="space-y-2">{todaysPlans.map(plan=>(
          <div key={plan.id} className={`flex items-center justify-between gap-2 px-2.5 py-2 ${MOBILE_TONES.teacher.cardSoft}`}>
            <div className="min-w-0"><div className="truncate text-xs font-semibold">{batches.find(batch=>batch.id===plan.batchId)?.name || 'Batch removed'} · {plan.title}</div><div className={`truncate sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{plan.slot || 'No period set'}</div></div>
            <MobileButton tone="teacher" variant="ghost" className="shrink-0" onClick={()=>goTo('attendance')}>Register</MobileButton>
          </div>
        ))}</div> : <p className={`sc-text-11 ${MOBILE_TONES.teacher.muted}`}>No lesson planned for today. Add one in Lesson Plans and it appears here.</p>}
      </MobileCard>
      <MobileCard tone="teacher" className="space-y-2.5">
        <MobileSectionTitle tone="teacher" action={<MobileTap onClick={()=>openChat()} className={`sc-text-11 font-semibold ${MOBILE_TONES.teacher.accent}`}>Open Chat →</MobileTap>}>Awaiting a Reply ({doubts.length})</MobileSectionTitle>
        {doubts.length ? <div className="space-y-2">{doubts.slice(0,3).map(doubt=>(
          <div key={doubt.id} className={`space-y-1.5 p-2.5 ${MOBILE_TONES.teacher.cardSoft}`}>
            <div className="flex items-center justify-between gap-2"><span className="truncate sc-text-11 font-bold">{[doubt.studentName || doubt.title || 'Student', doubt.subject].filter(Boolean).join(' · ')}</span><span className={`shrink-0 sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{doubt.lastMessageTime || ''}</span></div>
            {doubt.lastMessage && <p className={`line-clamp-2 sc-text-11 ${MOBILE_TONES.teacher.muted}`}>"{doubt.lastMessage}"</p>}
            <MobileButton tone="teacher" ariaLabel={`Open thread: ${doubt.studentName || doubt.title || 'student'}`} onClick={()=>openChat(doubt.id)}>Open Thread</MobileButton>
          </div>
        ))}</div> : <p className={`sc-text-11 ${MOBILE_TONES.teacher.muted}`}>No student is waiting for a reply.</p>}
      </MobileCard>
      <MobileCard tone="teacher" className="space-y-2.5">
        <MobileSectionTitle tone="teacher" action={<span className={`sc-text-11 ${MOBILE_TONES.teacher.muted}`}>{questionCount} Qs authored</span>}>Question Bank Difficulty Mix</MobileSectionTitle>
        <div className="flex h-3 overflow-hidden rounded-full bg-[#f1e9d9] dark:bg-[#242e29]" role="img" aria-label={mix.map(entry=>`${entry.count} ${entry.level}`).join(', ')}>
          {questionCount > 0 && mix.map((entry,index)=><div key={entry.level} className={['bg-emerald-500','bg-amber-400','bg-rose-500'][index]} style={{width:`${(entry.count/questionCount)*100}%`}} />)}
        </div>
        <div className={`flex items-center justify-between sc-text-10 ${MOBILE_TONES.teacher.muted}`}>
          {mix.map((entry,index)=><span key={entry.level} className="flex items-center gap-1"><span aria-hidden="true" className={`h-2 w-2 rounded-full ${['bg-emerald-500','bg-amber-400','bg-rose-500'][index]}`} />{entry.level} {questionCount ? `${Math.round((entry.count/questionCount)*100)}% ` : ''}({entry.count})</span>)}
        </div>
      </MobileCard>
      <MobileCard tone="teacher" className="space-y-2.5">
        <MobileSectionTitle tone="teacher" action={<MobileTap onClick={()=>goTo('create-test')} className={`sc-text-11 font-semibold ${MOBILE_TONES.teacher.accent}`}>Manage All →</MobileTap>}>Published Tests</MobileSectionTitle>
        {tests.length ? <div className="space-y-2">{tests.slice(0,4).map(test=>(
          <div key={test.id} className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${MOBILE_TONES.teacher.hairline}`}>
            <div className="min-w-0"><div className="truncate text-xs font-semibold">{test.title}</div><div className={`truncate sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{[test.targetExam, `${test.questions?.length || 0} Qs`, `${test.durationMinutes} min`].filter(Boolean).join(' · ')}</div></div>
            <MobileButton tone="teacher" variant="soft" className="shrink-0" ariaLabel={`Preview ${test.title}`} onClick={()=>previewTest(test)}>Preview</MobileButton>
          </div>
        ))}</div> : <p className={`sc-text-11 ${MOBILE_TONES.teacher.muted}`}>Nothing published yet.</p>}
      </MobileCard>
    </MobileShell>}<DesktopShell className="h-full"><>      <section className="page-head" aria-labelledby="page-title">
        <div className="page-head-text">
          <p className="eyebrow">
            {new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })} ·{' '}
            {isLinkedToInstitution && institutionName ? institutionName : 'Independent faculty'}
          </p>
          <h1 id="page-title">
            {greeting()}, <em>{firstName}</em>.
          </h1>
          <p className="lede">
            {doubts.length > 0
              ? `${doubts.length} student doubt${doubts.length === 1 ? '' : 's'} waiting, `
              : 'No doubts waiting, '}
            {batches.length > 0
              ? `${batches.length} batch${batches.length === 1 ? '' : 'es'} on your desk`
              : 'no batches assigned yet'}
            {upcoming[0]
              ? ` and ${upcoming[0].title} scheduled for ${new Date(upcoming[0].scheduledAt as string).toLocaleDateString([], { day: 'numeric', month: 'short' })}.`
              : ` and ${tests.length} test${tests.length === 1 ? '' : 's'} published.`}
          </p>
        </div>
        <div className="page-head-actions">
          <button type="button" className="btn btn-accent" onClick={() => openChat()}>
            <HelpCircle className="ic" aria-hidden="true" />
            Answer doubts
          </button>
          <button type="button" className="btn btn-outline" onClick={() => goTo('create-test')}>
            <FilePlus2 className="ic" aria-hidden="true" />
            Create test
          </button>
        </div>
      </section>

      {isLinkedToInstitution && !isMobileViewport && (
        <div className="mb-4 space-y-3"><FamilyRequests tone="teacher" hideWhenEmpty /><NoticeBoard tone="teacher" /></div>
      )}

      {/*
        "Aaj ka kaam" — the one thing that needs this teacher NOW.
        Same priority order the desk always used: students waiting on a doubt,
        then a scheduled test, then an empty bank. When none applies it renders
        nothing rather than inventing a chore.
      */}
      {doubts.length > 0 ? (
        <section className="gb-priority" aria-label="Today's priority">
          <span className="gb-priority-ic" aria-hidden="true">
            <HelpCircle className="ic" />
          </span>
          <span className="gb-priority-body">
            <span className="gb-priority-eyebrow">Aaj ka kaam</span>
            <span className="gb-priority-title">
              {doubts.length} student doubt{doubts.length === 1 ? '' : 's'} waiting
            </span>
            <span className="gb-priority-note">
              {doubts[0].studentName || doubts[0].title} · {doubts[0].subject || 'General'}
            </span>
          </span>
          <button type="button" className="btn btn-sm btn-accent" onClick={() => openChat()}>
            Answer
            <ChevronRight className="ic" aria-hidden="true" />
          </button>
        </section>
      ) : upcoming[0] ? (
        <section className="gb-priority is-test" aria-label="Next scheduled test">
          <span className="gb-priority-ic" aria-hidden="true">
            <CalendarDays className="ic" />
          </span>
          <span className="gb-priority-body">
            <span className="gb-priority-eyebrow">
              {Date.parse(String(upcoming[0].scheduledAt)) <= Date.now() + 86_400_000
                ? 'Aaj ka test'
                : 'Agla test'}
            </span>
            <span className="gb-priority-title">{upcoming[0].title}</span>
            <span className="gb-priority-note">
              {new Date(upcoming[0].scheduledAt as string).toLocaleString([], {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}{' '}
              · {upcoming[0].durationMinutes} min
            </span>
          </span>
          <button
            type="button"
            className="btn btn-sm btn-accent"
            onClick={() => (openClassroomTests ? openClassroomTests() : goTo('create-test'))}
          >
            Open
            <ChevronRight className="ic" aria-hidden="true" />
          </button>
        </section>
      ) : questionCount === 0 ? (
        /* Question authoring is the school admin's surface, so there is no
           "publish a question" button here — a dead CTA would be worse than
           none. The note names the person who can unblock the desk. */
        <section className="gb-priority is-first" aria-label="First step">
          <span className="gb-priority-ic" aria-hidden="true">
            <Sparkles className="ic" />
          </span>
          <span className="gb-priority-body">
            <span className="gb-priority-eyebrow">Pehla kadam</span>
            <span className="gb-priority-title">Your question bank is empty</span>
            <span className="gb-priority-note">
              Your school admin publishes this term's questions. Once they are in,
              compose the first paper here.
            </span>
          </span>
        </section>
      ) : tests.length === 0 ? (
        <section className="gb-priority is-first" aria-label="First step">
          <span className="gb-priority-ic" aria-hidden="true">
            <Sparkles className="ic" />
          </span>
          <span className="gb-priority-body">
            <span className="gb-priority-eyebrow">Pehla kadam</span>
            <span className="gb-priority-title">Compose your first test</span>
            <span className="gb-priority-note">
              {questionCount} question{questionCount === 1 ? '' : 's'} ready — pick
              them into a paper and publish.
            </span>
          </span>
          <button
            type="button"
            className="btn btn-sm btn-accent"
            onClick={() => goTo('create-test')}
          >
            Start
            <ChevronRight className="ic" aria-hidden="true" />
          </button>
        </section>
      ) : null}

      <section className="stat-row" aria-label="Your teaching desk at a glance">
        <div className="stat">
          <p className="stat-label">
            <Users className="ic" aria-hidden="true" />
            Students on my batches
          </p>
          <p className="stat-value">{studentCount}</p>
          <p className="stat-note">
            {batches.length === 0
              ? 'No batch assigned yet'
              : `${batches.length} batch${batches.length === 1 ? '' : 'es'} · ${
                  isLinkedToInstitution ? institutionName : 'Independent'
                }`}
          </p>
        </div>
        <div className="stat">
          <p className="stat-label">
            <Inbox className="ic" aria-hidden="true" />
            Awaiting a reply
          </p>
          <p className="stat-value">{doubts.length}</p>
          <p className="stat-note">
            {doubtTotal === 0
              ? 'No doubt thread yet'
              : `${cleared}% cleared · ${doubtTotal} thread${doubtTotal === 1 ? '' : 's'}`}
          </p>
        </div>
        <div className="stat">
          <p className="stat-label">
            <Target className="ic" aria-hidden="true" />
            Questions authored
          </p>
          <p className="stat-value">{questionCount}</p>
          <p className="stat-note">
            {questionCount === 0
              ? 'The bank is empty'
              : mix.map((entry) => `${entry.count} ${entry.level}`).join(' · ')}
          </p>
        </div>
        <div className="stat">
          <p className="stat-label">
            <Timer className="ic" aria-hidden="true" />
            Tests published
          </p>
          <p className="stat-value">{tests.length}</p>
          <p className="stat-note">
            {myAttempts.length} attempt{myAttempts.length === 1 ? '' : 's'} · {satTestIds.size} of{' '}
            {tests.length} sat
          </p>
        </div>
      </section>

      <div className="row g-4">
        <div className="col-xl-7">
          <section className="card-desk h-100" aria-labelledby="batches-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">
                  {isLinkedToInstitution && institutionName
                    ? institutionName
                    : 'Independent (no institution)'}
                </p>
                <h2 id="batches-title" className="card-title">
                  My batches
                </h2>
              </div>
              <button type="button" className="link-more" onClick={() => goTo('batches')}>
                Open roster <ChevronRight className="ic" aria-hidden="true" />
              </button>
            </header>
            {batches.length === 0 ? (
              <p className="empty-note">
                {isLinkedToInstitution
                  ? 'Your institution admin has not assigned a batch yet. It will appear here with its roster.'
                  : 'Independent faculty — batches appear when a campus adds your School-Connect ID to their faculty.'}
              </p>
            ) : (
              <ul className="people">
                {batches.slice(0, 5).map((batch) => {
                  const roster = students.filter((student) => student.batchId === batch.id);
                  const nextTest = upcoming.find((test) => test.targetExam === batch.targetExam);
                  return (
                    <li className="person" key={batch.id}>
                      <span className={`chip chip-${teacherSubjectTone(batch.targetExam)}`}>
                        <span className="chip-dot" aria-hidden="true" />
                        {batch.targetExam}
                      </span>
                      <span className="person-main">
                        <span className="person-name">{batch.name}</span>
                        <span className="person-note">
                          {batch.standardClass} · {roster.length || batch.studentCount} student
                          {(roster.length || batch.studentCount) === 1 ? '' : 's'}
                          {batch.schedule ? ` · ${batch.schedule}` : ''}
                        </span>
                        {nextTest && (
                          <span className="person-tags">
                            <span className="pill pill-open">
                              <CalendarDays className="ic" aria-hidden="true" />
                              {nextTest.title}
                            </span>
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm btn-quiet"
                        onClick={() => goTo('batches')}
                      >
                        Roster
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {batches.length > 5 && (
              <p className="card-foot-note">
                <Sparkles className="ic" aria-hidden="true" />
                {batches.length - 5} more batch{batches.length - 5 === 1 ? '' : 'es'} on the roster page.
              </p>
            )}
          </section>
        </div>

        <div className="col-xl-5">
          <section className="card-desk h-100" id="marking" aria-labelledby="doubts-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">Student doubts</p>
                <h2 id="doubts-title" className="card-title">
                  {doubts.length} awaiting a reply
                </h2>
              </div>
              <button type="button" className="link-more" onClick={() => openChat()}>
                Open queue <ChevronRight className="ic" aria-hidden="true" />
              </button>
            </header>
            {doubts.length === 0 ? (
              <p className="empty-note">
                No open doubts right now. When a student asks, the thread lands here with their latest message.
              </p>
            ) : (
              <ul className="queue">
                {groups.slice(0, 4).map((group) => (
                  <li className="queue-item" key={group.subject}>
                    <div className={`queue-count${group.list.length > 1 ? ' is-urgent' : ''}`}>
                      <span className="queue-num">{group.list.length}</span>
                      <span className="queue-num-label">open</span>
                    </div>
                    <div className="queue-body">
                      <p className="queue-title">
                        <span className={`chip chip-${teacherSubjectTone(group.subject)}`}>
                          <span className="chip-dot" aria-hidden="true" />
                          {group.subject}
                        </span>{' '}
                        <button
                          type="button"
                          className="gb-inline-link"
                          onClick={() => openChat(group.list[0]?.id)}
                        >
                          {group.list[0]?.studentName || 'Student'} · answer
                        </button>
                      </p>
                      <p className="queue-meta">
                        {group.list[0]?.lastMessage || 'Open the thread to read the question.'}
                      </p>
                      <div className="meter" role="img" aria-label={`${group.cleared}% of ${group.subject} doubts cleared`}>
                        <span style={{ width: `${group.cleared}%` }} />
                      </div>
                      <p className="queue-progress">
                        {group.cleared}% cleared · {group.total} thread{group.total === 1 ? '' : 's'} in {group.subject}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="card-foot-note">
              <HelpCircle className="ic" aria-hidden="true" />
              Oldest first. A student is waiting until you reply in the thread.
            </p>
          </section>
        </div>

        <div className="col-xl-5">
          <section className="card-desk h-100" aria-labelledby="bank-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">Your questions</p>
                <h2 id="bank-title" className="card-title">
                  Difficulty mix
                </h2>
              </div>
              <button type="button" className="link-btn" onClick={() => goTo('create-test')}>
                Use in a test
              </button>
            </header>
            {questionCount === 0 ? (
              <p className="empty-note">
                Your school admin's questions appear here, ready to be picked into a paper.
              </p>
            ) : (
              <ul className="br-list">
                {mix.map((entry, index) => (
                  <li className="br-item" key={entry.level}>
                    <span className="br-title">
                      <span
                        className={`sw s${index === 0 ? '4' : index === 1 ? '3' : '1'}`}
                        style={{ width: 14, height: 14, borderRadius: 4, border: '1px solid var(--line)' }}
                        aria-hidden="true"
                      />
                      {entry.level}
                    </span>
                    <span className="br-val">{entry.count}</span>
                    <span className="br-bar">
                      <span
                        style={{
                          width: `${(entry.count / questionCount) * 100}%`,
                          background:
                            index === 0
                              ? 'var(--chart-1)'
                              : index === 1
                                ? 'var(--accent-fill)'
                                : 'var(--danger)',
                        }}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="card-foot-note">
              <ListChecks className="ic" aria-hidden="true" />
              {questionCount === 0
                ? 'A bank with every difficulty level composes an honest mock.'
                : `${Math.round(((mix[0].count || 0) / questionCount) * 100)}% easy · ${Math.round(
                    ((mix[1].count || 0) / questionCount) * 100,
                  )}% medium · ${Math.round(((mix[2].count || 0) / questionCount) * 100)}% hard`}
            </p>
          </section>
        </div>

        <div className="col-xl-7">
          <section className="card-desk h-100" aria-labelledby="tests-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">Classroom tests</p>
                <h2 id="tests-title" className="card-title">
                  Published tests
                </h2>
              </div>
              <button type="button" className="link-more" onClick={() => goTo('create-test')}>
                Manage tests <ChevronRight className="ic" aria-hidden="true" />
              </button>
            </header>
            {tests.length === 0 ? (
              <p className="empty-note">
                No test composed yet. Pick questions from your bank and publish the first paper.
              </p>
            ) : (
              <ul className="people">
                {[...tests]
                  .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
                  .slice(0, 4)
                  .map((test) => {
                    const testAttempts = myAttempts.filter((attempt) => attempt.testId === test.id).length;
                    return (
                      <li className="person" key={test.id}>
                        <span className={`gb-type ${test.testType === 'Full Mock' ? 't-test' : 't-quiz'}`}>
                          {test.testType}
                        </span>
                        <span className="person-main">
                          <span className="person-name">{test.title}</span>
                          <span className="person-note">
                            {test.questions?.length || test.questionCount || 0} questions ·{' '}
                            {test.totalMarks} marks · {test.targetExam}
                            {test.scheduledAt
                              ? ` · ${new Date(test.scheduledAt).toLocaleDateString([], {
                                  day: 'numeric',
                                  month: 'short',
                                })}`
                              : ''}
                          </span>
                        </span>
                        <span className="pill pill-returned">
                          {testAttempts} attempt{testAttempts === 1 ? '' : 's'}
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => previewTest(test)}
                        >
                          Preview
                        </button>
                      </li>
                    );
                  })}
              </ul>
            )}
            <p className="card-foot-note">
              <CalendarDays className="ic" aria-hidden="true" />
              {upcoming.length > 0
                ? `Next scheduled: ${upcoming[0].title} · ${new Date(
                    upcoming[0].scheduledAt as string,
                  ).toLocaleString([], {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : 'A scheduled test shows up on your students’ Test Series automatically.'}
            </p>
          </section>
        </div>

        <div className="col-xl-8">
          <section className="card-desk h-100" aria-labelledby="tools-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">Reach your students</p>
                <h2 id="tools-title" className="card-title">
                  Teaching tools
                </h2>
              </div>
            </header>
            <ul className="people">
              <li className="person">
                <span className="notify-ic" aria-hidden="true">
                  <MessageCircle className="ic" />
                </span>
                <span className="person-main">
                  <span className="person-name">Chat with a student or parent</span>
                  <span className="person-note">Add anyone by their School-Connect ID</span>
                </span>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => openChat()}>
                  Open chat
                </button>
              </li>
              <li className="person">
                <span className="notify-ic" aria-hidden="true">
                  <Users className="ic" />
                </span>
                <span className="person-main">
                  <span className="person-name">Study groups</span>
                  <span className="person-note">Share a doubt or a solution with a group</span>
                </span>
                <button type="button" className="btn btn-sm btn-outline" onClick={openGroups}>
                  Open groups
                </button>
              </li>
              {canUserAccessView(currentUser, 'syllabus') && (
              <li className="person">
                <span className="notify-ic" aria-hidden="true">
                  <ListChecks className="ic" />
                </span>
                <span className="person-main">
                  <span className="person-name">Syllabus mastery matrix</span>
                  <span className="person-note">See which chapters your learners have covered</span>
                </span>
                <button type="button" className="btn btn-sm btn-outline" onClick={openSyllabus}>
                  Open syllabus
                </button>
              </li>
              )}
              <li className="person">
                <span className="notify-ic" aria-hidden="true">
                  <Library className="ic" />
                </span>
                <span className="person-main">
                  <span className="person-name">Library</span>
                  <span className="person-note">
                    {listings > 0
                      ? `${listings} listing${listings === 1 ? '' : 's'} in your marketplace`
                      : 'Publish notes, books and papers from the Library'}
                  </span>
                </span>
                <button type="button" className="btn btn-sm btn-outline" onClick={openLibrary}>
                  Open library
                </button>
              </li>
            </ul>
            <p className="card-foot-note">
              <Sparkles className="ic" aria-hidden="true" />
              {reviewCount > 0
                ? `Your listings are rated ${avgRating.toFixed(1)}★ by ${reviewCount} student${
                    reviewCount === 1 ? '' : 's'
                  }.`
                : 'Your listings are live for students. No reviews yet.'}
            </p>
          </section>
        </div>

        <div className="col-xl-4">
          <section className="card-desk h-100" aria-labelledby="next-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">Next up</p>
                <h2 id="next-title" className="card-title">
                  Keep the desk moving
                </h2>
              </div>
            </header>
            <dl className="gb-facts-list">
              <div>
                <dt>Active Learners:</dt>
                <dd>
                  {isLinkedToInstitution
                    ? `${institutionStudents} ${
                        institutionStudentsLabel ??
                        (institutionStudents === 1 ? 'Student' : 'Students')
                      }`
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>Assigned Institution:</dt>
                <dd>{isLinkedToInstitution && institutionName ? institutionName : '—'}</dd>
              </div>
              <div>
                <dt>On My Batches:</dt>
                <dd>
                  {batches.length === 0 ? '—' : `${studentCount} across ${batches.length} batch${batches.length === 1 ? '' : 'es'}`}
                </dd>
              </div>
              <div>
                <dt>Student Rating:</dt>
                <dd>
                  {reviewCount
                    ? `${avgRating.toFixed(1)}★ from ${
                        reviewLabel ??
                        `${reviewCount} Verified Student Review${reviewCount === 1 ? '' : 's'}`
                      }`
                    : 'New'}
                </dd>
              </div>
              <div>
                <dt>Marketplace Listings:</dt>
                <dd>{listings === 0 ? '—' : `${listings} live`}</dd>
              </div>
              <div>
                <dt>Total Questions Curated:</dt>
                <dd>{questionCount}</dd>
              </div>
            </dl>
            <ul className="people">
              <li className="person">
                <span className="notify-ic" aria-hidden="true">
                  <FilePlus2 className="ic" />
                </span>
                <span className="person-main">
                  <span className="person-name">Compose a test</span>
                  <span className="person-note">Pick your questions into a paper, set the marks</span>
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-quiet"
                  onClick={() => goTo('create-test')}
                >
                  Start
                </button>
              </li>
              <li className="person">
                <span className="notify-ic" aria-hidden="true">
                  <Timer className="ic" />
                </span>
                <span className="person-main">
                  <span className="person-name">Compose a test</span>
                  <span className="person-note">Pick questions by chapter and difficulty</span>
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-quiet"
                  onClick={() => goTo('create-test')}
                >
                  Compose
                </button>
              </li>
              <li className="person">
                <span className="notify-ic" aria-hidden="true">
                  <Library className="ic" />
                </span>
                <span className="person-main">
                  <span className="person-name">Publish a resource</span>
                  <span className="person-note">Sell notes, books or papers in the marketplace</span>
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-quiet"
                  onClick={() => openStore()}
                >
                  Publish
                </button>
              </li>
              <li className="person">
                <span className="notify-ic" aria-hidden="true">
                  <BookOpen className="ic" />
                </span>
                <span className="person-main">
                  <span className="person-name">Publish a book</span>
                  <span className="person-note">Library + Book Store + Study — sab jagah dikhega</span>
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-quiet"
                  onClick={() => (publishBook ? publishBook() : openLibrary())}
                >
                  Open
                </button>
              </li>
            </ul>
          </section>
        </div>

        <div className="col-xl-5">
          <section className="card-desk h-100" aria-labelledby="avg-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">Across your tests · to date</p>
                <h2 id="avg-title" className="card-title">
                  Class averages
                </h2>
              </div>
              <button
                type="button"
                className="link-btn"
                aria-expanded={showAverageTable}
                aria-controls="avg-table"
                onClick={() => setShowAverageTable((shown) => !shown)}
              >
                {showAverageTable ? 'Hide table' : 'Show table'}
              </button>
            </header>

            {batchAverages.length === 0 ? (
              <p className="empty-note">
                Averages appear once a batch has a roster and your tests start receiving attempts.
              </p>
            ) : (
              <figure className="chart" data-chart="class-averages">
                <div className="chart-plot" id="avg-chart" ref={plotRef}>
                  <svg
                    viewBox={`0 0 ${chartW} ${chartH}`}
                    width={chartW}
                    height={chartH}
                    style={{ width: '100%', height: 'auto' }}
                    role="group"
                    aria-label="Class averages, bar chart"
                  >
                    {[100, 75, 50, 25, 0].map((tick) => (
                      <React.Fragment key={tick}>
                        <line
                          className={tick === 0 ? 'base-line' : 'grid-line'}
                          x1={chartPad.l}
                          x2={chartW - chartPad.r}
                          y1={yAt(tick)}
                          y2={yAt(tick)}
                        />
                        <text
                          className="axis-text"
                          x={chartPad.l - 8}
                          y={yAt(tick) + 4}
                          textAnchor="end"
                        >
                          {tick}
                        </text>
                      </React.Fragment>
                    ))}

                    {averageRows.map((row, index) => {
                      const cx = chartPad.l + barSlot * index + barSlot / 2;
                      const value = row.average;
                      return (
                        <g
                          key={row.id}
                          className="mark"
                          tabIndex={0}
                          role="img"
                          aria-label={
                            value === null ? `${row.name}: no attempts yet` : `${row.name}: ${value}%`
                          }
                        >
                          <title>
                            {value === null
                              ? `${row.name} — no attempts yet`
                              : `${row.name} — ${value}% across ${row.attempts} attempt${row.attempts === 1 ? '' : 's'}`}
                          </title>
                          <rect
                            className="hit"
                            x={cx - barSlot / 2 + 2}
                            y={chartPad.t - 12}
                            width={Math.max(0, barSlot - 4)}
                            height={innerH + 12}
                          />
                          {value === null ? (
                            <line
                              className="bar-empty"
                              x1={cx - barW / 2}
                              x2={cx + barW / 2}
                              y1={yAt(0)}
                              y2={yAt(0)}
                            />
                          ) : (
                            <path
                              className="bar"
                              d={columnPath(
                                cx - barW / 2,
                                yAt(value),
                                barW,
                                yAt(0) - yAt(value),
                              )}
                            />
                          )}
                          <text
                            className="val-text"
                            x={cx}
                            y={yAt(value ?? 0) - 7}
                            textAnchor="middle"
                          >
                            {value === null ? '—' : value}
                          </text>
                          <text
                            className="axis-label"
                            x={cx}
                            y={chartH - chartPad.b + 18}
                            textAnchor="middle"
                          >
                            {row.code}
                          </text>
                          <text
                            className="axis-text"
                            x={cx}
                            y={chartH - chartPad.b + 34}
                            textAnchor="middle"
                          >
                            {barSlot < 72 ? row.subjectShort : row.subject}
                          </text>
                        </g>
                      );
                    })}

                    <line
                      className="target-line"
                      x1={chartPad.l}
                      x2={chartW - chartPad.r + 6}
                      y1={yAt(classTarget)}
                      y2={yAt(classTarget)}
                    />
                    <text
                      className="target-text"
                      x={chartW - chartPad.r + 12}
                      y={yAt(classTarget) - 2}
                    >
                      Target
                    </text>
                    <text
                      className="target-text"
                      x={chartW - chartPad.r + 12}
                      y={yAt(classTarget) + 12}
                    >
                      {classTarget}%
                    </text>
                  </svg>
                </div>

                <figcaption className="chart-caption">
                  Mean of each student&rsquo;s average across the attempts your tests received, for
                  every batch you can see. The terracotta line marks your target of {classTarget}%.
                  {scoredRows.length === 0 &&
                    ' No attempt has reached your tests yet, so no bar is drawn — nothing is estimated.'}
                </figcaption>

                <dl className="chart-facts">
                  <div>
                    <dt>Highest</dt>
                    <dd>
                      {highest
                        ? `${highest.code} · ${highest.average}%`
                        : 'No attempts yet'}
                    </dd>
                  </div>
                  <div>
                    <dt>Lowest</dt>
                    <dd>
                      {lowest ? `${lowest.code} · ${lowest.average}%` : 'No attempts yet'}
                    </dd>
                  </div>
                  <div>
                    <dt>At or above target</dt>
                    <dd>
                      {scoredRows.length
                        ? `${scoredRows.filter((row) => (row.average || 0) >= classTarget).length} of ${scoredRows.length}`
                        : '—'}
                    </dd>
                  </div>
                </dl>

                <div
                  className={`overflow-x-auto chart-table-wrap${showAverageTable ? ' is-shown' : ''}`}
                  id="avg-table"
                  inert={!showAverageTable}
                >
                  <table className="chart-table">
                    <caption className="visually-hidden">
                      Class averages across your tests
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Class</th>
                        <th scope="col">Average</th>
                        <th scope="col">Target</th>
                      </tr>
                    </thead>
                    <tbody>
                      {averageRows.map((row) => (
                        <tr key={row.id}>
                          <th scope="row">{row.name}</th>
                          <td>{row.average === null ? 'No attempts yet' : `${row.average}%`}</td>
                          <td>{classTarget}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="chart-target-form">
                    <label htmlFor="avg-target">Class target</label>
                    <input
                      id="avg-target"
                      type="number"
                      className="form-control form-control-sm"
                      min={0}
                      max={100}
                      step={1}
                      value={classTarget}
                      onChange={(event) => saveTarget(Number(event.target.value))}
                    />
                    <span className="chart-target-hint">
                      Percent every class average is measured against.
                    </span>
                  </div>
                </div>
              </figure>
            )}
          </section>
        </div>

        <div className="col-xl-7">
          <TeacherAttendance
            batches={batches}
            students={students}
            currentUser={currentUser}
            variant="card"
          />
        </div>
      </div>

      {founderSlot ? <div className="mt-4">{founderSlot}</div> : null}
    </></DesktopShell></>);
};

export default TeacherOverview;
