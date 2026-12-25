import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CalendarDays,
  ChartNoAxesColumn,
  CheckCircle2,
  ClipboardList,
  Clock,
  MapPin,
  Paperclip,
  RefreshCw,
  UserRound,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';
import { fetchLearnerClassroom } from '../../services/learnerClassroomService';
import {
  clockLabel,
  daysUntil,
  nextClass,
  shortDate,
  slotsForDay,
  summarizeAttendance,
  summarizeWork,
  weekdayIndex,
  workItems,
  type LearnerCampusPayload,
  type LearnerWorkItem,
} from '../../lib/learnerCampus';
import { LearnerSubmitSheet } from './LearnerSubmitSheet';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MOBILE_TONES, MobileButton, MobileCard } from '../mobile/MobileLayout';

/**
 * "Meri class" — attendance + today's timetable + homework, on the dashboard.
 *
 * WHY A CARD AND NOT A TAB
 * ------------------------
 * A school's two daily questions are "was my child in class?" and "what is
 * tomorrow's first period?". A new tab buries both behind a decision the
 * student should not have to make; the dashboard is where they already are.
 *
 * A learner who is not in a school batch gets a one-line explanation and the
 * one action that helps, NOT a blank space: attendance, timetable and homework
 * all live behind a batch, and silently rendering nothing is how this feature
 * was reported as missing ("attendance mere profile me dikh nahi raha"). A
 * PARENT with no linked child is the one case that stays silent — the linking
 * card on that page already owns that conversation.
 *
 * A parent sees the identical numbers (`childId` pins the request) with the
 * submit actions removed: they are told what was handed in, not asked to do it.
 */
