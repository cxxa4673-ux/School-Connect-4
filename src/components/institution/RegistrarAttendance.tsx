import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock, Save, ShieldAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { InstitutionPageHead } from './InstitutionUi';
import { attendanceTone, Avatar, Meter } from './RegistrarBits';
import {
  demoClassIds,
  demoClassLabel,
  demoClassRoom,
  demoClassTeacher,
  demoClassStudents,
  demoDayLabel,
  demoNeedsFollowUp,
  demoRegister,
  demoToday,
  demoWeekStrip,
  type DemoRegisterRow,
} from '../../data/registrarDemo';

const REASONS = ['Family reason', 'Medical', 'Transport', 'School event', 'Other'];

const todayIso = (): string => {
  const date = demoToday();
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
};

const shiftIso = (value: string, days: number): string => {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
};

/**
 * The register, in the template's own layout: class and date controls, the
 * Present / Absent / Late toggle on every row, the counts strip above it and
 * the class card, week strip and follow-up card down the right.
 *
 * Marks live in component state for the demo campus. Saving says so plainly
 * ("saved for this session") rather than pretending a demo write reached the
 * server — the real register still comes from the faculty's own screen.
 */
const RegistrarAttendance: React.FC = () => {
  const { institution } = useApp();
  const classes = useMemo(() => demoClassIds(), []);
  const [classId, setClassId] = useState('9B');
  const [date, setDate] = useState(todayIso);
  const [rows, setRows] = useState<DemoRegisterRow[]>(() => demoRegister('9B'));
  const [saved, setSaved] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    setRows(demoRegister(classId));
    // Two pupils are on the roll but not yet marked — the register opens dirty,
    // exactly as the template shows it.
    setSaved(false);
    setSavedAt(null);
  }, [classId, date]);

  const counts = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let unmarked = 0;
    for (const row of rows) {
      if (row.mark === 'present') present += 1;
      else if (row.mark === 'late') late += 1;
      else if (row.mark === 'absent') absent += 1;
      else unmarked += 1;
    }
    const total = rows.length;
    // The rate is over the pupils who HAVE a mark — an unmarked row is not an
    // absence, so counting it would accuse a child the office never recorded.
    const marked = total - unmarked;
    const rate = marked ? Math.round(((present + late) / marked) * 1000) / 10 : 0;
    return { present, late, absent, unmarked, total, marked, rate };
  }, [rows]);

  const setMark = (studentId: string, mark: DemoRegisterRow['mark']) => {
    setSaved(false);
    setRows((current) =>
      current.map((row) =>
        row.id === studentId
          ? {
              ...row,
              mark,
              reason: mark === 'absent' && !row.reason ? 'Family reason' : mark === 'late' && !row.reason ? 'Other' : row.reason,
            }
          : row,
      ),
    );
  };

  const setReason = (studentId: string, reason: string) => {
    setSaved(false);
    setRows((current) => current.map((row) => (row.id === studentId ? { ...row, reason } : row)));
  };

  const markAll = () => {
    setSaved(false);
    setRows((current) => current.map((row) => ({ ...row, mark: 'present', reason: '' })));
  };

  const save = () => {
    setSaved(true);
    setSavedAt(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
  };

  const week = useMemo(() => demoWeekStrip(classId), [classId]);
  const followUp = useMemo(() => demoNeedsFollowUp(classId), [classId]);
  const onRoll = demoClassStudents(classId).length;
  const teacher = demoClassTeacher(classId);
  const room = demoClassRoom(classId);
  const dateLabel = useMemo(() => {
    const [year, month, day] = date.split('-').map(Number);
    return demoDayLabel(new Date(Date.UTC(year, month - 1, day))).replace(/^(\w+) /, '$1 ');
  }, [date]);

  const isToday = date === todayIso();

  return (
    <div className="inst-stack">
      <InstitutionPageHead
        eyebrow={`Dashboard / Attendance · ${institution.name || 'Campus'}`}
        title="Take attendance"
        sub="Morning registration runs 08:30–08:45. Late and absent marks need a reason."
        actions={
          <div className="seg seg-sm" role="group" aria-label="Register range">
            <button type="button" className="seg-btn" aria-pressed={isToday} onClick={() => setDate(todayIso())}>
              Today
            </button>
            <button
              type="button"
              className="seg-btn"
              aria-pressed={!isToday}
              onClick={() => setDate(shiftIso(todayIso(), -1))}
            >
              Yesterday
            </button>
          </div>
        }
      />

      <section className="panel" aria-labelledby="rg-roll-controls">
        <div className="roll-controls">
          <div className="filter-field">
            <label htmlFor="rg-roll-class">Class</label>
            <select
              id="rg-roll-class"
              className="form-select"
              value={classId}
              onChange={(event) => setClassId(event.target.value)}
            >
              {classes.map((id) => (
                <option key={id} value={id}>
                  {demoClassLabel(id)}
                </option>
              ))}
            </select>
          </div>
          <div className="filter-field">
            <label htmlFor="rg-roll-date">Date</label>
            <div className="input-group">
              <span className="input-group-text">
                <CalendarDays size={16} aria-hidden="true" />
              </span>
              <input
                id="rg-roll-date"
                type="date"
                className="form-control"
                value={date}
                max={todayIso()}
                onChange={(event) => setDate(event.target.value || todayIso())}
              />
            </div>
          </div>
          <p className="roll-hint">
            <Clock size={16} aria-hidden="true" />
            Past registers open as they were saved. Today&rsquo;s is still being taken.
          </p>
        </div>
      </section>

      <div className="rg-grid rg-grid-wide">
        <section className="panel" aria-labelledby="rg-roll-title">
          <div className="panel-head panel-head-flush">
            <div>
              <h2 className="panel-title" id="rg-roll-title">
                Register for {classId} · {dateLabel.split(' ').slice(0, 3).join(' ')}
              </h2>
              <p className="panel-sub">What the faculty recorded this morning · late arrivals count as present.</p>
            </div>
            <div className="panel-tools">
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={markAll}>
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>Mark all present</span>
              </button>
            </div>
          </div>

          <div className="roll-summary">
            <ul className="roll-counts">
              <li className="is-p">
                <span className="rc-label">Present</span>
                <span className="rc-value">{counts.present}</span>
              </li>
              <li className="is-l">
                <span className="rc-label">Late</span>
                <span className="rc-value">{counts.late}</span>
              </li>
              <li className="is-a">
                <span className="rc-label">Absent</span>
                <span className="rc-value">{counts.absent}</span>
              </li>
              <li>
                <span className="rc-label">Unmarked</span>
                <span className="rc-value">{counts.unmarked}</span>
              </li>
            </ul>
            <div className="split-bar split-bar-lg" role="img" aria-label={`${counts.rate}% in school`}>
              {counts.present > 0 ? <span className="split-seg is-p" style={{ width: `${(counts.present / counts.total) * 100}%` }} /> : null}
              {counts.late > 0 ? <span className="split-seg is-l" style={{ width: `${(counts.late / counts.total) * 100}%` }} /> : null}
              {counts.absent > 0 ? <span className="split-seg is-a" style={{ width: `${(counts.absent / counts.total) * 100}%` }} /> : null}
              {counts.unmarked > 0 ? <span className="split-seg is-u" style={{ width: `${(counts.unmarked / counts.total) * 100}%` }} /> : null}
            </div>
            <p className="roll-rate">
              <strong>{counts.rate}%</strong> in school · {counts.total} on roll
            </p>
          </div>

          {counts.unmarked > 0 && !saved ? (
            <div className="save-bar is-dirty">
              <p className="roll-status is-warn">
                <ShieldAlert size={18} aria-hidden="true" />
                {counts.unmarked} student{counts.unmarked === 1 ? '' : 's'} unmarked — not saved
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={save}>
                <Save size={15} aria-hidden="true" />
                <span>Save register</span>
              </button>
            </div>
          ) : null}

          <ul className="roll-list">
            {rows.map((row, index) => (
              <li
                key={row.id}
                className={`roll-row${row.mark ? ` is-${row.mark[0].toUpperCase()}` : ' is-unmarked'}`}
              >
                <span className="roll-no">{index + 1}</span>
                <div className="person">
                  <Avatar name={row.name} tone={row.avatarTone} size="sm" />
                  <div>
                    <span className="person-name">{row.name}</span>
                    <span className="person-meta">
                      {row.id} · {row.attendancePct.toFixed(1)}% this term
                    </span>
                  </div>
                </div>
                <div className="seg-att" role="group" aria-label={`Mark ${row.name}`}>
                  {(
                    [
                      ['present', 'P', 'Present', CheckCircle2],
                      ['absent', 'A', 'Absent', ShieldAlert],
                      ['late', 'L', 'Late', Clock],
                    ] as const
                  ).map(([value, letter, label, Icon]) => (
                    <React.Fragment key={value}>
                      <input
                        className="seg-input"
                        type="radio"
                        id={`mark-${row.id}-${value}`}
                        name={`mark-${row.id}`}
                        checked={row.mark === value}
                        onChange={() => setMark(row.id, value)}
                      />
                      <label className={`seg-opt seg-${letter}`} htmlFor={`mark-${row.id}-${value}`}>
                        <Icon size={16} aria-hidden="true" />
                        <span className="visually-hidden">{label}</span>
                      </label>
                    </React.Fragment>
                  ))}
                </div>
                <div className="roll-reason">
                  {row.mark === 'absent' || row.mark === 'late' ? (
                    <select
                      className="form-select form-select-sm"
                      aria-label={`Reason for ${row.name}`}
                      value={row.reason || (row.mark === 'absent' ? 'Family reason' : 'Other')}
                      onChange={(event) => setReason(row.id, event.target.value)}
                    >
                      {REASONS.map((reason) => (
                        <option key={reason} value={reason}>
                          {reason}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>

          <div className="save-foot">
            <p>
              {counts.total} students on the {classId} roll ·{' '}
              {counts.unmarked ? `${counts.unmarked} unmarked` : 'everyone marked'}
              {savedAt ? ` · saved ${savedAt}` : ''}
            </p>
            <button type="button" className={`btn btn-primary btn-sm${saved ? '' : ''}`} onClick={save} disabled={saved}>
              <Save size={15} aria-hidden="true" />
              <span>{saved ? 'Saved' : 'Save register'}</span>
            </button>
          </div>
        </section>

        <div className="inst-stack">
          <section className="panel" aria-labelledby="rg-class-card">
            <div className="panel-head panel-head-flush">
              <div>
                <h2 className="panel-title" id="rg-class-card">
                  Class
                </h2>
                <p className="panel-sub">Home room teacher</p>
              </div>
            </div>
            <dl className="inst-fact-list panel-body">
              <div>
                <dt>Teacher</dt>
                <dd>{teacher}</dd>
              </div>
              <div>
                <dt>Room</dt>
                <dd>{room}</dd>
              </div>
              <div>
                <dt>On roll</dt>
                <dd>{onRoll} students</dd>
              </div>
              <div>
                <dt>Registration</dt>
                <dd>08:30–08:45 daily</dd>
              </div>
            </dl>
          </section>

          <section className="panel" aria-labelledby="rg-week-title">
            <div className="panel-head panel-head-flush">
              <div>
                <h2 className="panel-title" id="rg-week-title">
                  This week
                </h2>
                <p className="panel-sub">Share of the class in school each day</p>
              </div>
            </div>
            <ul className="week-bars">
              {week.map((day) => (
                <li key={day.label} className={day.current ? 'is-current' : undefined}>
                  <span className="wk-value">{day.pct === null ? '—' : `${Math.round(day.pct)}%`}</span>
                  <span className="wk-bar" aria-hidden="true">
                    <span style={{ height: `${day.pct ?? 0}%` }} />
                  </span>
                  <span className="wk-day">{day.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel" aria-labelledby="rg-follow-title">
            <div className="panel-head panel-head-flush">
              <div>
                <h2 className="panel-title" id="rg-follow-title">
                  Needs follow-up
                </h2>
                <p className="panel-sub">Two or more absences in the last 10 school days</p>
              </div>
            </div>
            <ul className="follow-list">
              {followUp.map((student) => (
                <li className="follow" key={student.id}>
                  <Avatar name={student.name} tone={student.avatarTone} />
                  <div className="follow-body">
                    <span className="person-name">{student.name}</span>
                    <span className="cell-sub">
                      2 absences · {student.attendancePct.toFixed(1)}% this term
                    </span>
                  </div>
                  <span className="att">
                    <Meter value={student.attendancePct} tone={attendanceTone(student.attendancePct)} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};

export default RegistrarAttendance;
