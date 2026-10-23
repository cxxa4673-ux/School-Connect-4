import React, { useMemo, useState } from 'react';
import { Printer, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { InstitutionPageHead } from './InstitutionUi';
import {
  demoClassIds,
  demoClassRoom,
  demoClassStudents,
  demoClassTeacher,
  demoGradeOf,
  demoPeriodsPerWeek,
  demoSubjectTone,
  demoTeachingTeam,
  demoTeacherClasses,
  demoTeacherNames,
  demoTeacherSubject,
  demoTeacherTimetable,
  demoTimetable,
  demoToday,
} from '../../data/registrarDemo';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

/**
 * The week, in the template's grid: a homeroom band, six periods with recess
 * and lunch, today's column picked out, and the two summary panels below.
 *
 * Editing a slot belongs to the live screen (`InstitutionTimetableLive.tsx`);
 * the demo grid is a read-only illustration of the same data the register and
 * roster use.
 */
const RegistrarTimetable: React.FC = () => {
  const { institution } = useApp();
  const classes = useMemo(() => demoClassIds(), []);
  const [classId, setClassId] = useState('9B');
  const [mode, setMode] = useState<'class' | 'teacher'>('class');
  const [teacher, setTeacher] = useState(() => demoClassTeacher('9B'));

  const rows = useMemo(
    () => (mode === 'teacher' ? demoTeacherTimetable(teacher) : demoTimetable(classId)),
    [mode, teacher, classId],
  );
  const load = useMemo(
    () => (mode === 'teacher' ? demoTeacherClasses(teacher).map((row) => ({ subject: row.classId, count: row.count })) : demoPeriodsPerWeek(classId)),
    [mode, teacher, classId],
  );
  const team = useMemo(() => demoTeachingTeam(classId), [classId]);
  const onRoll = demoClassStudents(classId).length;
  const today = demoToday();
  const todayIndex = useMemo(() => {
    const day = (today.getUTCDay() + 6) % 7;
    return day > 4 ? -1 : day;
  }, [today]);

  const maxLoad = Math.max(1, ...load.map((row) => row.count));
  const grade = demoGradeOf(classId);

  return (
    <div className="inst-stack">
      <InstitutionPageHead
        eyebrow={`Dashboard / Timetable · ${institution.name || 'Campus'}`}
        title="Timetable"
        sub="The timetable repeats every week. Today's column is highlighted, periods down the side."
        actions={
          <button type="button" className="btn btn-outline-secondary" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" />
            <span>Print</span>
          </button>
        }
      />

      <section className="panel" aria-label="Timetable controls">
        <div className="tt-controls">
          <div className="seg" role="group" aria-label="View by">
            <button
              type="button"
              className="seg-btn"
              aria-pressed={mode === 'class'}
              onClick={() => setMode('class')}
            >
              <Users size={16} aria-hidden="true" />
              Class
            </button>
            <button
              type="button"
              className="seg-btn"
              aria-pressed={mode === 'teacher'}
              onClick={() => setMode('teacher')}
            >
              <Users size={16} aria-hidden="true" />
              Teacher
            </button>
          </div>
          <div className="filter-field">
            <label htmlFor="rg-tt-class">{mode === 'class' ? 'Class' : 'Teacher'}</label>
            {mode === 'class' ? (
              <select
                id="rg-tt-class"
                className="form-select"
                value={classId}
                onChange={(event) => setClassId(event.target.value)}
              >
                {classes.map((id) => (
                  <option key={id} value={id}>
                    {id} · {demoClassRoom(id)}
                  </option>
                ))}
              </select>
            ) : (
              <select
                id="rg-tt-class"
                className="form-select"
                value={teacher}
                onChange={(event) => setTeacher(event.target.value)}
              >
                {demoTeacherNames().map((name) => (
                  <option key={name} value={name}>
                    {name} · {demoTeacherSubject(name)}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </section>

      <section className="panel" aria-labelledby="rg-tt-title">
        <div className="panel-head panel-head-flush">
          <div>
            <h2 className="panel-title" id="rg-tt-title">
              {mode === 'class' ? `Class ${classId}` : teacher}
            </h2>
            <p className="panel-sub">
              {mode === 'class'
                ? `Grade ${grade} · homeroom ${demoClassTeacher(classId)} · ${demoClassRoom(classId)} · ${onRoll} students`
                : `${demoTeacherSubject(teacher)} · ${load.reduce((total, row) => total + row.count, 0)} lessons a week across ${load.length} classes`}
            </p>
          </div>
          <div className="panel-tools">
            <ul className="tt-legend">
              {['Mathematics', 'English', 'Science', 'French', 'History', 'Geography', 'Phys. Ed.', 'Visual Arts', 'Music', 'Computing'].map(
                (subject) => (
                  <li key={subject}>
                    <span className={`subj-dot ${demoSubjectTone[subject]}`} aria-hidden="true" />
                    {subject}
                  </li>
                ),
              )}
            </ul>
          </div>
        </div>

        <div className="tt-frame table-responsive">
          <table className="tt-table">
            <caption className="visually-hidden">Weekly timetable for {classId}</caption>
            <thead>
              <tr>
                <th scope="col" className="tt-corner">
                  <span className="visually-hidden">Period</span>
                </th>
                {WEEKDAYS.map((day, index) => (
                  <th key={day} scope="col" className={index === todayIndex ? 'is-today' : undefined}>
                    {index === todayIndex ? <span className="tt-today">Today</span> : null}
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                if (row.kind === 'break') {
                  return (
                    <tr className="tt-break" key={`${row.kind}-${row.label}`}>
                      <th scope="row">
                        <span className="tt-period">{row.label}</span>
                        <span className="tt-time">{row.time}</span>
                      </th>
                      <td colSpan={5}>{row.label}</td>
                    </tr>
                  );
                }
                if (row.kind === 'homeroom') {
                  return (
                    <tr className="tt-homeroom" key="homeroom">
                      <th scope="row">
                        <span className="tt-period">{row.label}</span>
                        <span className="tt-time">{row.time}</span>
                      </th>
                      <td colSpan={5}>
                        {mode === 'class'
                          ? `${row.cells[0]?.subject} · ${demoClassRoom(classId)}`
                          : 'Registration and tutor time'}
                      </td>
                    </tr>
                  );
                }
                return (
                  <tr key={`${row.label}`}>
                    <th scope="row">
                      <span className="tt-period">{row.label}</span>
                      <span className="tt-time">{row.time}</span>
                    </th>
                    {row.cells.map((cell, index) => (
                      <td
                        key={`${row.label}-${WEEKDAYS[index]}`}
                        className={`tt-cell${index === todayIndex ? ' is-today' : ''}`}
                      >
                        {cell ? (
                          <div className={`tt-lesson ${demoSubjectTone[cell.subject] || ''}`}>
                            <span className="tt-subject">{cell.subject}</span>
                            <span className="tt-who">{cell.teacher}</span>
                            <span className="tt-room">{cell.room}</span>
                          </div>
                        ) : (
                          <span className="tt-free">Free</span>
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="rg-grid rg-grid-even">
        <section className="panel" aria-labelledby="rg-load-title">
          <div className="panel-head panel-head-flush">
            <div>
              <h2 className="panel-title" id="rg-load-title">
                {mode === 'class' ? 'Periods per week' : 'Classes taught'}
              </h2>
              <p className="panel-sub">
                {mode === 'class' ? `Across ${WEEKDAYS.length} teaching days` : `${teacher} · this week`}
              </p>
            </div>
          </div>
          <div className="panel-body">
            <ul className="bar-list">
              {load.map((row) => (
                <li key={row.subject}>
                  <span className="bar-label">
                    <span className={`subj-dot ${demoSubjectTone[row.subject] || ''}`} aria-hidden="true" />
                    {row.subject}
                  </span>
                  <span
                    className={`meter meter-subj ${demoSubjectTone[row.subject] || ''}`}
                    role="img"
                    aria-label={`${row.subject}: ${row.count} periods a week`}
                  >
                    <span style={{ width: `${(row.count / maxLoad) * 100}%` }} />
                  </span>
                  <span className="bar-value">{row.count}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="panel" aria-labelledby="rg-team-title">
          <div className="panel-head panel-head-flush">
            <div>
              <h2 className="panel-title" id="rg-team-title">
                Teaching team for {classId}
              </h2>
              <p className="panel-sub">One row per subject, with its teacher</p>
            </div>
          </div>
          <ul className="team-list">
            {team.map((row) => (
              <li key={row.subject}>
                <span className={`subj-dot ${demoSubjectTone[row.subject] || ''}`} aria-hidden="true" />
                <span className="team-subject">{row.subject}</span>
                <span className="person-name">{row.teacher}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};

export default RegistrarTimetable;
