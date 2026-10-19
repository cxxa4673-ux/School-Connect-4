import React from 'react';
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
  /** 'account' = server copy exists, 'local' = this device only. */
  const [storage, setStorage] = React.useState<'checking' | 'account' | 'local'>('checking');
  const profile = React.useMemo(
    () => ({
      id: userId,
      email: currentUser?.email ?? '',
      role: currentUser?.role ?? 'teacher',
    }),
    [userId, currentUser?.email, currentUser?.role],
  );

  // Pull the shared copy once; server rows win over stale local ones, while
  // days recorded offline are kept so nothing is lost by syncing.
  React.useEffect(() => {
    if (!userId) return;
    let active = true;
    (async () => {
      const result = await fetchClassroom(profile);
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

  const marked = roster.filter((student) => draft[student.studentId]);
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
    const result = await saveAttendanceDay(batch.id, date, entries, profile);
    setSaving(false);

    if (result.ok) {
      setStorage('account');
      setMsgTone('ok');
      setMsg(`Register saved to your account — ${batch.name} · ${date}`);
    } else if (isOfflineOnly(result.code)) {
      setStorage('local');
      setMsgTone('warn');
      setMsg(`Saved on this device only — ${batch.name} · ${date}. ${result.message || ''}`.trim());
    } else {
      setMsgTone('warn');
      setMsg(result.message || 'The server rejected this register. Your local copy is safe.');
    }
    window.setTimeout(() => setMsg(null), 5000);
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

  return (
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
              return (
                <li key={student.studentId}>
                  <button
                    type="button"
                    className="reg-chip"
                    data-state={status || 'unmarked'}
                    aria-label={`${student.studentName}: ${
                      status ? STATUS_LABEL[status] : 'not marked'
                    }`}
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
                      {status ? STATUS_LABEL[status] : 'Not marked'}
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
};

export default TeacherAttendance;
