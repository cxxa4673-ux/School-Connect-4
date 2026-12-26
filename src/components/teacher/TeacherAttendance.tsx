import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobilePageHead, MobileColumns, MobileMiniStat, MobileInput, MobileSelect, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import React from 'react';
import { AbsentAlertCard } from './AbsentAlertCard';
import { MessageActions } from '../mobile/MessageActions';
import { absenceMessage } from '../../lib/parentMessages';
import { FamilyDesk, useDesk } from '../family/FamilyUi';
import { useGuardianPhones } from '../family/GuardianContacts';
import { fetchFamilyRequests } from '../../services/campusFamilyService';
import { leaveCovers, studentKey } from '../../lib/campusFamily';
import { CalendarCheck, Check } from 'lucide-react';
import type { Batch, EnrolledStudent, UserProfile } from '../../types';
import { useOptionalApp } from '../../context/AppContext';
import {
  readTeacherRecords,
  writeTeacherRecords,
  todayKey,
  type AttendanceStatus,
} from '../../lib/teacherRecords';
import { teacherInitials } from './TeacherPortalShell';
import {
  fetchClassroom,
  isOfflineOnly,
  saveAttendanceDay,
  toLocalAttendance,
} from '../../services/teacherClassroomService';

interface TeacherAttendanceProps {
  batches: Batch[];
  students: EnrolledStudent[];
  /**
   * The dashboard already holds the signed-in teacher, so it passes it down;
   * the Attendance tab relies on the app context. Either way the register is
   * scoped to one real account — there is no anonymous register.
   */
  currentUser?: UserProfile;
  /**
   * `page` is the Attendance tab: batch + date pickers in the card head.
   * `card` is the dashboard's quick register — the template's card, marking
   * the first batch for today, with no extra chrome in the head.
   */
  variant?: 'page' | 'card';
}

const STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: 'Present',
  absent: 'Absent',
  late: 'Late',
};

/** Phone register colours: the figure, and the pressed P / A / L button. */
const STATUS_TEXT: Record<AttendanceStatus, string> = {
  present: 'text-emerald-700 dark:text-emerald-400',
  absent: 'text-rose-700 dark:text-rose-400',
  late: 'text-amber-700 dark:text-amber-400',
};
const STATUS_ON: Record<AttendanceStatus, string> = {
  present: '!border-emerald-700 !bg-emerald-700 !text-[#ffffff]',
  absent: '!border-rose-700 !bg-rose-700 !text-[#ffffff]',
  late: '!border-amber-700 !bg-amber-700 !text-[#ffffff]',
};

/** "Bethany Carter" → "Bethany C." — the template's compact register name. */
const registerName = (name: string): string => {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name.trim();
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
};

