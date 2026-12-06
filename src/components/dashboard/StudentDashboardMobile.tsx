import { Button } from '../ui/Button';
import React, { useMemo, useState } from 'react';
import {
  ArrowRight, BarChart3, Bell, BookOpen, CalendarDays, Check, ChevronLeft,
  ChevronRight, Clock3, FileText, Flame, MessageCircle, Target,
} from 'lucide-react';
import { useApp, type AppView } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { usePreparation } from '../../context/PreparationContext';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import { revisionSchedule } from './RevisionSchedule';
import { ownSyllabusRecord, topicProgress, withOwnProgress } from '../../lib/syllabusProgress';
import { ownAttempts } from '../../lib/preparation';
import { currentStreakDays, localDayKey, todaysGoals } from '../../lib/dailyGoals';
import { createTestAudienceGate } from '../../lib/testListAudience';
import { examMatches } from '../../lib/pyqExamMatch';
import { subjectScope } from '../../lib/subjectScope';
import { isSchoolOnly, seesPYQ } from '../../lib/trackRules';
import { requestPyqOpen } from '../../lib/studyHandoff';
import { formatAppDate } from '../../lib/appDate';
import type { TestAttempt } from '../../types';

/**
 * Student dashboard — the supplied phone design.
 *
 * Source: `student/mobile/StudentDashboard.tsx` (Drive reference-designs).
 * Structure kept 1:1 with the mockup — greeting + streak pill, "Continue
 * learning" card with the syllabus ring, the 3-up stat row, upcoming test,
 * today's goals, and the 48-day activity heat map — but every number is bound to
 * the same state the desktop dashboard reads, so the two screens can never
 * disagree:
 *
 *   mockup                      → real binding
 *   ---------------------------   -----------------------------------------
 *   "Hi, Aarav"                 → currentUser.name (first word)
 *   "12d streak"                → currentStreakDays(dailyGoals)
 *   "Rotational Motion 68%"     → the weakest in-progress chapter + topicProgress
 *   Accuracy / PYQs / cards     → ownAttempts + practice events + flashcards
 *   "Upcoming Test"             → the same audience-gated test feed
 *   Today's Goals +/-           → toggleGoal(goal.id), identical labels
 *   "Study Activity" heat map   → study sessions (minutes per day)
 *
 * Rendered only on a phone (the wrapper's CSS hides it at >=768px), mounted by
 * `StudentDashboardOverview` after every hook has run, so the desktop path and
 * its data effects are untouched.
 */

const score = (attempt: TestAttempt) =>
  attempt.attemptedQuestions > 0 &&
  Number.isFinite(attempt.accuracy) &&
  attempt.accuracy >= 0 &&
  attempt.accuracy <= 100
    ? attempt.accuracy
    : null;

const weekDelta = (attempts: TestAttempt[]) => {
  const now = Date.now();
  const inWeek = (ms: number) => ms >= now - 7 * 86400000 && ms <= now;
  const scored = attempts
    .map((a) => ({ value: score(a), at: Date.parse(a.completedAt) }))
    .filter((a): a is { value: number; at: number } => a.value !== null && Number.isFinite(a.at));
  const latest = scored.filter((a) => inWeek(a.at));
  const earlier = scored.filter((a) => !inWeek(a.at));
  if (!latest.length || !earlier.length) return null;
  const avg = (list: { value: number }[]) => list.reduce((sum, a) => sum + a.value, 0) / list.length;
  return Math.round((avg(latest) - avg(earlier)) * 10) / 10;
};

