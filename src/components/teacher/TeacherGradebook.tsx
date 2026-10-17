import React from 'react';
import { Download, GraduationCap } from 'lucide-react';
import type { Batch, EnrolledStudent, Test, TestAttempt } from '../../types';
import { teacherInitials } from './TeacherPortalShell';

interface TeacherGradebookProps {
  batches: Batch[];
  students: EnrolledStudent[];
  tests: Test[];
  attempts: TestAttempt[];
}

interface Cell {
  percent: number | null;
  attempt: TestAttempt | null;
}

const pct = (attempt: TestAttempt): number | null => {
  if (typeof attempt.accuracy === 'number' && Number.isFinite(attempt.accuracy)) {
    return Math.round(attempt.accuracy);
  }
  if (attempt.maxScore > 0) {
    return Math.round((attempt.score / attempt.maxScore) * 100);
  }
  return null;
};

const csvCell = (value: string | number | null) => {
  const text = value === null ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const TeacherGradebook: React.FC<TeacherGradebookProps> = ({
  batches,
  students,
  tests,
  attempts,
}) => {
  const [batchId, setBatchId] = React.useState('');
  const [msg, setMsg] = React.useState<string | null>(null);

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

  /** Attempts by this roster, keyed by student id. */
  const rosterAttempts = React.useMemo(() => {
    const ids = new Set(roster.map((student) => student.studentId));
    const map = new Map<string, TestAttempt[]>();
    for (const attempt of attempts) {
      const studentId = attempt.userSchoolConnectId;
      if (!studentId || !ids.has(studentId)) continue;
      const list = map.get(studentId) || [];
      list.push(attempt);
      map.set(studentId, list);
    }
    return map;
  }, [attempts, roster]);

  /** Columns are the teacher's tests that actually received a batch attempt. */
  const columns = React.useMemo(() => {
    const ids = new Set<string>();
    rosterAttempts.forEach((list) => list.forEach((attempt) => ids.add(attempt.testId)));
    return tests.filter((test) => ids.has(test.id));
  }, [rosterAttempts, tests]);

  const cellFor = (studentId: string, testId: string): Cell => {
    const attempt =
      rosterAttempts.get(studentId)?.find((row) => row.testId === testId) || null;
    return { attempt, percent: attempt ? pct(attempt) : null };
  };

  const rowAverage = (studentId: string): number | null => {
    const values = columns
      .map((test) => cellFor(studentId, test.id).percent)
      .filter((value): value is number => value !== null);
    if (!values.length) return null;
    return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  };

  const columnAverage = (testId: string): number | null => {
    const values = roster
      .map((student) => cellFor(student.studentId, testId).percent)
      .filter((value): value is number => value !== null);
    if (!values.length) return null;
    return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  };

  const classAverage = (): number | null => {
    const values = roster
      .map((student) => rowAverage(student.studentId))
      .filter((value): value is number => value !== null);
    if (!values.length) return null;
    return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  };

  const exportCsv = () => {
    if (!batch) return;
    const header = ['Student', 'School-Connect ID', ...columns.map((test) => test.title), 'Average'];
    const rows = roster.map((student) => [
      student.studentName,
      student.studentId,
      ...columns.map((test) => cellFor(student.studentId, test.id).percent),
      rowAverage(student.studentId),
    ]);
    const footer = ['Batch average', '', ...columns.map((test) => columnAverage(test.id)), classAverage()];
    const csv = [header, ...rows, footer].map((row) => row.map(csvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gradebook-${batch.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setMsg(`Exported ${roster.length} student${roster.length === 1 ? '' : 's'} to CSV.`);
    window.setTimeout(() => setMsg(null), 3500);
  };

  if (batches.length === 0) {
    return (
      <section className="card-desk" aria-labelledby="gradebook-title">
        <header className="card-desk-head">
          <div>
            <p className="card-eyebrow">Marks</p>
            <h2 id="gradebook-title" className="card-title">
              Gradebook
            </h2>
          </div>
        </header>
        <p className="empty-note">
          A gradebook appears once a batch is assigned to you. Marks come from the tests your
          students actually submit — nothing is entered by hand and nothing is estimated.
        </p>
      </section>
    );
  }

  return (
    <section className="card-desk" aria-labelledby="gradebook-title">
      <header className="card-desk-head">
        <div>
          <p className="card-eyebrow">Marks</p>
          <h2 id="gradebook-title" className="card-title">
            Gradebook
          </h2>
        </div>
        <button
          type="button"
          className="btn btn-outline"
          onClick={exportCsv}
          disabled={roster.length === 0 || columns.length === 0}
          title="Download this gradebook as a CSV file"
        >
          <Download className="ic" aria-hidden="true" />
          Export CSV
        </button>
      </header>

      <p className="gb-bank-lede">
        Every cell is a submitted attempt&rsquo;s accuracy on one of your tests. A dash means the
        student has not attempted that test — it is never treated as a zero.
      </p>

      {msg && (
        <p role="status" className="gb-bank-msg">
          {msg}
        </p>
      )}

      <div className="toolbar toolbar-inset">
        <div className="toolbar-field">
          <label className="toolbar-label" htmlFor="gradebook-batch">
            Batch
          </label>
          <select
            id="gradebook-batch"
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
        <p className="toolbar-status" role="status">
          {roster.length} student{roster.length === 1 ? '' : 's'} · {columns.length}{' '}
          assessed test{columns.length === 1 ? '' : 's'}
        </p>
      </div>

      {roster.length === 0 ? (
        <p className="empty-note">This batch has no enrolled students yet.</p>
      ) : columns.length === 0 ? (
        <p className="empty-note">
          No attempt from this batch yet. As soon as a student submits one of your tests, its marks
          column appears here.
        </p>
      ) : (
        <>
          <div className="row g-4 mb-3">
            <div className="col-sm-4">
              <div className="gb-metric">
                <p className="card-eyebrow">Batch average</p>
                <p className="gb-metric-value">{classAverage() === null ? '—' : `${classAverage()}%`}</p>
              </div>
            </div>
            <div className="col-sm-4">
              <div className="gb-metric">
                <p className="card-eyebrow">Students with marks</p>
                <p className="gb-metric-value">
                  {roster.filter((student) => rowAverage(student.studentId) !== null).length}
                  <span className="gb-metric-of"> / {roster.length}</span>
                </p>
              </div>
            </div>
            <div className="col-sm-4">
              <div className="gb-metric">
                <p className="card-eyebrow">Attempts recorded</p>
                <p className="gb-metric-value">{rosterAttempts.size ? Array.from(rosterAttempts.values()).reduce((sum, list) => sum + list.length, 0) : 0}</p>
              </div>
            </div>
          </div>

          <div className="table-responsive">
            <table className="table gb-grade-table align-middle">
              <caption className="visually-hidden">
                {batch?.name} gradebook: each column is one of your tests, each cell the accuracy of
                that student&rsquo;s submitted attempt
              </caption>
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  {columns.map((test) => (
                    <th scope="col" key={test.id} title={test.title}>
                      <span className="gb-grade-col">{test.title}</span>
                    </th>
                  ))}
                  <th scope="col" className="text-end">
                    Average
                  </th>
                </tr>
              </thead>
              <tbody>
                {roster.map((student) => {
                  const average = rowAverage(student.studentId);
                  return (
                    <tr key={student.studentId}>
                      <th scope="row" className="gb-grade-student">
                        <span className="avatar av-0" aria-hidden="true">
                          {teacherInitials(student.studentName)}
                        </span>
                        <span className="gb-grade-name">
                          {student.studentName}
                          <span className="gb-grade-id">{student.studentId}</span>
                        </span>
                      </th>
                      {columns.map((test) => {
                        const { percent } = cellFor(student.studentId, test.id);
                        return (
                          <td key={test.id} className={percent === null ? 'gb-grade-empty' : undefined}>
                            {percent === null ? '—' : `${percent}%`}
                          </td>
                        );
                      })}
                      <td className="text-end gb-grade-avg">
                        {average === null ? '—' : `${average}%`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Batch average</th>
                  {columns.map((test) => (
                    <td key={test.id}>{columnAverage(test.id) === null ? '—' : `${columnAverage(test.id)}%`}</td>
                  ))}
                  <td className="text-end">{classAverage() === null ? '—' : `${classAverage()}%`}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <p className="card-foot-note">
            <GraduationCap className="ic" aria-hidden="true" />
            Accuracy is the figure the server recorded for each submission; the batch average is the
            mean of the student averages shown above.
          </p>
        </>
      )}
    </section>
  );
};

export default TeacherGradebook;