/** A stable cream-palette avatar tone per student, so the grid keeps its colour. */
const avatarTone = (name: string): number =>
  [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 6;

const next = (status: AttendanceStatus | undefined): AttendanceStatus => {
  if (!status) return 'present';
  if (status === 'present') return 'absent';
  if (status === 'absent') return 'late';
  return 'present';
};

const TeacherAttendance: React.FC<TeacherAttendanceProps> = ({
  batches,
  students,
  currentUser: givenUser,
  variant = 'page',
}) => {
  const app = useOptionalApp();
  const currentUser = givenUser ?? app?.currentUser ?? null;
  const userId = currentUser?.id ?? '';
  const [records, setRecords] = React.useState(() => (userId ? readTeacherRecords(userId) : { attendance: {}, assignments: [], plans: [] }));
  const [batchId, setBatchId] = React.useState(batches[0]?.id || '');
  const [date, setDate] = React.useState(() => todayKey());
  const [draft, setDraft] = React.useState<Record<string, AttendanceStatus>>({});
  const [msg, setMsg] = React.useState<string | null>(null);
  const [msgTone, setMsgTone] = React.useState<'ok' | 'warn'>('ok');
  const [dirty, setDirty] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  /** Phone roster search. */
  const [nameQuery, setNameQuery] = React.useState('');
  /** Single dismiss timer for `msg`; a fresh save must not be cleared early. */
  const msgTimer = React.useRef<number | null>(null);
  /** 'account' = server copy exists, 'local' = this device only. */
  const [storage, setStorage] = React.useState<'checking' | 'account' | 'local'>('checking');
  const isMobileViewport = useIsMobileViewport();
  const [statusFilter, setStatusFilter] = React.useState<'all' | AttendanceStatus>('all');
  const profile = React.useMemo(
    () => ({
      id: userId,
      email: currentUser?.email ?? '',
      role: currentUser?.role ?? 'teacher',
      schoolConnectId: currentUser?.schoolConnectId,
    }),
    [userId, currentUser?.email, currentUser?.role, currentUser?.schoolConnectId],
  );

  // Pull the shared copy once; server rows win over stale local ones, while
  // days recorded offline are kept so nothing is lost by syncing.
  React.useEffect(() => {
    if (!userId) return;
    let active = true;
    (async () => {
      let result: Awaited<ReturnType<typeof fetchClassroom>>;
      try {
        result = await fetchClassroom(profile);
      } catch {
        // Already running inside a void'ed IIFE: a throw was an unhandled
        // rejection, and the register silently kept the on-device copy.
        if (active) setStorage('local');
        return;
      }
      if (!active) return;
      if (!result.ok || !result.data) {
        setStorage(isOfflineOnly(result.code) ? 'local' : 'local');
        return;
      }
      const shared = toLocalAttendance(result.data);
      setRecords((prev) => {
        const merged: typeof prev = {
          ...prev,
          attendance: { ...prev.attendance },
        };
        for (const [batchId, days] of Object.entries(shared)) {
          merged.attendance[batchId] = { ...(prev.attendance[batchId] || {}), ...days };
        }
        writeTeacherRecords(userId, merged);
        return merged;
      });
      setStorage('account');
    })();
    return () => {
      active = false;
    };
  }, [userId, profile]);

  /* The dashboard card is the template's one-lesson register: it marks the
     first batch that actually has a roster, because an empty first batch would
     render an empty card. The page keeps the teacher's own batch picker. */
  const batch =
    variant === 'card'
      ? batches.find((item) =>
          students.some((student) => student.batchId === item.id),
        ) || batches[0]
      : batches.find((item) => item.id === batchId) || batches[0];
  const roster = React.useMemo(
    () =>
      batch
        ? students
            .filter((student) => student.batchId === batch.id)
            .sort((a, b) => a.studentName.localeCompare(b.studentName))
        : [],
    [batch, students],
  );

  // Loading a different batch/date shows what that register already holds.
  React.useEffect(() => {
    const saved = records.attendance[batch?.id || '']?.[date] || {};
    setDraft({ ...saved });
    setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batch?.id, date]);

  // Only the full page asks: the dashboard card is one of several on its screen.
  const phones = useGuardianPhones(variant === 'page');
  const requests = useDesk((who) => fetchFamilyRequests(who), 'requests', variant === 'page');
  const onLeave = new Map(
    (requests.data?.leaveNotes || [])
      .filter((leave) => leaveCovers(leave, date))
      .map((leave) => [studentKey(leave.studentId), leave.status === 'approved' ? 'On leave' : 'Leave asked']),
  );
  const absentCard = !dirty && !saving && batch && roster.some((student) => draft[student.studentId] === 'absent') && (
    <AbsentAlertCard batchName={batch.name} date={date} phones={phones} students={roster.filter((student) => draft[student.studentId] === 'absent')} />
  );

  const marked = roster.filter((student) => draft[student.studentId]);
  const shownRoster = roster.filter((student) =>
    student.studentName.toLowerCase().includes(nameQuery.trim().toLowerCase()),
  );
  const counts = {
    present: marked.filter((student) => draft[student.studentId] === 'present').length,
    absent: marked.filter((student) => draft[student.studentId] === 'absent').length,
    late: marked.filter((student) => draft[student.studentId] === 'late').length,
  };

  const setStatus = (studentId: string, status: AttendanceStatus) => {
    setDraft((prev) => ({ ...prev, [studentId]: status }));
    setDirty(true);
  };

  const markAll = (status: AttendanceStatus) => {
    const nextDraft: Record<string, AttendanceStatus> = { ...draft };
    roster.forEach((student) => {
      nextDraft[student.studentId] = status;
    });
    setDraft(nextDraft);
    setDirty(true);
  };

  const save = async () => {
    if (!batch) return;
    const nextRecords = {
      ...records,
      attendance: {
        ...records.attendance,
        [batch.id]: {
          ...(records.attendance[batch.id] || {}),
          [date]: draft,
        },
      },
    };
    // Local write first: a failed request must never lose the register.
    setRecords(nextRecords);
    if (userId) writeTeacherRecords(userId, nextRecords);
    setDirty(false);
    setSaving(true);

    const entries = Object.entries(draft).map(([studentId, status]) => ({ studentId, status }));
    let result: Awaited<ReturnType<typeof saveAttendanceDay>>;
    try {
      result = await saveAttendanceDay(batch.id, date, entries, profile);
    } catch {
      // The register is already stored on this device above; a throw here used
      // to leave the Save button stuck on "Saving…" with the teacher unable to
      // retry, and no indication that the server copy is the one missing.
      setStorage('local');
      setMsgTone('warn');
      setMsg('Saved on this device only — the server copy could not be reached. Retry to sync.');
      return;
    } finally {
      setSaving(false);
    }

    if (result.ok) {
      setStorage('account');
      setMsgTone('ok');
      setMsg(`Register saved to your account — ${batch.name} · ${date}`);
    } else if (isOfflineOnly(result.code)) {
      setStorage('local');
      setMsgTone('warn');
      setMsg(`Saved on this device only — ${batch.name} · ${date}. ${result.message || ''}`.trim());
    } else {
      setStorage('local');
      setMsgTone('warn');
      setMsg(result.message || 'The server rejected this register. Your local copy is safe.');
    }
    // One dismiss timer: the previous save's timeout used to clear this message.
    if (msgTimer.current) window.clearTimeout(msgTimer.current);
    msgTimer.current = window.setTimeout(() => setMsg(null), 5000) as unknown as number;
  };

  const scheduleTime = String(batch?.schedule || '').match(
    /\b(\d{1,2}:\d{2}\s?(?:AM|PM))\b/i,
  )?.[1];
  const eyebrow = [
    'Quick attendance',
    scheduleTime,
    batch?.standardClass,
  ]
    .filter(Boolean)
    .join(' · ');

  /**
   * THE PANELS BESIDE THE REGISTER.
   *
   * The page is one card tall, so on a laptop the register ended halfway up the
   * window and the rest of the tab was empty paper. The Registrar template
   * answers that with two small panels — the week's attendance and the children
   * who need a conversation — and both are already in `records`, so nothing new
   * is fetched and nothing is invented: a day with no register reads "—".
   */
  const batchLog = records.attendance[batch?.id || ''] || {};
  const week = React.useMemo(() => {
    const base = new Date(`${todayKey()}T00:00:00`);
    const rows: Array<{ key: string; label: string; pct: number | null; isToday: boolean }> = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const day = new Date(base);
      day.setDate(base.getDate() - offset);
      const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(
        day.getDate(),
      ).padStart(2, '0')}`;
      const log = batchLog[key] || {};
      const statuses = Object.values(log);
      const present = statuses.filter((value) => value === 'present' || value === 'late').length;
      rows.push({
        key,
        label: day.toLocaleDateString('en-GB', { weekday: 'short' }),
        pct: statuses.length ? Math.round((present / statuses.length) * 100) : null,
        isToday: key === todayKey(),
      });
    }
    return rows;
    // `todayKey()` is a pure read of the clock; `batchLog` is the real input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchLog]);

  /**
   * THE MISSED-CLASSES ALERT — every student whose recorded month sits below
   * 75%, with the classes they actually missed.
   *
   * A bare absence count ("3 absents") hid the number a parent conversation
   * starts from: the percentage. The design's alert card reads "71% monthly ·
   * 4 classes missed" with an "Alert Parent" action per student, so the alert
   * now computes the real month per student — present and late both count as
   * attended — keeps anyone under 75% (or with two or more recent absents)
   * and hands each row a ready parent message.
   */
  const followUp = React.useMemo(() => {
    const tally = new Map<string, { marked: number; attended: number; absent: number }>();
    for (const log of Object.values(batchLog)) {
      for (const [studentId, status] of Object.entries(log)) {
        const row = tally.get(studentId) || { marked: 0, attended: 0, absent: 0 };
        row.marked += 1;
        if (status === 'present' || status === 'late') row.attended += 1;
        if (status === 'absent') row.absent += 1;
        tally.set(studentId, row);
      }
    }
    return [...tally.entries()]
      .map(([studentId, row]) => ({
        studentId,
        monthly: row.marked ? Math.round((row.attended / row.marked) * 100) : 100,
        missed: row.absent,
        marked: row.marked,
      }))
      .filter((row) => (row.marked >= 3 && row.monthly < 75) || row.missed >= 2)
      .sort((a, b) => a.monthly - b.monthly || b.missed - a.missed)
      .slice(0, 6)
      .map((row) => {
        const student = students.find((item) => item.studentId === row.studentId);
        return {
          ...row,
          name: student?.studentName || row.studentId,
        };
      });
  }, [batchLog, students]);

  // No account, no register: writing attendance under an empty id would be
  // exactly the kind of phantom record this screen avoids.
  if (!currentUser) return null;

  if (batches.length === 0) {
    return (
      <section className="card-desk h-100" aria-labelledby="attendance-title">
        <header className="card-desk-head">
          <div>
            <p className="card-eyebrow">Quick attendance</p>
            <h2 id="attendance-title" className="card-title">
              Attendance
            </h2>
          </div>
        </header>
        <p className="empty-note">
          The register opens once a batch is assigned to you. There is no batch to mark yet.
        </p>
      </section>
    );
  }

  const register = (
    <section className="card-desk h-100" aria-labelledby="attendance-title">
      <header className="card-desk-head register-head">
        <div>
          <p className="card-eyebrow">{eyebrow}</p>
          <h2 id="attendance-title" className="card-title">
            {batch?.name} register
          </h2>
        </div>
        {variant === 'page' && (
          <div className="register-controls">
            <label className="register-control">
              <span>Batch</span>
              <select
                id="attendance-batch"
                className="form-select form-select-sm"
                value={batch?.id || ''}
                onChange={(event) => setBatchId(event.target.value)}
              >
                {batches.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="register-control">
              <span>Date</span>
              <input
                id="attendance-date"
                type="date"
                className="form-control form-control-sm"
                value={date}
                max={todayKey()}
                onChange={(event) => setDate(event.target.value || todayKey())}
              />
            </label>
          </div>
        )}
      </header>

      <form
        className="register"
        onSubmit={(event) => {
          event.preventDefault();
          if (dirty && roster.length > 0 && !saving) void save();
        }}
        noValidate
      >
        <div className="register-tally" aria-live="polite">
          <span className="tally tally-present">
            <strong>{counts.present}</strong> present
          </span>
          <span className="tally tally-absent">
            <strong>{counts.absent}</strong> absent
          </span>
          <span className="tally tally-late">
            <strong>{counts.late}</strong> late
          </span>
        </div>

        <p className="register-hint">
          Select a student to cycle present, absent and late.
          {variant === 'page' && roster.length > 0 && ` ${marked.length} of ${roster.length} marked.`}
          {variant === 'page' && storage === 'account' && ' Saved to your account.'}
          {variant === 'page' && storage === 'local' && ' This device only.'}
          {variant === 'page' && storage === 'checking' && ' Checking the server…'}
        </p>

        {roster.length === 0 ? (
          <p className="empty-note">This batch has no enrolled students yet.</p>
        ) : (
          <ul className="register-grid">
            {roster.map((student) => {
              const status = draft[student.studentId];
              const leave = onLeave.get(studentKey(student.studentId));
              return (
                <li key={student.studentId}>
                  <button
                    type="button"
                    className="reg-chip"
                    data-state={status || 'unmarked'}
                    aria-label={`${student.studentName}: ${
                      status ? STATUS_LABEL[status] : 'not marked'
                    }${leave ? `, ${leave.toLowerCase()}` : ''}`}
                    onClick={() => setStatus(student.studentId, next(status))}
                  >
                    <span
                      className={`avatar av-${avatarTone(student.studentName)}`}
                      aria-hidden="true"
                    >
                      {teacherInitials(student.studentName)}
                    </span>
                    <span className="reg-name">{registerName(student.studentName)}</span>
                    <span className="reg-state">
                      {status ? STATUS_LABEL[status] : 'Not marked'}{leave ? ` · ${leave}` : ''}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="register-actions">
          <button
            type="button"
            className="btn btn-quiet btn-sm"
            onClick={() => markAll('present')}
            disabled={roster.length === 0 || saving}
          >
            Mark all present
          </button>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={!dirty || roster.length === 0 || saving}
          >
            <Check className="ic" aria-hidden="true" />
            {saving ? 'Saving…' : 'Save register'}
          </button>
        </div>

        {msg && (
          <p className={msgTone === 'ok' ? 'form-success' : 'form-warn'} role="status">
            {msg}
          </p>
        )}
      </form>

      {variant === 'page' && (
        <p className="card-foot-note">
          <CalendarCheck className="ic" aria-hidden="true" />
          Attendance is teacher-side record keeping: it does not change a student&rsquo;s test score
          or report card.
        </p>
      )}
    </section>
  );

  // The dashboard card stays a single card; only the full tab gets the panels.
  if (variant !== 'page') return register;

  return (<>
    {isMobileViewport && (
      <MobileShell tone="teacher">
        <MobilePageHead tone="teacher" eyebrow="Daily register" title="Attendance" action={<>
          <MobileButton tone="teacher" className="!px-2.5" ariaLabel="Mark all present" onClick={() => markAll('present')} disabled={!roster.length}>All P</MobileButton>
          <MobileButton tone="teacher" variant="ghost" className="!border-amber-500/40 !bg-amber-500/15 !px-2.5 !text-amber-700 dark:!text-amber-300" ariaLabel="Mark all late" onClick={() => markAll('late')} disabled={!roster.length}>All L</MobileButton>
          <MobileButton tone="teacher" variant="danger" className="!px-2.5" ariaLabel="Mark all absent" onClick={() => markAll('absent')} disabled={!roster.length}>All A</MobileButton>
        </>} />
        <div className="grid grid-cols-4 gap-2">
          <MobileMiniStat tone="teacher" label="Rate" value={marked.length ? `${Math.round(((counts.present + counts.late) / marked.length) * 100)}%` : '—'} valueClass={MOBILE_TONES.teacher.accent} />
          <MobileMiniStat tone="teacher" label="Present" value={counts.present} valueClass={STATUS_TEXT.present} />
          <MobileMiniStat tone="teacher" label="Absent" value={counts.absent} valueClass={STATUS_TEXT.absent} />
          <MobileMiniStat tone="teacher" label="Late" value={counts.late} valueClass={STATUS_TEXT.late} />
        </div>
        <MobileCard tone="teacher" className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <MobileSelect tone="teacher" value={batch?.id || ''} onChange={(e) => setBatchId(e.target.value)} aria-label="Batch">
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </MobileSelect>
            <MobileInput tone="teacher" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
          </div>
          <div className="flex items-center gap-1.5">
            <MobileInput tone="teacher" type="search" className="min-w-0 flex-1" placeholder="Search student..." aria-label="Search a student" value={nameQuery} onChange={(e) => setNameQuery(e.target.value)} />
            {(['all', 'present', 'absent', 'late'] as const).map((value) => (
              <MobileButton key={value} tone="teacher" variant={statusFilter === value ? 'solid' : 'ghost'} aria-pressed={statusFilter === value} ariaLabel={value === 'all' ? 'Show every student' : `Show ${value} only`} className="shrink-0 !px-2" onClick={() => setStatusFilter(value)}>{value === 'all' ? 'All' : STATUS_LABEL[value][0]}</MobileButton>
            ))}
          </div>
          {roster.length === 0 ? <p className={`py-2 text-center sc-text-11 ${MOBILE_TONES.teacher.muted}`}>This batch has no enrolled students yet.</p> : (
            <div className="space-y-2">
              {shownRoster.filter((student) => statusFilter === 'all' || draft[student.studentId] === statusFilter).map((student) => {
                const status = draft[student.studentId];
                const note = [onLeave.get(studentKey(student.studentId)), student.rollNo && `Roll ${student.rollNo}`].filter(Boolean).join(' · ');
                return (
                  <div key={student.studentId} className={`flex items-center gap-2.5 px-2.5 py-1.5 ${MOBILE_TONES.teacher.cardSoft}`}>
                    <span aria-hidden="true" className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg sc-text-10 font-bold ${MOBILE_TONES.teacher.accentSoft}`}>{teacherInitials(student.studentName)}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold">{student.studentName}</div>
                      {note && <div className={`truncate sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{note}</div>}
                    </div>
                    <div role="group" aria-label={`Attendance for ${student.studentName}`} className="flex shrink-0 gap-1">
                      {(['present', 'absent', 'late'] as const).map((value) => (
                        <MobileButton
                          key={value}
                          tone="teacher"
                          variant="ghost"
                          aria-pressed={status === value}
                          ariaLabel={`${STATUS_LABEL[value]}: ${student.studentName}`}
                          onClick={() => setStatus(student.studentId, value)}
                          className={`h-8 w-8 !p-0 ${status === value ? STATUS_ON[value] : ''}`}
                        >
                          {STATUS_LABEL[value][0]}
                        </MobileButton>
                      ))}
                    </div>
                  </div>
                );
              })}
              {!shownRoster.some((student) => statusFilter === 'all' || draft[student.studentId] === statusFilter) && <p className={`py-2 text-center sc-text-11 ${MOBILE_TONES.teacher.muted}`}>No student matches this search.</p>}
            </div>
          )}
          {msg && <p className={`sc-text-11 ${msgTone === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`} role="status">{msg}</p>}
          <MobileButton tone="teacher" variant="solid" full onClick={() => void save()} disabled={saving || !marked.length}>{saving ? 'Saving…' : dirty ? 'Save Register' : marked.length ? (storage === 'account' ? 'Register saved · save again' : 'Saved on this device · sync again') : 'Save Register'}</MobileButton>
        </MobileCard>
        {absentCard}
        <MobileCard tone="teacher" className="space-y-3">
          <MobileSectionTitle tone="teacher" action={<span className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{batch?.name}</span>}>7-Day Attendance Trend</MobileSectionTitle>
          <MobileColumns tone="teacher" label={week.map((day) => `${day.label} ${day.pct === null ? 'no register' : `${day.pct}%`}`).join(', ')} items={week.map((day) => ({ id: day.key, label: day.isToday ? 'Today' : day.label, value: day.pct === null ? '—' : `${day.pct}%`, percent: day.pct, color: day.pct === null ? 'bg-slate-400/40' : day.pct >= 90 ? 'bg-emerald-500' : day.pct >= 75 ? 'bg-[#1d5a41] dark:bg-[#83c9a2]' : 'bg-amber-400' }))} />
          <p className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>Present and late both count. A dash means no register that day.</p>
        </MobileCard>
        {followUp.length > 0 && (
          <MobileCard tone="teacher" className="space-y-2.5">
            <MobileSectionTitle tone="teacher" action={<span className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>Below 75%</span>}>Missed Classes Alert</MobileSectionTitle>
            {followUp.map((row) => (
              <div key={row.studentId} className={`space-y-1.5 px-2.5 py-2 ${MOBILE_TONES.teacher.cardSoft}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold">{row.name}</span>
                  <span className={`shrink-0 sc-text-11 font-bold ${STATUS_TEXT.absent}`}>{row.monthly}% monthly · {row.missed} classes missed</span>
                </div>
                <MessageActions
                  tone="teacher"
                  about={`Alert Parent — ${row.name}`}
                  phone={phones[studentKey(row.studentId)]}
                  message={absenceMessage({ studentName: row.name, batchName: batch?.name || '', date, note: `${row.missed} classes missed this month (${row.monthly}% attendance).` })}
                />
              </div>
            ))}
          </MobileCard>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="att-layout">
      {register}
      <aside className="att-side" aria-label="Attendance this week">
        {!isMobileViewport && absentCard && <FamilyDesk tone="teacher">{absentCard}</FamilyDesk>}
        <section className="card-desk">
          <header className="card-desk-head">
            <div>
              <p className="card-eyebrow">This week</p>
              <h2 className="card-title">Attendance trend</h2>
            </div>
          </header>
          <ol className="att-week">
            {week.map((day) => (
              <li key={day.key} className={day.isToday ? 'is-today' : undefined}>
                <span className="att-week-day">{day.label}</span>
                <span className="att-week-track" aria-hidden="true">
                  <span style={{ width: `${day.pct ?? 0}%` }} />
                </span>
                <span className="att-week-pct">{day.pct === null ? '—' : `${day.pct}%`}</span>
              </li>
            ))}
          </ol>
          <p className="card-foot-note">
            <CalendarCheck className="ic" aria-hidden="true" />
            Present and late both count as in class. A day with no register shows a dash.
          </p>
        </section>

        <section className="card-desk">
          <header className="card-desk-head">
            <div>
              <p className="card-eyebrow">Below 75% this month</p>
              <h2 className="card-title">Missed classes alert</h2>
            </div>
          </header>
          {followUp.length === 0 ? (
            <p className="empty-note">
              Nobody is below 75% and no one has missed two classes yet. The list fills as registers are saved.
            </p>
          ) : (
            <ul className="att-follow">
              {followUp.map((row) => (
                <li key={row.studentId}>
                  <span className="avatar av-3" aria-hidden="true">
                    {teacherInitials(row.name)}
                  </span>
                  <span className="att-follow-name">
                    {row.name}
                    <br />
                    <span className="att-follow-sub">{row.monthly}% monthly · {row.missed} classes missed</span>
                  </span>
                  <MessageActions
                    tone="teacher"
                    about={`Alert Parent — ${row.name}`}
                    phone={phones[studentKey(row.studentId)]}
                    message={absenceMessage({ studentName: row.name, batchName: batch?.name || '', date, note: `${row.missed} classes missed this month (${row.monthly}% attendance).` })}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
    </DesktopShell>
  </>);
};

export default TeacherAttendance;
