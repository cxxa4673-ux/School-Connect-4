import React from 'react';
import { CalendarCheck, Check, Clock, Save, UserX } from 'lucide-react';
import type { Batch, EnrolledStudent } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  readTeacherRecords,
  writeTeacherRecords,
  todayKey,
  weekKeys,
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
}

const STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: 'Present',
  absent: 'Absent',
  late: 'Late',
};

const next = (status: AttendanceStatus | undefined): AttendanceStatus => {
  if (!status) return 'present';
  if (status === 'present') return 'absent';
  if (status === 'absent') return 'late';
  return 'present';
};

const TeacherAttendance: React.FC<TeacherAttendanceProps> = ({ batches, students }) => {
  const { currentUser } = useApp();
  const [records, setRecords] = React.useState(() => readTeacherRecords(currentUser.id));
  const [batchId, setBatchId] = React.useState(batches[0]?.id || '');
  const [date, setDate] = React.useState(() => todayKey());
  const [draft, setDraft] = React.useState<Record<string, AttendanceStatus>>({});
  const [msg, setMsg] = React.useState<string | null>(null);
  const [dirty, setDirty] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  /** 'account' = server copy exists, 'local' = this device only. */
  const [storage, setStorage] = React.useState<'checking' | 'account' | 'local'>('checking');
  const profile = React.useMemo(
    () => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }),
    [currentUser.id, currentUser.email, currentUser.role],
  );

  // Pull the shared copy once; server rows win over stale local ones, while
  // days recorded offline are kept so nothing is lost by syncing.
  React.useEffect(() => {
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
        writeTeacherRecords(currentUser.id, merged);
        return merged;
      });
      setStorage('account');
    })();
    return () => {
      active = false;
    };
  }, [currentUser.id, profile]);

  const batch = batches.find((item) => item.id === batchId) || batches[0];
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
    writeTeacherRecords(currentUser.id, nextRecords);
    setDirty(false);
    setSaving(true);

    const entries = Object.entries(draft).map(([studentId, status]) => ({ studentId, status }));
    const result = await saveAttendanceDay(batch.id, date, entries, profile);
    setSaving(false);

    if (result.ok) {
      setStorage('account');
      setMsg(`Register saved to your account — ${batch.name} · ${date}`);
    } else if (isOfflineOnly(result.code)) {
      setStorage('local');
      setMsg(`Saved on this device only — ${batch.name} · ${date}. ${result.message || ''}`.trim());
    } else {
      setMsg(result.message || 'The server rejected this register. Your local copy is safe.');
    }
    window.setTimeout(() => setMsg(null), 5000);
  };

  /** Weekly attendance % over every recorded day for this batch. */
  const week = weekKeys();
  const weekStats = React.useMemo(() => {
    const log = records.attendance[batch?.id || ''] || {};
    let present = 0;
    let recorded = 0;
    for (const key of week) {
      const day = log[key];
      if (!day) continue;
      for (const status of Object.values(day)) {
        recorded += 1;
        if (status === 'present' || status === 'late') present += 1;
      }
    }
    return { present, recorded, percent: recorded ? Math.round((present / recorded) * 100) : null };
  }, [records.attendance, batch?.id, week]);

  if (batches.length === 0) {
    return (
      <section className="card-desk" aria-labelledby="attendance-title">
        <header className="card-desk-head">
          <div>
            <p className="card-eyebrow">Register</p>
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
    <section className="card-desk" aria-labelledby="attendance-title">
      <header className="card-desk-head">
        <div>
          <p className="card-eyebrow">Register</p>
          <h2 id="attendance-title" className="card-title">
            Attendance
          </h2>
        </div>
        <button
          type="button"
          className="btn btn-accent"
          onClick={save}
          disabled={!dirty || roster.length === 0 || saving}
          title="Save this register for the selected date"
        >
          <Save className="ic" aria-hidden="true" />
          Save register
        </button>
      </header>

      <p className="gb-bank-lede">
        Tap a student to cycle Present → Absent → Late. A register is stored on this device against
        your account; nothing is pre-filled for you.
      </p>

      {msg && (
        <p role="status" className="gb-bank-msg">
          {msg}
        </p>
      )}

      <div className="toolbar toolbar-inset">
        <div className="toolbar-field">
          <label className="toolbar-label" htmlFor="attendance-batch">
            Batch
          </label>
          <select
            id="attendance-batch"
            className="form-select"
            value={batch?.id || ''}
            onChange={(event) => setBatchId(event.target.value)}
          >
            {batches.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <div className="toolbar-field">
          <label className="toolbar-label" htmlFor="attendance-date">
            Date
          </label>
          <input
            id="attendance-date"
            type="date"
            className="form-control"
            value={date}
            max={todayKey()}
            onChange={(event) => setDate(event.target.value || todayKey())}
          />
        </div>
        <div className="toolbar-actions">
          <button type="button" className="btn btn-sm btn-outline" onClick={() => markAll('present')}>
            <Check className="ic" aria-hidden="true" />
            Mark all present
          </button>
        </div>
        <p className="toolbar-status" role="status">
          {marked.length} of {roster.length} marked
          {storage === 'account' && ' · saved to your account'}
          {storage === 'local' && ' · this device only'}
          {storage === 'checking' && ' · checking server…'}
        </p>
      </div>

      <div className="gb-att-counts" role="group" aria-label="Today's totals">
        <span className="gb-att-chip is-present">
          <Check className="ic" aria-hidden="true" /> {counts.present} present
        </span>
        <span className="gb-att-chip is-absent">
          <UserX className="ic" aria-hidden="true" /> {counts.absent} absent
        </span>
        <span className="gb-att-chip is-late">
          <Clock className="ic" aria-hidden="true" /> {counts.late} late
        </span>
      </div>

      {roster.length === 0 ? (
        <p className="empty-note">This batch has no enrolled students yet.</p>
      ) : (
        <ul className="gb-att-list">
          {roster.map((student) => {
            const status = draft[student.studentId];
            return (
              <li key={student.studentId}>
                <button
                  type="button"
                  className={`gb-att-row${status ? ` is-${status}` : ''}`}
                  onClick={() => setStatus(student.studentId, next(status))}
                  aria-label={`${student.studentName}: ${
                    status ? STATUS_LABEL[status] : 'not marked'
                  }. Activate to change.`}
                >
                  <span className="avatar av-0" aria-hidden="true">
                    {teacherInitials(student.studentName)}
                  </span>
                  <span className="gb-att-name">
                    {student.studentName}
                    <span className="gb-grade-id">{student.studentId}</span>
                  </span>
                  <span className={`pill ${status === 'present' ? 'pill-ok' : status === 'absent' ? 'pill-late' : status === 'late' ? 'pill-marking' : 'pill-open'}`}>
                    {status ? STATUS_LABEL[status] : 'Not marked'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="gb-att-week">
        <div className="gb-trend-head">
          <p className="card-eyebrow">This week</p>
          <span className="gb-trend-last">
            {weekStats.recorded
              ? `${weekStats.present} of ${weekStats.recorded} marked present or late`
              : 'No register saved this week'}
          </span>
        </div>
        <div
          className="meter"
          role="img"
          aria-label={
            weekStats.percent === null
              ? 'No attendance recorded this week'
              : `${weekStats.percent} percent attendance across the ${weekStats.recorded} marks saved this week`
          }
        >
          <span style={{ width: `${weekStats.percent ?? 0}%` }} />
        </div>
        <p className="gb-avg-note">
          {weekStats.percent === null ? '—' : `${weekStats.percent}%`} · counted from the registers
          saved for this batch on this device.
        </p>
      </div>

      <p className="card-foot-note">
        <CalendarCheck className="ic" aria-hidden="true" />
        Attendance is teacher-side record keeping: it does not change a student&rsquo;s test score or
        report card.
      </p>
    </section>
  );
};

export default TeacherAttendance;