export const LearnerCampusCard: React.FC<{ childId?: string }> = ({ childId }) => {
  const { currentUser, setCurrentView } = useApp();
  const parent = currentUser?.role === 'parent';

  const [data, setData] = useState<LearnerCampusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nonce, setNonce] = useState(0);
  const [sheet, setSheet] = useState<LearnerWorkItem | null>(null);
  const [flash, setFlash] = useState('');
  const isMobile = useIsMobileViewport();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchLearnerClassroom(
      currentUser as unknown as Record<string, unknown>,
      parent ? childId : undefined,
    )
      .then((result) => {
        if (cancelled) return;
        if (!result.ok || !result.data) {
          // "Not linked" is a normal state on the parent side, not a failure —
          // the linking card lower on the page owns that conversation.
          setData(null);
          setError(result.code === 'CHILD_NOT_LINKED' || result.code === 'NO_CHILD' ? '' : result.message || '');
          return;
        }
        setData(result.data);
      })
      .catch(() => {
        if (!cancelled) setError('Class details load nahi hue. Connection check karein.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentUser, childId, parent, nonce]);

  const reload = useCallback(() => setNonce((value) => value + 1), []);

  const view = useMemo(() => {
    if (!data) return null;
    const attendance = summarizeAttendance(data.attendance);
    const today = weekdayIndex();
    const todays = slotsForDay(data.timetable, today);
    const upcoming = nextClass(data.timetable);
    const items = workItems({
      assignments: data.assignments,
      marks: data.marks,
      submissions: data.submissions,
    });
    const work = summarizeWork(items);
    const open = items
      .filter((item) => item.state !== 'graded')
      .sort((a, b) => {
        const rank = (state: string) => (state === 'overdue' ? 0 : state === 'pending' ? 1 : 2);
        return rank(a.state) - rank(b.state);
      })
      .slice(0, 3);
    return { attendance, todays, upcoming, items, work, open };
  }, [data]);

  if (loading && !data) {
    return (
      <div className="rounded-2xl bg-slate-900 p-4 shadow-sm" aria-busy="true">
        <div className="h-4 w-32 animate-pulse rounded bg-slate-800" />
        <div className="mt-3 h-20 animate-pulse rounded-xl bg-slate-800/60" />
      </div>
    );
  }

  // A PARENT with no linked child needs no card: the linking card further down
  // this page already explains how to connect one, and two competing messages
  // would be worse than one.
  if (parent && (!data || !data.batch || !view)) return null;

  /**
   * A STUDENT with no campus batch used to get `return null` too — and that is
   * why the whole classroom feature looked missing in the app: attendance,
   * timetable and homework are all behind a batch, so a student who is not in
   * one (self-study account, or a school that has not allotted a batch yet) saw
   * *nothing at all* and had no way to learn why. Silence is not an empty
   * state; it is an unexplained absence. The card now says which of the three
   * situations it is and offers the one action that helps.
   */
  if (!data || !data.batch || !view) {
    const body = error
      ? error
      : data
        ? data.campus
          ? 'Aapka school mil gaya, par aap abhi kisi batch me nahi ho. Office se batch allot karwao — uske baad register, timetable aur homework yahan dikhenge.'
          : 'Aap abhi kisi school se linked nahi ho. School join karne par attendance, timetable aur homework yahin dikhega.'
        : 'School ki class details load nahi hui. Ek baar refresh karein.';
    if (isMobile && !parent) {
      return (
        <MobileCard tone="student" className="space-y-2">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Building2 className="h-4 w-4 text-sky-600 dark:text-[#3b82f6]" aria-hidden="true" />
            Campus Card
          </h2>
          <p className={`break-words sc-text-11 ${MOBILE_TONES.student.muted}`}>{body}</p>
          <div className="flex gap-2">
            {error ? <MobileButton tone="student" variant="ghost" onClick={reload}>Refresh</MobileButton> : null}
            <MobileButton tone="student" variant="soft" onClick={() => (typeof setCurrentView === 'function' ? setCurrentView('institutes') : undefined)}>Explore Institutes</MobileButton>
          </div>
        </MobileCard>
      );
    }
    return (
      <section className="rounded-2xl bg-slate-900 p-4 shadow-sm" aria-labelledby="learner-class-notice">
        <h2 id="learner-class-notice" className="flex items-center gap-2 text-sm font-bold text-white">
          <CalendarDays className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          Meri class
        </h2>
        <p className="mt-1.5 break-words text-xs leading-relaxed text-slate-400">{body}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {error ? (
            <Button variant="ghost" size="sm" onClick={reload}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => (typeof setCurrentView === 'function' ? setCurrentView('institutes') : undefined)}
          >
            Explore Institutes
          </Button>
        </div>
      </section>
    );
  }

  const { attendance, todays, upcoming, items, work, open } = view;
  const percent = attendance.percentage;
  const ringTone =
    percent === null ? '#64748b' : percent >= 85 ? '#34d399' : percent >= 70 ? '#fbbf24' : '#fb7185';
  const subject = data.student.name || 'Student';

  const flashNote = flash && (
        <p role="status" className="mb-3 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-xs text-emerald-200">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          {flash}
        </p>
      );

  const record = (
    <>
      {/* ---------------------------------------------------------------- */}
      {/* Attendance                                                        */}
      {/* ---------------------------------------------------------------- */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
        <div className="flex items-center gap-4">
          <div className="relative h-16 w-16 shrink-0">
            <svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90" aria-hidden="true">
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="#1e293b" strokeWidth="4" />
              <circle
                cx="18"
                cy="18"
                r="15.5"
                fill="none"
                stroke={ringTone}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={`${((percent ?? 0) / 100) * 97.4} 97.4`}
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-sm font-black text-white">
              {percent === null ? '—' : `${percent}%`}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-300">
              {attendance.marked === 0
                ? 'Abhi tak register nahi bhara'
                : `${attendance.marked} din me se ${attendance.present + attendance.late} present`}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <span className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-200">
                Present {attendance.present}
              </span>
              <span className="rounded-md border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 text-xs font-semibold text-rose-200">
                Absent {attendance.absent}
              </span>
              <span className="rounded-md border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-200">
                Late {attendance.late}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              {attendance.recentPercentage !== null
                ? `Last 30 marked days: ${attendance.recentPercentage}%`
                : 'Average nikalne ke liye aur din chahiye'}
              {attendance.lastMarkedOn ? ` · last ${shortDate(attendance.lastMarkedOn)}` : ''}
            </p>
          </div>
        </div>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Today's timetable                                                 */}
      {/* ---------------------------------------------------------------- */}
      <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/40 p-3">
        <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-300">
          <Clock className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
          {todays.length ? 'Aaj ke periods' : 'Agli class'}
        </p>
        {todays.length > 0 ? (
          <ul className="space-y-1.5">
            {todays.slice(0, 4).map((slot) => (
              <li key={slot.id || `${slot.dayOfWeek}-${slot.periodNo}`} className="flex items-start gap-2 text-xs">
                <span className="w-14 shrink-0 font-mono text-slate-400">
                  {clockLabel(slot.startTime) || `P${slot.periodNo}`}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-semibold text-white">{slot.subject || 'Period'}</span>
                  <span className="block break-words text-slate-400">
                    {[slot.teacherName, slot.room].filter(Boolean).join(' · ') || `Period ${slot.periodNo}`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : upcoming ? (
          <p className="flex items-start gap-2 text-xs text-slate-300">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
            <span className="min-w-0 break-words">
              <strong className="font-semibold text-white">{upcoming.slot.subject || 'Class'}</strong>
              {' · '}
              {upcoming.inDays === 0 ? 'aaj' : upcoming.inDays === 1 ? 'kal' : `in ${upcoming.inDays} din`}
              {clockLabel(upcoming.slot.startTime) ? `, ${clockLabel(upcoming.slot.startTime)}` : ''}
              {upcoming.slot.room ? ` · ${upcoming.slot.room}` : ''}
            </span>
          </p>
        ) : (
          <p className="text-xs text-slate-400">
            School ne timetable set nahi kiya. Office se periods ka time pooch lo.
          </p>
        )}
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Homework                                                          */}
      {/* ---------------------------------------------------------------- */}
      <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/40 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-300">
            <ClipboardList className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            Homework
          </p>
          {work.total > 0 && (
            <span className="flex items-center gap-1 text-xs text-slate-400">
              <ChartNoAxesColumn className="h-3.5 w-3.5" aria-hidden="true" />
              {work.submitted}/{work.total} jama
              {work.overdue > 0 ? ` · ${work.overdue} late` : ''}
            </span>
          )}
        </div>

        {work.total === 0 ? (
          <p className="text-xs text-slate-400">Abhi koi homework set nahi hua.</p>
        ) : open.length === 0 ? (
          <p className="flex items-center gap-2 text-xs text-emerald-200">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Sab jama ho gaya. Shabaash!
          </p>
        ) : (
          <ul className="space-y-2">
            {open.map((item) => {
              const due = daysUntil(item.assignment.dueDate);
              const tone =
                item.state === 'overdue'
                  ? 'border-rose-500/25 bg-rose-500/10 text-rose-200'
                  : item.state === 'submitted'
                    ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
                    : 'border-slate-700 bg-slate-800/60 text-slate-300';
              return (
                <li key={item.assignment.id} className="rounded-lg border border-slate-800 p-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words text-xs font-semibold text-white">{item.assignment.title}</p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {item.assignment.subject}
                        {item.assignment.dueDate
                          ? ` · due ${shortDate(item.assignment.dueDate)}${
                              item.state === 'overdue'
                                ? ' (nikal gaya)'
                                : due === 0
                                  ? ' (aaj)'
                                  : due !== null && due > 0
                                    ? ` (${due} din)`
                                    : ''
                            }`
                          : ''}
                      </p>
                      {item.submission?.fileName && (
                        <p className="mt-1 flex items-center gap-1 break-all text-xs text-slate-400">
                          <Paperclip className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {item.submission.fileName}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${tone}`}>
                        {item.state === 'overdue'
                          ? 'Late'
                          : item.state === 'submitted'
                            ? 'Jama'
                            : 'Pending'}
                      </span>
                      {!parent && (
                        <Button variant="secondary" size="sm" onClick={() => setSheet(item)}>
                          {item.submission ? 'Update' : 'Submit'}
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {work.graded > 0 && (
          <div className="mt-2 border-t border-slate-800 pt-2">
            <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-400">Marks mile</p>
            <ul className="space-y-1">
              {items
                .filter((item) => item.state === 'graded')
                .slice(0, 2)
                .map((item) => {
                  const total = item.assignment.criteria.reduce<number>((sum, criterion) => {
                    const max = Number((criterion as { maxMarks?: unknown })?.maxMarks);
                    return sum + (Number.isFinite(max) ? max : 0);
                  }, 0);
                  return (
                    <li key={item.assignment.id} className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs">
                      <span className="min-w-0 break-words text-slate-300">{item.assignment.title}</span>
                      <span className="shrink-0 font-semibold text-emerald-200">
                        {item.mark?.marks === null || item.mark?.marks === undefined
                          ? 'Graded'
                          : `${item.mark.marks}${total > 0 ? `/${total}` : ''}`}
                      </span>
                      {item.mark?.feedback ? (
                        <span className="w-full break-words text-slate-400">{item.mark.feedback}</span>
                      ) : null}
                    </li>
                  );
                })}
            </ul>
          </div>
        )}

        {parent && work.total > 0 && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
            <UserRound className="h-3 w-3" aria-hidden="true" />
            Submission {subject} hi kar sakta hai — yahan aapko status dikhta hai.
          </p>
        )}
      </div>

      {(data.missing?.length || 0) > 0 && (
        <p className="mt-3 text-xs text-slate-500">
          School ke kuch records abhi update ho rahe hain — jo dikh raha hai wahi abhi saved hai.
        </p>
      )}
    </>
  );

  const submitSheet = sheet && (
        <LearnerSubmitSheet
          item={sheet}
          onClose={() => setSheet(null)}
          onDone={(outcome) => {
            setSheet(null);
            setFlash(
              outcome === 'withdrawn'
                ? 'Submission hata di gayi — abhi ye homework pending hai.'
                : 'Kaam jama ho gaya. Teacher ko dikh jayega.',
            );
            reload();
          }}
        />
      );

  if (isMobile && !parent) {
    const t = MOBILE_TONES.student;
    const slot = upcoming?.slot;
    const when = !upcoming
      ? 'NEXT CLASS'
      : `${upcoming.inDays === 0 ? 'NEXT' : upcoming.inDays === 1 ? 'TOMORROW' : `IN ${upcoming.inDays} DAYS`}${
          clockLabel(upcoming.slot.startTime) ? ` · ${clockLabel(upcoming.slot.startTime)}` : ''
        }`;
    const task = open[0];
    const taskTone =
      task?.state === 'overdue' ? 'text-rose-600 dark:text-rose-400'
      : task?.state === 'submitted' || !task ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-amber-600 dark:text-amber-400';
    return (
      <section className={`p-3.5 ${t.card}`} aria-labelledby="learner-class-heading">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Building2 className={`h-4 w-4 shrink-0 ${t.accent}`} aria-hidden="true" />
            <h2 id="learner-class-heading" className="truncate text-sm font-semibold">
              Campus Card{data.batch.name ? ` · ${data.batch.name}` : ''}
            </h2>
          </div>
          <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 sc-text-10 text-emerald-700 dark:text-emerald-400">
            {percent === null ? 'No attendance yet' : `${percent}% Attendance`}
          </span>
        </div>
        {flashNote}
        <div className="grid grid-cols-2 gap-2">
          <div className={`min-w-0 p-2.5 ${t.cardSoft}`}>
            <div className={`sc-text-10 font-semibold ${t.accent}`}>{when}</div>
            <div className="mt-0.5 truncate text-xs font-medium">{slot?.subject || 'Timetable not set'}</div>
            <div className={`truncate sc-text-11 ${t.muted}`}>{slot?.room || slot?.teacherName || data.campus?.name || 'School'}</div>
          </div>
          <Button
            variant="ghost"
            disabled={!task}
            onClick={() => task && setSheet(task)}
            className={`block h-auto min-h-0 min-w-0 p-2.5 text-left disabled:opacity-100 ${t.cardSoft}`}
          >
            <span className={`block sc-text-10 font-semibold ${taskTone}`}>
              {!task
                ? 'HOMEWORK'
                : task.state === 'submitted'
                  ? 'SUBMITTED ✓'
                  : `${task.state === 'overdue' ? 'LATE' : 'DUE'}${task.assignment.dueDate ? ` · ${shortDate(task.assignment.dueDate)}` : ''} · SUBMIT`}
            </span>
            <span className="mt-0.5 block truncate text-xs font-medium">
              {task ? task.assignment.title : work.total ? 'All handed in' : 'Nothing set yet'}
            </span>
            <span className={`block truncate sc-text-11 ${t.muted}`}>
              {task ? task.assignment.subject : `${work.submitted}/${work.total} submitted`}
            </span>
          </Button>
        </div>
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className={`mt-1.5 w-full !min-h-0 !py-1 sc-text-11 font-medium ${t.accent}`}
        >
          {expanded ? 'Hide class record' : 'Class record, periods and homework →'}
        </Button>
        {expanded && <div className="mt-2">{record}</div>}
        {submitSheet}
      </section>
    );
  }

  return (
    <section className="rounded-2xl bg-slate-900 p-4 shadow-sm" aria-labelledby="learner-class-heading">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 id="learner-class-heading" className="flex items-center gap-2 text-sm font-bold text-white">
            <CalendarDays className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            {parent ? `${subject} ki class` : 'Meri class'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {data.campus?.name || 'School'}
            {data.batch.name ? ` · ${data.batch.name}` : ''}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={reload} aria-label="Refresh class details">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {flashNote}

      {record}

      {submitSheet}
    </section>
  );
};

export default LearnerCampusCard;
