import { Button } from '../../ui/Button';
import React from 'react';
import {
  Bell,
  BookOpenCheck,
  ChevronRight,
  ClipboardCheck,
  FilePlus2,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  ListChecks,
  MessageSquare,
  NotebookPen,
  Search,
  Sparkles,
  Store,
  Users,
} from 'lucide-react';
import type { Batch, EnrolledStudent, Question, Test, TestAttempt, UserProfile } from '../../../types';
import type { AppView } from '../../../context/AppContext';
import { readTeacherRecords, todayKey } from '../../../lib/teacherRecords';
import {
  batchAverages,
  batchesBelowTarget,
  doubtsBySubject,
  overallClassAverage,
  todayAttendance,
} from '../../../lib/teacherPhoneStats';
import { TeacherMobileShell, type TeacherNavEntry } from '../../layout/teacherMobile/TeacherMobileShell';
import type { TeacherDoubt } from '../TeacherPortalShell';
import TeacherAttendance from '../TeacherAttendance';
import TeacherGradebook from '../TeacherGradebook';
import TeacherPerformance from '../TeacherPerformance';
import TeacherPlans from '../TeacherPlans';
import TeacherAssignments from '../TeacherAssignments';

/**
 * The faculty desk on a phone.
 *
 * Built from the supplied designs in `design-references/teacher/` —
 * `TeacherDesk.tsx` (warm paper palette, serif greeting, "aaj ka kaam" card),
 * `MyBatches.tsx` (batch cards with per-batch actions) and
 * `TeacherDoubtsInbox.tsx` (search + one-line doubt rows).
 *
 * WHAT IS REAL AND WHAT IS NOT
 * ----------------------------
 * Every number here is measured from rows the teacher can already see:
 * `batchAverages` / `overallClassAverage` from their own tests' attempts,
 * `todayAttendance` from the register the Attendance tab writes, the doubt queue
 * from the open doubt channels. The mockups' literal figures (142 students,
 * 79% class average, "Oldest: Aarav S.") are NOT copied — an empty desk says
 * "No attempts yet" instead.
 *
 * The designs' decorative bits are dropped on purpose: no fake iOS status bar,
 * no 390px wrapper, and no camera/5G chip. The bottom bar replaces their
 * drawer with the destinations this portal can actually open.
 */

const NAV: TeacherNavEntry[] = [
  { key: 'desk', label: 'Desk', icon: LayoutDashboard },
  { key: 'batches', label: 'Batches', icon: BookOpenCheck },
  { key: 'doubts', label: 'Doubts', icon: MessageSquare },
  { key: 'work', label: 'More', icon: ListChecks },
];

/**
 * The desk's remaining screens on a phone.
 *
 * These are the supplied designs' Attendance, Gradebook, Class performance,
 * Lesson plans and Assignments screens. Their phone versions mount the SAME
 * component the desktop tab mounts — the registers, marks, criteria and
 * lesson text all already live there, and a second implementation of a
 * gradebook would be a second set of numbers. The phone layer supplies the
 * frame and the back path; the screen keeps its own actions.
 */
const WORK_SCREENS: PushTarget[] = [
  { key: 'attendance', label: 'Attendance', blurb: 'Mark today’s register, batch by batch', icon: ClipboardCheck },
  { key: 'gradebook', label: 'Gradebook', blurb: 'Marks by test, by student', icon: GraduationCap },
  { key: 'performance', label: 'Class performance', blurb: 'Averages, weak topics, follow-ups', icon: Users },
  { key: 'plans', label: 'Lesson plans', blurb: 'The week’s plan per batch', icon: NotebookPen },
  { key: 'assignments', label: 'Assignments', blurb: 'Create, collect and grade', icon: ListChecks },
];

/**
 * The shared screens the desk links to, with their real routes.
 *
 * TeacherMer/forum/library/store are the SAME screens students use: they have
 * their own phone layouts already, so the desk only needs to hand over the
 * view id (`openView`) instead of growing a second copy of each.
 */
