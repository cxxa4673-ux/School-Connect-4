import React from 'react';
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
import type { UserProfile } from '../../types';
import type { Batch, EnrolledStudent, Question, Test, TestAttempt } from '../../types';
import { teacherSubjectTone } from './TeacherPortalShell';
import type { TeacherDoubt, TeacherTab } from './TeacherPortalShell';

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
  publishBook,
  openClassroomTests,
  previewTest,
}) => {
  const firstName = (currentUser.name || 'Teacher').split(' ')[0];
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

  return (
    <>
      <section className="page-head" aria-labelledby="page-title">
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
          <button type="button" className="btn btn-accent" onClick={() => goTo('doubts')}>
            <HelpCircle className="ic" aria-hidden="true" />
            Answer doubts
          </button>
          <button type="button" className="btn btn-outline" onClick={() => goTo('create-question')}>
            <FilePlus2 className="ic" aria-hidden="true" />
            New question
          </button>
        </div>
      </section>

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
          <button type="button" className="btn btn-sm btn-accent" onClick={() => goTo('doubts')}>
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
        <section className="gb-priority is-first" aria-label="First step">
          <span className="gb-priority-ic" aria-hidden="true">
            <Sparkles className="ic" />
          </span>
          <span className="gb-priority-body">
            <span className="gb-priority-eyebrow">Pehla kadam</span>
            <span className="gb-priority-title">Publish your first question</span>
            <span className="gb-priority-note">
              Bank bharne ke baad hi tests compose kiye ja sakte hain.
            </span>
          </span>
          <button
            type="button"
            className="btn btn-sm btn-accent"
            onClick={() => goTo('create-question')}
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
              <button type="button" className="link-more" onClick={() => goTo('doubts')}>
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
                          onClick={() => {
                            goTo('doubts');
                            openChat(group.list[0]?.id);
                          }}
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
                <p className="card-eyebrow">Question bank</p>
                <h2 id="bank-title" className="card-title">
                  Difficulty mix
                </h2>
              </div>
              <button type="button" className="link-btn" onClick={() => goTo('my-questions')}>
                Open bank
              </button>
            </header>
            {questionCount === 0 ? (
              <p className="empty-note">
                Publish your first question — the bank powers every test you compose.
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
            <dl className="class-facts" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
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
                  <span className="person-name">Publish a question</span>
                  <span className="person-note">Bank it once, reuse it in every paper</span>
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-quiet"
                  onClick={() => goTo('create-question')}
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
                  onClick={() => goTo('marketplace')}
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

        <div className="col-12">
          <section className="card-desk" aria-labelledby="avg-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">Across your tests</p>
                <h2 id="avg-title" className="card-title">
                  Class averages
                </h2>
              </div>
              <button type="button" className="link-more" onClick={() => goTo('batches')}>
                Open batches <ChevronRight className="ic" aria-hidden="true" />
              </button>
            </header>

            {batchAverages.length === 0 ? (
              <p className="empty-note">
                Averages appear once a batch has a roster and your tests start receiving attempts.
              </p>
            ) : (
              <ul className="gb-avg-list">
                {batchAverages.map((batch) => (
                  <li key={batch.id}>
                    <div className="gb-avg-row">
                      <span className="gb-avg-name">{batch.name}</span>
                      <span className="gb-avg-value">
                        {batch.average === null ? '—' : `${batch.average}%`}
                      </span>
                    </div>
                    <div
                      className="meter"
                      role="img"
                      aria-label={
                        batch.average === null
                          ? `${batch.name}: no attempts yet`
                          : `${batch.name}: average ${batch.average} percent across ${batch.attempts} attempts`
                      }
                    >
                      <span style={{ width: `${batch.average ?? 0}%` }} />
                    </div>
                    <p className="gb-avg-note">
                      {batch.students} student{batch.students === 1 ? '' : 's'} ·{' '}
                      {batch.attempts === 0
                        ? 'no attempts yet'
                        : `${batch.attempts} attempt${batch.attempts === 1 ? '' : 's'} on your tests`}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            {trend.length >= 2 && (
              <figure className="gb-trend">
                <div className="gb-trend-head">
                  <p className="card-eyebrow">Recent accuracy</p>
                  <span className="gb-trend-last">
                    Last {trend.length} attempt{trend.length === 1 ? '' : 's'}
                  </span>
                </div>
                <svg
                  className="gb-spark"
                  viewBox="0 0 100 30"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={`Accuracy across your last ${trend.length} attempts: ${trend
                    .map((attempt) => `${Math.round(attempt.accuracy || 0)} percent`)
                    .join(', ')}`}
                >
                  <polyline
                    points={trendPoints}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <figcaption className="gb-trend-caption">
                  Each point is one submitted attempt on a test you published.
                </figcaption>
              </figure>
            )}
          </section>
        </div>
      </div>

      {founderSlot ? <div className="mt-4">{founderSlot}</div> : null}
    </>
  );
};

export default TeacherOverview;