export function StudentDashboardMobile() {
  const {
    currentUser, institution, currentExam, tests, testAttempts, syllabus,
    studentSyllabusRecords, dailyGoals, toggleGoal, setCurrentView, openParentChat,
    openChatWithTeacher, channels, setIsProfileModalOpen,
  } = useApp();
  const { flashcards, allSessions } = useStudy();
  const { events } = usePreparation();
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const isPyq = seesPYQ(currentUser);
  const schoolOnly = isSchoolOnly(currentUser);

  /* --- progress: the shared curriculum with MY ticks applied ------------- */
  const own = useMemo(() => {
    const exam = syllabus.filter((chapter) => {
      const tags = [...(chapter.exams || []), ...(chapter.targetExam ? [chapter.targetExam] : [])].filter(Boolean);
      return !tags.length || tags.some((tag) => examMatches(tag, currentExam));
    });
    const n = parseInt(String(currentUser.standardClass || '').replace(/\D/g, ''), 10);
    const inClass = n >= 1 && n <= 12
      ? exam.filter((ch) => !ch.standardClass || parseInt(ch.standardClass.replace(/\D/g, ''), 10) === n)
      : exam;
    const scoped = n >= 1 && n <= 12 && !inClass.length && n >= 11 ? exam : inClass;
    return withOwnProgress(scoped, ownSyllabusRecord(studentSyllabusRecords, currentUser));
  }, [syllabus, currentExam, currentUser, studentSyllabusRecords]);

  const scope = subjectScope(currentUser, institution, currentExam);
  const progress = topicProgress(own);
  const focus = useMemo(() => {
    const started = own
      .map((chapter) => ({ chapter, ...topicProgress([chapter]) }))
      .filter((row) => row.total > 0 && row.done > 0 && row.done < row.total);
    const pool = started.length ? started : own.map((chapter) => ({ chapter, ...topicProgress([chapter]) })).filter((row) => row.total > 0);
    return pool.sort((a, b) => a.percent - b.percent)[0] || null;
  }, [own]);

  /* --- tests, goals, reviews -------------------------------------------- */
  const attempts = useMemo(
    () => ownAttempts(testAttempts, currentUser.id)
      .filter((a) => Number.isFinite(Date.parse(a.completedAt)))
      .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt)),
    [testAttempts, currentUser.id],
  );
  const gate = createTestAudienceGate(currentUser, institution, attempts);
  const upcoming = tests
    .filter((test) => {
      const ownSchool = Boolean(currentUser.institutionId) && test.institutionId === currentUser.institutionId;
      const sameClass = Boolean(test.standardClass && currentUser.standardClass && test.standardClass === currentUser.standardClass);
      const inFeed = schoolOnly ? ownSchool || sameClass : examMatches(test.targetExam, currentExam) || ownSchool || sameClass;
      return (
        !test.id.startsWith('practice_') &&
        Boolean(test.scheduledAt) &&
        Number.isFinite(Date.parse(test.scheduledAt!)) &&
        Date.parse(test.scheduledAt!) >= Date.now() &&
        gate.canSit(test) &&
        inFeed
      );
    })
    .sort((a, b) => Date.parse(a.scheduledAt!) - Date.parse(b.scheduledAt!))[0];

  const ownGoals = dailyGoals.filter((goal) => goal.userId === currentUser.id);
  const goals = todaysGoals(ownGoals);
  const goalsDone = goals.filter((goal) => goal.isDone).length;
  const streak = currentStreakDays(ownGoals);

  const reviews = revisionSchedule(flashcards.filter((card) => card.userId === currentUser.id));
  const pyqsSolved = new Set(
    events.filter((event) => !schoolOnly && examMatches(event.exam, currentExam)).map((event) => event.questionId),
  ).size;

  const studyMinutes = useMemo(() => {
    const sampleIds = new Set(testAttempts.filter((a) => a.isSample).map((a) => `ss_${a.id}`));
    const minutes = new Map<string, number>();
    for (const session of allSessions) {
      if (session.userId !== currentUser.id || sampleIds.has(session.id)) continue;
      if (!Number.isFinite(session.minutes) || session.minutes <= 0) continue;
      minutes.set(session.day, (minutes.get(session.day) || 0) + session.minutes);
    }
    return minutes;
  }, [allSessions, currentUser.id, testAttempts]);
  const activeDays = useMemo(
    () => Array.from({ length: 48 }, (_, i) => {
      const day = new Date();
      day.setDate(day.getDate() - (47 - i));
      return (studyMinutes.get(localDayKey(day)) || 0) > 0;
    }).filter(Boolean).length,
    [studyMinutes],
  );

  const now = new Date();
  const heatEnd = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth()
    ? now
    : new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const heatDays = Array.from({ length: 48 }, (_, i) =>
    new Date(heatEnd.getFullYear(), heatEnd.getMonth(), heatEnd.getDate() - 47 + i));

  const nav = (view: AppView) => setCurrentView(view);
  const openPyq = (subject?: string) => {
    requestPyqOpen({ subject });
    nav('pyq');
  };
  const contact = async (kind: 'parent' | 'teacher') => {
    setBusy(true);
    setMessage('');
    try {
      const result = kind === 'parent'
        ? await openParentChat()
        : await openChatWithTeacher(
          channels.find((channel) => channel.type === 'student_teacher')?.subject || scope.subjects[0] || 'Physics',
        );
      setMessage(result.message === 'opened' ? 'Conversation opened.' : result.message);
    } catch {
      setMessage('Could not open chat. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const firstName = currentUser.name?.trim().split(/\s+/)[0] || '';
  const accuracy = attempts.find((a) => score(a) !== null);
  const delta = weekDelta(attempts);

  return (
    <StudentNavigationPortal title="Dashboard" active="dashboard" showExam={!schoolOnly}>
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          {/* Greeting + streak — design's "Hi, Aarav / 12d streak". */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-2xl font-extrabold leading-tight text-smp-ink">
                Hi{firstName ? `, ${firstName}` : ''}
              </h2>
              <p className="mt-0.5 text-xs text-smp-ink3">
                {[currentUser.standardClass, institution?.name || currentUser.institutionName]
                  .filter(Boolean)
                  .join(' · ') || 'Student'}
              </p>
            </div>
            <span className="smp-pill smp-pill--amber mt-1 shrink-0">
              <Flame size={13} className="fill-current" aria-hidden="true" />
              <span>{streak}d streak</span>
            </span>
          </div>

          {/* Continue learning — the one chapter that most needs a nudge. */}
          <section className="smp-card smp-card--pad" aria-label="Continue learning">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="smp-eyebrow text-smp-brand">Continue learning</p>
                <h3 className="mt-0.5 truncate text-lg font-bold text-smp-ink">
                  {focus ? focus.chapter.name : 'Start your first chapter'}
                </h3>
                <p className="mt-0.5 text-xs text-smp-ink3">
                  {focus
                    ? `${focus.chapter.subject}${focus.chapter.standardClass ? ` · ${focus.chapter.standardClass}` : ''} · ${focus.done} of ${focus.total} topics done`
                    : 'Pick a chapter from your syllabus to begin.'}
                </p>
              </div>
              <div
                className="smp-ring"
                style={{ ['--smp-ring-pct' as string]: progress.total ? progress.percent : 0 }}
                role="img"
                aria-label={`Syllabus ${progress.total ? `${progress.percent}%` : 'not started'}`}
              >
                <span>{progress.total ? `${progress.percent}%` : '—'}</span>
              </div>
            </div>
            <Button
              type="button"
              className="smp-btn smp-btn--primary smp-btn--block mt-3"
              onClick={() => nav(focus ? 'syllabus' : 'study')}
            >
              <ArrowRight size={16} aria-hidden="true" />
              <span>{focus ? 'Resume Chapter' : 'Start Studying'}</span>
            </Button>
          </section>

          {/* 3-up stats: accuracy / PYQs / due revision. */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="smp-card smp-card--tight">
              <p className="text-xs text-smp-ink3">Accuracy</p>
              <p className="mt-0.5 text-lg font-extrabold text-smp-ink">
                {accuracy ? `${Math.round(score(accuracy)!)}%` : '—'}
              </p>
              <p className={`mt-0.5 text-xs font-semibold ${delta === null ? 'text-smp-ink4' : delta >= 0 ? 'text-smp-emerald' : 'text-smp-amber'}`}>
                {delta === null ? 'No tests yet' : `${delta > 0 ? '+' : ''}${delta}% wk`}
              </p>
            </div>
            <div className="smp-card smp-card--tight">
              <p className="text-xs text-smp-ink3">{isPyq ? 'PYQs Solved' : 'Practice'}</p>
              <p className="mt-0.5 text-lg font-extrabold text-smp-ink">{isPyq ? pyqsSolved : '—'}</p>
              <p className="mt-0.5 text-xs font-semibold text-smp-brand">
                {isPyq ? 'Across this exam' : 'School track'}
              </p>
            </div>
            <div className="smp-card smp-card--tight">
              <p className="text-xs text-smp-ink3">Due Revise</p>
              <p className="mt-0.5 text-lg font-extrabold text-smp-ink">
                {reviews.length ? `${reviews.length} card${reviews.length === 1 ? '' : 's'}` : '0'}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-smp-violet">
                {reviews.some((review) => review.due) ? 'Today' : reviews.length ? 'Scheduled' : 'All clear'}
              </p>
            </div>
          </div>

          {/* Upcoming test. */}
          <section className="smp-card smp-card--tight" aria-label="Upcoming test">
            <div className="smp-card-head">
              <span className="text-xs font-bold text-smp-ink">Upcoming Test</span>
              {upcoming && (
                <span className="smp-pill smp-pill--brand">
                  {formatAppDate(upcoming.scheduledAt!)}
                </span>
              )}
            </div>
            {upcoming ? (
              <>
                <p className="mt-1 truncate text-sm font-bold text-smp-ink">{upcoming.title}</p>
                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-smp-ink3">
                  <span className="inline-flex items-center gap-1">
                    <Clock3 size={12} aria-hidden="true" />
                    {upcoming.durationMinutes} min · {upcoming.questions?.length || 0} Qs · {upcoming.totalMarks} marks
                  </span>
                  <Button data-glyph-cell=""
                    type="button"
                    className="inline-flex items-center font-bold text-smp-brand"
                    onClick={() => nav('test-series')}
                  >
                    View <ChevronRight size={13} aria-hidden="true" />
                  </Button>
                </div>
              </>
            ) : (
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <p className="text-xs text-smp-ink3">Nothing scheduled — browse the test series.</p>
                <Button type="button" className="smp-btn smp-btn--soft smp-btn--sm" onClick={() => nav('test-series')}>
                  View Tests
                </Button>
              </div>
            )}
          </section>

          {/* Today's goals — the mockup's +/- list, bound to toggleGoal. */}
          <section className="smp-card smp-card--tight" aria-label="Today's goals">
            <div className="smp-card-head">
              <h2>Today&apos;s Goals</h2>
              <span className={`smp-pill ${goals.length && goalsDone === goals.length ? 'smp-pill--emerald' : 'smp-pill--muted'}`}>
                {goalsDone} of {goals.length} done
              </span>
            </div>
            <div className="mt-1">
              {goals.length ? goals.slice(0, 5).map((goal) => (
                <Button data-glyph-cell=""
                  key={goal.id}
                  type="button"
                  className="smp-row w-full"
                  aria-label={`${goal.isDone ? 'Mark incomplete' : 'Mark complete'}: ${goal.title}`}
                  aria-pressed={goal.isDone}
                  onClick={() => toggleGoal(goal.id)}
                >
                  <span className="smp-check" data-checked={goal.isDone}>
                    {goal.isDone && <Check size={12} aria-hidden="true" />}
                  </span>
                  <span className="smp-row__main">
                    <strong className={goal.isDone ? 'line-through decoration-1 opacity-70' : ''}>{goal.title}</strong>
                    <small>{goal.completedCount}/{goal.targetCount} {goal.unit}</small>
                  </span>
                  <span className="smp-pill smp-pill--muted">{goal.category}</span>
                </Button>
              )) : (
                <p className="smp-empty">No goals for today. Add one from Daily Goals.</p>
              )}
            </div>
            <Button
              type="button"
              className="smp-btn smp-btn--outline smp-btn--block mt-2"
              onClick={() => nav('daily-goals')}
            >
              Manage goals
              <ArrowRight size={14} aria-hidden="true" />
            </Button>
          </section>

          {/* Study activity — 48 days, month-steppable like the mockup. */}
          <section className="smp-card smp-card--tight" aria-label="Study activity">
            <div className="smp-card-head">
              <h2>Study Activity · 48 Days</h2>
              <span className="text-xs font-bold text-smp-emerald">{activeDays} active days</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-smp-ink3">
              <Button type="button" className="smp-iconbtn" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
                <ChevronLeft size={15} aria-hidden="true" />
              </Button>
              <span className="font-semibold">
                {month.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
              </span>
              <Button
                type="button"
                className="smp-iconbtn"
                aria-label="Next month"
                disabled={month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth()}
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
              >
                <ChevronRight size={15} aria-hidden="true" />
              </Button>
            </div>
            <div
              className="mt-2 grid grid-cols-12 gap-1"
              aria-label="Daily study activity for the last 48 days"
            >
              {heatDays.map((day) => {
                const key = localDayKey(day);
                const minutes = studyMinutes.get(key) || 0;
                const level = minutes >= 120 ? 4 : minutes >= 45 ? 3 : minutes > 0 ? 2 : 1;
                return (
                  <i
                    key={key}
                    className="smp-heat"
                    data-level={level}
                    title={`${key}: ${minutes} study minutes`}
                    aria-label={`${key}: ${minutes} study minutes`}
                  />
                );
              })}
            </div>
            <div className="mt-2 flex items-center gap-3 text-xs text-smp-ink4">
              <span className="inline-flex items-center gap-1"><i className="smp-heat h-2.5 w-2.5" data-level="1" />None</span>
              <span className="inline-flex items-center gap-1"><i className="smp-heat h-2.5 w-2.5" data-level="2" />Low</span>
              <span className="inline-flex items-center gap-1"><i className="smp-heat h-2.5 w-2.5" data-level="3" />Good</span>
              <span className="inline-flex items-center gap-1"><i className="smp-heat h-2.5 w-2.5" data-level="4" />High</span>
            </div>
          </section>

          {/* Subjects + the two conversations a student actually needs. */}
          <section className="smp-card smp-card--tight" aria-label={isPyq ? 'PYQ practice' : 'Study'}>
            <h2 className="smp-section-title">{isPyq ? 'PYQ Practice' : 'Study'}</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {scope.subjects.slice(0, 6).map((subject) => (
                <Button
                  key={subject}
                  type="button"
                  className="smp-btn smp-btn--soft smp-btn--sm"
                  onClick={() => (isPyq ? openPyq(subject) : nav('study'))}
                >
                  {subject}
                </Button>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button data-glyph-cell=""
                type="button"
                className="smp-card smp-card--tight smp-card--tap"
                disabled={busy}
                onClick={() => void contact('parent')}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-smp-ink">
                  <MessageCircle size={15} aria-hidden="true" /> Parent
                </span>
                <span className="mt-0.5 block text-xs text-smp-ink3">Stay connected</span>
              </Button>
              <Button data-glyph-cell=""
                type="button"
                className="smp-card smp-card--tight smp-card--tap"
                disabled={busy}
                onClick={() => void contact('teacher')}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-smp-ink">
                  <MessageCircle size={15} aria-hidden="true" /> Teacher
                </span>
                <span className="mt-0.5 block text-xs text-smp-ink3">Clear doubts</span>
              </Button>
            </div>
            {message && <p role="status" className="mt-2 smp-note">{message}</p>}
          </section>

          {/* Notification settings / profile shortcuts (the design's bell and
              avatar open these too, but a reachable row is kinder). */}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" className="smp-btn smp-btn--outline" onClick={() => nav('analytics')}>
              <BarChart3 size={15} aria-hidden="true" /> Analytics
            </Button>
            <Button type="button" className="smp-btn smp-btn--outline" onClick={() => setIsProfileModalOpen(true)}>
              <Bell size={15} aria-hidden="true" /> Alerts
            </Button>
          </div>

          {/* Small print of what the numbers on this screen mean, so a zero is
              never mistaken for a broken feature. */}
          {!reviews.length && !attempts.length && (
            <p className="smp-note flex items-start gap-1.5">
              <FileText size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
              Attempt a test, solve a PYQ or tick a topic and this page fills up with your own
              numbers — nothing here is sample data.
            </p>
          )}
          {!goals.length && (
            <p className="smp-note flex items-start gap-1.5">
              <Target size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
              Daily goals are personal targets you set; the streak counts days with at least one
              completed goal.
            </p>
          )}
          {schoolOnly && (
            <p className="smp-note flex items-start gap-1.5">
              <CalendarDays size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
              You are on the school track: PYQ Explorer stays hidden and your tests come from your
              school.
            </p>
          )}
          <p className="smp-note flex items-start gap-1.5">
            <BookOpen size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
            {progress.total
              ? `${progress.done} of ${progress.total} topics ticked across ${scope.subjects.length} subjects.`
              : 'Your syllabus appears here once chapters are published for your class.'}
          </p>
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default StudentDashboardMobile;