const ROUTE_SCREENS: { label: string; blurb: string; view: AppView; icon: typeof Store }[] = [
  { label: 'School library', blurb: 'Material you and the campus uploaded', view: 'ncert', icon: BookOpenCheck },
  { label: 'Book store & payouts', blurb: 'Your listings, orders and earnings', view: 'book-store', icon: Store },
  { label: 'AI co-teacher', blurb: 'Plans, questions and explanations', view: 'ai-tools', icon: Sparkles },
  { label: 'Syllabus tracker', blurb: 'Chapters covered, per batch', view: 'syllabus', icon: NotebookPen },
  { label: 'Study groups', blurb: 'Group rooms with your learners', view: 'study-groups', icon: Users },
  { label: 'Forum', blurb: 'Community threads and answers', view: 'forum', icon: MessageSquare },
];

type Screen = 'desk' | 'batches' | 'roster' | 'doubts' | 'work' | 'attendance' | 'gradebook' | 'performance' | 'plans' | 'assignments';

/** A pushed desk screen: the real tab body, inside the phone chrome. */
interface PushTarget {
  key: Screen;
  label: string;
  blurb: string;
  icon: React.ComponentType<{ size?: number | string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
}

export interface TeacherMobilePortalProps {
  currentUser: UserProfile;
  institutionName: string;
  batches: Batch[];
  students: EnrolledStudent[];
  questions: Question[];
  tests: Test[];
  attempts: TestAttempt[];
  doubts: TeacherDoubt[];
  listings: number;
  reviewCount: number;
  avgRating: number;
  /** Opens the shared doubt chat for one channel (the desktop's own handler). */
  openDoubts: (channelId?: string) => void;
  /** Opens the composer route for a paper. */
  composeTest: () => void;
  /** Opens one of the desk's shared screens (Library, store, AI, community). */
  openView: (view: AppView) => void;
}

const initialsOf = (name: string) =>
  (name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || '?';

const firstNameOf = (name: string) => (name || 'Teacher').split(' ')[0];

const greeting = (date = new Date()) => {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

export function TeacherMobilePortal({
  currentUser,
  institutionName,
  batches,
  students,
  questions,
  tests,
  attempts,
  doubts,
  listings,
  reviewCount,
  avgRating,
  openDoubts,
  composeTest,
  openView,
}: TeacherMobilePortalProps) {
  const [screen, setScreen] = React.useState<Screen>('desk');
  const [rosterBatch, setRosterBatch] = React.useState<Batch | null>(null);
  const [doubtQuery, setDoubtQuery] = React.useState('');

  const rows = React.useMemo(
    () => batchAverages(batches, students, attempts, tests),
    [batches, students, attempts, tests],
  );
  const classAverage = overallClassAverage(rows);
  const target = React.useMemo(
    () => readTeacherRecords(currentUser.id).settings?.classTarget ?? 0,
    [currentUser.id],
  );
  const belowTarget = target ? batchesBelowTarget(rows, target) : [];
  const attendance = React.useMemo(
    () => todayAttendance(readTeacherRecords(currentUser.id).attendance, todayKey()),
    [currentUser.id],
  );
  const subjectQueue = React.useMemo(() => doubtsBySubject(doubts), [doubts]);
  const studentCount = rows.reduce((sum, row) => sum + row.students, 0);
  const openCount = doubts.length;

  const filteredDoubts = React.useMemo(() => {
    const needle = doubtQuery.trim().toLowerCase();
    if (!needle) return doubts;
    return doubts.filter((doubt) =>
      [doubt.studentName, doubt.subject, doubt.title, doubt.lastMessage]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(needle),
    );
  }, [doubts, doubtQuery]);

  const goto = (key: string) => setScreen(key as Screen);

  /* ------------------------------- desk --------------------------------- */
  const desk = (
    <div className="tch-stack">
      <div>
        <p className="tch-eyebrow">
          {institutionName || 'Independent faculty'} · your desk
        </p>
        <h2 className="tch-display mt-1 text-[25px] leading-tight">
          {greeting()}, <span className="text-tch-green italic">{firstNameOf(currentUser.name)}</span>
        </h2>
        <p className="tch-note mt-1">
          {openCount === 0
            ? 'No doubts waiting. Every thread on your desk is answered.'
            : `${openCount} student doubt${openCount === 1 ? '' : 's'} waiting across ${
                batches.length
              } batch${batches.length === 1 ? '' : 'es'}.`}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="primary"
          className="tch-btn tch-btn--block tch-btn--rust"
          onClick={() => setScreen('doubts')}
        >
          <HelpCircle size={14} aria-hidden="true" /> Answer doubts
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="tch-btn tch-btn--block tch-btn--green"
          onClick={composeTest}
        >
          <FilePlus2 size={14} aria-hidden="true" /> Compose test
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="tch-card tch-card--pad text-white" style={{ background: 'var(--tch-green)' }}>
          <div className="flex items-center justify-between">
            <span className="tch-pill" style={{ background: 'rgb(255 255 255 / 0.16)', color: '#fff' }}>
              {studentCount} student{studentCount === 1 ? '' : 's'}
            </span>
            <Users size={15} aria-hidden="true" />
          </div>
          <p className="mt-3 text-2xl font-extrabold leading-none">
            {classAverage === null ? '—' : `${classAverage}%`}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'rgb(255 255 255 / 0.78)' }}>
            {classAverage === null ? 'No attempts yet' : 'Class average'}
          </p>
          <p className="mt-2 text-sm font-bold">
            {batches.length} active batch{batches.length === 1 ? '' : 'es'}
          </p>
          <p className="text-xs" style={{ color: 'rgb(255 255 255 / 0.7)' }}>
            {target
              ? `${rows.filter((row) => row.average !== null && row.average >= target).length} of ${
                  rows.filter((row) => row.average !== null).length
                } at or above ${target}% target`
              : 'Set a class target in Preferences'}
          </p>
        </div>

        <div className="space-y-2">
          <div
            className="tch-card tch-card--pad text-white"
            style={{ background: 'var(--tch-rust)' }}
          >
            <p className="text-xs font-bold uppercase" style={{ color: 'rgb(255 255 255 / 0.8)' }}>
              Aaj ka kaam
            </p>
            <p className="text-2xl font-extrabold leading-tight">{openCount} doubt{openCount === 1 ? '' : 's'}</p>
            <p className="text-xs" style={{ color: 'rgb(255 255 255 / 0.85)' }}>
              {subjectQueue[0]
                ? `${subjectQueue[0].subject}${subjectQueue[0].oldest?.studentName ? ` — ${subjectQueue[0].oldest.studentName}` : ''}`
                : 'Nothing waiting'}
            </p>
            <Button
              type="button"
              variant="ghost"
              className="mt-1 inline-flex items-center gap-1 px-0 text-xs font-bold text-white"
              onClick={() => setScreen('doubts')}
            >
              Reply now <ChevronRight size={13} aria-hidden="true" />
            </Button>
          </div>

          <div className="tch-card tch-card--tight">
            <p className="tch-eyebrow">Attendance today</p>
            <p className="mt-0.5 text-xl font-extrabold">
              {attendance.percent === null ? 'Not marked' : `${attendance.percent}%`}
            </p>
            <p className="text-xs font-semibold text-tch-greenink">
              {attendance.marked === 0
                ? 'Open a batch roster to mark'
                : `${attendance.present + attendance.late} in · ${attendance.absent} absent`}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="tch-card tch-card--tight space-y-1">
          <div className="flex items-center justify-between">
            <span className="tch-eyebrow">Question bank</span>
            <span className="tch-pill tch-pill--green">{tests.length} paper{tests.length === 1 ? '' : 's'}</span>
          </div>
          <p className="text-xl font-extrabold">{questions.length} Qs</p>
          <Button
            type="button"
            variant="ghost"
            className="px-0 text-xs font-bold text-tch-green"
            onClick={composeTest}
          >
            + Compose paper
          </Button>
        </div>

        <div className="tch-card tch-card--tight flex flex-col justify-between">
          <div>
            <p className="tch-eyebrow">Educator store</p>
            <p className="mt-1 text-xl font-extrabold">
              {avgRating > 0 ? avgRating.toFixed(1) : '—'}
            </p>
            <p className="text-xs text-tch-ink4">
              {reviewCount > 0 ? `(${reviewCount} reviews)` : 'No reviews yet'}
            </p>
          </div>
          <p className="mt-1 text-xs text-tch-ink3">
            {listings} live book{listings === 1 ? '' : 's'} · {attempts.length} attempt
            {attempts.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      <div className="tch-card tch-card--pad space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <p className="tch-eyebrow">Across your tests · to date</p>
            <h3 className="tch-display text-base">Class averages</h3>
          </div>
          {target > 0 && <span className="tch-pill tch-pill--green">Target {target}%</span>}
        </div>
        {rows.length === 0 ? (
          <p className="tch-note">No batches yet — create one to see class averages.</p>
        ) : (
          <>
            <div className="tch-bar-track h-24 items-end border-b border-dashed border-tch-rust pb-1">
              {rows.slice(0, 4).map((row) => (
                <div key={row.id} className="tch-bar">
                  <span className="mb-1 text-xs font-bold text-tch-greenink">
                    {row.average === null ? '—' : `${row.average}%`}
                  </span>
                  <i
                    style={{
                      height: `${Math.max(6, (row.average ?? 0) * 0.72)}%`,
                      background: row.average !== null && target && row.average < target
                        ? 'var(--tch-rust)'
                        : 'var(--tch-green)',
                    }}
                  />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              {rows.slice(0, 4).map((row) => (
                <div key={row.id} className="min-w-0">
                  <p className="truncate text-xs font-bold">{row.standardClass || row.name}</p>
                  <p className="truncate text-xs text-tch-ink4">
                    {row.attempts === 0 ? 'no attempts' : `${row.attempts} attempt${row.attempts === 1 ? '' : 's'}`}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="tch-card tch-card--pad space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="tch-display text-base">Doubt queue by subject</h3>
          <Button
            type="button"
            variant="ghost"
            className="inline-flex items-center px-0 text-xs font-bold text-tch-green"
            onClick={() => setScreen('doubts')}
          >
            Open queue <ChevronRight size={13} aria-hidden="true" />
          </Button>
        </div>
        {subjectQueue.length === 0 ? (
          <p className="tch-note">No open doubts right now.</p>
        ) : (
          subjectQueue.slice(0, 3).map((row) => (
            <p key={row.subject} className="text-xs font-bold">
              {row.count} open · {row.subject}
              {row.oldest?.studentName ? ` — ${row.oldest.studentName}` : ''}
              {row.oldest?.title ? ` · ${row.oldest.title}` : ''}
            </p>
          ))
        )}
      </div>

      {belowTarget.length > 0 && (
        <p className="tch-error">
          {belowTarget.length} batch{belowTarget.length === 1 ? '' : 'es'} below your {target}% target:{' '}
          {belowTarget.map((row) => row.name).join(', ')}
        </p>
      )}
    </div>
  );

  /* ------------------------------ batches ------------------------------- */
  const batchesScreen = (
    <div className="tch-stack">
      <div className="grid grid-cols-2 gap-2">
        <div className="tch-card tch-card--tight text-white" style={{ background: 'var(--tch-green)' }}>
          <p className="text-xs font-bold uppercase" style={{ color: 'rgb(255 255 255 / 0.8)' }}>
            Assigned cohorts
          </p>
          <p className="mt-0.5 text-xl font-extrabold">
            {studentCount} student{studentCount === 1 ? '' : 's'}
          </p>
        </div>
        <div className="tch-card tch-card--tight text-white" style={{ background: 'var(--tch-rust)' }}>
          <p className="text-xs font-bold uppercase" style={{ color: 'rgb(255 255 255 / 0.8)' }}>
            Below {target || 70}% goal
          </p>
          <p className="mt-0.5 text-xl font-extrabold">
            {belowTarget.length} batch{belowTarget.length === 1 ? '' : 'es'}
          </p>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="tch-empty">No batches yet. Your campus admin assigns cohorts to you.</p>
      ) : (
        rows.map((row) => {
          const batch = batches.find((item) => item.id === row.id) || null;
          return (
            <div key={row.id} className="tch-card tch-card--pad space-y-2">
              <div className="flex items-center gap-2.5">
                <span
                  className="grid h-10 w-10 flex-none place-items-center rounded-xl text-xs font-extrabold"
                  style={{ background: 'var(--tch-green-tint)', color: 'var(--tch-green)' }}
                >
                  {(row.standardClass || row.name).replace(/\s+/g, '').slice(0, 3).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{row.name}</p>
                  <p className="truncate text-xs text-tch-ink4">
                    {row.students} student{row.students === 1 ? '' : 's'}
                    {batch?.schedule ? ` · ${batch.schedule}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="tch-pill tch-pill--green">
                  {row.average === null ? 'No attempts yet' : `${row.average}% avg`}
                </span>
                <span className="text-xs text-tch-ink3">
                  {row.attempts === 0
                    ? '0 attempts'
                    : `${row.attempts} attempt${row.attempts === 1 ? '' : 's'}`}
                </span>
              </div>
              <Button
                type="button"
                variant="secondary"
                className="tch-btn tch-btn--block tch-btn--green"
                onClick={() => {
                  setRosterBatch(batch);
                  setScreen('roster');
                }}
              >
                Roster ({row.students})
              </Button>
            </div>
          );
        })
      )}
    </div>
  );

  /* ------------------------------ roster -------------------------------- */
  const rosterScreen = (
    <div className="tch-stack">
      {(() => {
        const roster = students.filter((student) => student.batchId === rosterBatch?.id);
        const register = readTeacherRecords(currentUser.id).attendance?.[todayKey()]?.[rosterBatch?.id || ''] || {};
        const inCount = Object.values(register).filter((status) => status === 'present' || status === 'late').length;
        return (
          <>
            <div className="tch-card tch-card--tight">
              <p className="tch-eyebrow">{rosterBatch?.standardClass || 'Batch'}</p>
              <p className="text-sm font-bold">{rosterBatch?.name}</p>
              <p className="tch-note">
                {roster.length} student{roster.length === 1 ? '' : 's'}
                {rosterBatch?.schedule ? ` · ${rosterBatch.schedule}` : ''}
              </p>
              <p className="mt-1 text-xs font-semibold text-tch-greenink">
                {Object.keys(register).length === 0
                  ? 'Attendance not marked today'
                  : `${inCount} of ${Object.keys(register).length} marked in today`}
              </p>
            </div>
            {roster.length === 0 ? (
              <p className="tch-empty">No students on this roster yet.</p>
            ) : (
              roster.map((student) => {
                const status = register[student.studentId];
                return (
                  <div key={student.studentId} className="tch-card tch-card--tight flex items-center gap-3">
                    <span
                      className="grid h-9 w-9 flex-none place-items-center rounded-full text-xs font-bold"
                      style={{ background: 'var(--tch-card-2)', color: 'var(--tch-ink-2)' }}
                    >
                      {initialsOf(student.studentName)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{student.studentName}</p>
                      <p className="truncate text-xs text-tch-ink4">
                        {student.rollNo ? `Roll ${student.rollNo}` : student.studentId}
                      </p>
                    </div>
                    {status && (
                      <span
                        className={`tch-pill ${
                          status === 'absent' ? 'tch-pill--red' : status === 'late' ? 'tch-pill--amber' : 'tch-pill--green'
                        }`}
                      >
                        {status}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </>
        );
      })()}
    </div>
  );

  /* ------------------------------ doubts -------------------------------- */
  const doubtsScreen = (
    <div className="tch-stack">
      <div className="tch-card tch-card--tight flex items-center gap-2">
        <Search size={15} aria-hidden="true" className="text-tch-ink4" />
        <input
          type="search"
          value={doubtQuery}
          onChange={(event) => setDoubtQuery(event.target.value)}
          placeholder="Search student doubt or subject…"
          aria-label="Search doubts"
          className="min-w-0 flex-1 bg-transparent text-xs text-tch outline-none"
        />
      </div>

      {filteredDoubts.length === 0 ? (
        <p className="tch-empty">
          {doubts.length === 0 ? 'No open doubts — every thread is answered.' : 'No doubt matches that search.'}
        </p>
      ) : (
        filteredDoubts.map((doubt) => (
          <Button
            key={doubt.id}
            type="button"
            variant="secondary"
            className="tch-card tch-card--tap tch-card--pad block space-y-1"
            onClick={() => openDoubts(doubt.id)}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs font-bold">
                {doubt.studentName || 'Student'}
                {doubt.subject ? ` · ${doubt.subject}` : ''}
              </p>
              {doubt.lastMessageTime && (
                <span className="flex-none text-xs text-tch-ink4">{doubt.lastMessageTime}</span>
              )}
            </div>
            <p className="line-clamp-2 text-xs text-tch-ink3">
              {doubt.lastMessage || doubt.title || 'Open the thread to read the question.'}
            </p>
          </Button>
        ))
      )}
    </div>
  );

  /* -------------------------------- work -------------------------------- */
  const workScreen = (
    <div className="tch-stack">
      <div>
        <p className="tch-eyebrow">Faculty desk</p>
        <h2 className="tch-display text-[24px]">Everything else</h2>
        <p className="tch-note">Registers, marks and planning — the desk’s own screens.</p>
      </div>
      {WORK_SCREENS.map(({ key, label, blurb, icon: Icon }) => (
        <Button
          key={key}
          type="button"
          variant="secondary"
          className="tch-card tch-card--tap tch-card--pad flex w-full items-center gap-3 text-left"
          onClick={() => setScreen(key)}
        >
          <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-tch-green-tint text-tch-green">
            <Icon size={16} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-tch">{label}</span>
            <span className="block truncate text-xs text-tch-ink4">{blurb}</span>
          </span>
          <ChevronRight size={16} aria-hidden="true" className="flex-none text-tch-ink4" />
        </Button>
      ))}

      <p className="tch-eyebrow pt-2">School tools</p>
      {ROUTE_SCREENS.map(({ label, blurb, view, icon: Icon }) => (
        <Button
          key={view}
          type="button"
          variant="secondary"
          className="tch-card tch-card--tap tch-card--pad flex w-full items-center gap-3 text-left"
          onClick={() => openView(view)}
        >
          <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-tch-rust-tint text-tch-rust">
            <Icon size={16} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-tch">{label}</span>
            <span className="block truncate text-xs text-tch-ink4">{blurb}</span>
          </span>
          <ChevronRight size={16} aria-hidden="true" className="flex-none text-tch-ink4" />
        </Button>
      ))}
    </div>
  );

  const pushed: Record<string, React.ReactNode> = {
    attendance: <TeacherAttendance batches={batches} students={students} currentUser={currentUser} variant="page" />,
    gradebook: <TeacherGradebook batches={batches} students={students} tests={tests} attempts={attempts} />,
    performance: <TeacherPerformance batches={batches} students={students} tests={tests} attempts={attempts} />,
    plans: <TeacherPlans batches={batches} />,
    assignments: <TeacherAssignments batches={batches} students={students} />,
  };

  const screens: Record<Screen, React.ReactNode> = {
    desk,
    batches: batchesScreen,
    roster: rosterScreen,
    doubts: doubtsScreen,
    work: workScreen,
    attendance: pushed.attendance,
    gradebook: pushed.gradebook,
    performance: pushed.performance,
    plans: pushed.plans,
    assignments: pushed.assignments,
  };

  const titles: Record<Screen, string> = {
    desk: 'Faculty desk',
    batches: 'My batches',
    roster: rosterBatch?.name || 'Roster',
    doubts: `Chat & doubts${openCount ? ` (${openCount} open)` : ''}`,
    work: 'More',
    attendance: 'Attendance',
    gradebook: 'Gradebook',
    performance: 'Class performance',
    plans: 'Lesson plans',
    assignments: 'Assignments',
  };

  /** A pushed desk screen is not a bottom-bar section: it goes back to More. */
  const isPushed = WORK_SCREENS.some((entry) => entry.key === screen);

  return (
    <TeacherMobileShell
      title={titles[screen]}
      subtitle={screen === 'desk' ? institutionName || undefined : undefined}
      scopeLabel={screen === 'desk' || screen === 'batches' ? `All ${batches.length} batch${batches.length === 1 ? '' : 'es'}` : undefined}
      onScopeClick={() => setScreen('batches')}
      onBack={
        screen === 'roster'
          ? () => {
              setScreen('batches');
              setRosterBatch(null);
            }
          : isPushed
          ? () => setScreen('work')
          : undefined
      }
      items={NAV}
      activeKey={screen === 'roster' ? 'batches' : isPushed ? 'work' : screen}
      onNavigate={(key) => setScreen(key as Screen)}
      actions={
        <>
          <Button
            type="button"
            variant="ghost"
            className="tch-iconbtn"
            aria-label="Open doubt inbox"
            onClick={() => setScreen('doubts')}
          >
            <Bell size={16} aria-hidden="true" />
          </Button>
          <span
            className="grid h-8 w-8 flex-none place-items-center rounded-full text-xs font-bold text-white"
            style={{ background: 'var(--tch-rust)' }}
            aria-label={`Signed in as ${currentUser.name}`}
          >
            {initialsOf(currentUser.name)}
          </span>
        </>
      }
    >
      {screens[screen]}
    </TeacherMobileShell>
  );
}
