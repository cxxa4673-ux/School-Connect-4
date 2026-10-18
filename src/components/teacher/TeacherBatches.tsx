import React from 'react';
import { CalendarDays, MessageCircle, Send, Users } from 'lucide-react';
import type { Batch, EnrolledStudent, Test } from '../../types';
import { teacherInitials, teacherSubjectTone } from './TeacherPortalShell';

interface TeacherBatchesProps {
  batches: Batch[];
  students: EnrolledStudent[];
  tests: Test[];
  isLinkedToInstitution: boolean;
  institutionName: string;
  /**
   * Wording for the "no campus yet" panel.
   *
   * The desk owns the sentence (it knows whether the account is independent or
   * merely waiting on a batch), so it passes the copy down rather than the
   * roster component inventing its own.
   */
  independentNote: string;
  independentActionLabel: string;
  batchFilter: string;
  onClearFilter: () => void;
  onAssignDrill: (batch: Batch) => void;
  onOpenChat: () => void;
  onOpenDoubts: () => void;
}

const batchCode = (batch: Batch) => {
  const digits = (batch.standardClass || '').replace(/[^0-9]/g, '').slice(0, 2);
  const letter = (batch.name || 'B').trim().charAt(0).toUpperCase();
  return `${digits}${letter}` || batch.name.slice(0, 2).toUpperCase();
};

const TeacherBatches: React.FC<TeacherBatchesProps> = ({
  batches,
  students,
  tests,
  isLinkedToInstitution,
  institutionName,
  independentNote,
  independentActionLabel,
  batchFilter,
  onClearFilter,
  onAssignDrill,
  onOpenChat,
  onOpenDoubts,
}) => {
  const [examFilter, setExamFilter] = React.useState('all');
  const [query, setQuery] = React.useState('');
  const [sort, setSort] = React.useState<'order' | 'size' | 'name'>('order');
  const [rosterBatch, setRosterBatch] = React.useState('');

  const showRoster = (batchId: string) => {
    setRosterBatch(batchId);
    window.setTimeout(() => {
      document.getElementById('roster')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 0);
  };

  const examOptions = Array.from(new Set(batches.map((batch) => batch.targetExam)));
  const visible = batches
    .filter((batch) => (batchFilter ? batch.id === batchFilter : true))
    .filter((batch) => (examFilter === 'all' ? true : batch.targetExam === examFilter))
    .filter((batch) => (query.trim() ? batch.name.toLowerCase().includes(query.trim().toLowerCase()) : true))
    .sort((a, b) => {
      if (sort === 'size') return (b.studentCount || 0) - (a.studentCount || 0);
      if (sort === 'name') return a.name.localeCompare(b.name);
      return 0;
    });

  const activeRosterFilter = rosterBatch || batchFilter;
  const roster = students
    .filter((student) => (activeRosterFilter ? student.batchId === activeRosterFilter : true))
    .filter((student) =>
      query.trim()
        ? (student.studentName || '').toLowerCase().includes(query.trim().toLowerCase()) ||
          (student.studentId || '').toLowerCase().includes(query.trim().toLowerCase())
        : true,
    );

  const nextTestFor = (batch: Batch) =>
    tests
      .filter(
        (test) =>
          Array.isArray(batch.assignedTests) && batch.assignedTests.includes(test.id),
      )
      .sort((a, b) => String(a.scheduledAt || '').localeCompare(String(b.scheduledAt || '')))[0];

  const subjectChip = (exam?: string) => `chip chip-${teacherSubjectTone(exam)}`;

  return (
    <div className="mt-0">
      <div className="toolbar" role="group" aria-label="Filter and sort batches">
        <div className="seg" role="group" aria-label="Exam">
          <button
            type="button"
            className="seg-btn"
            aria-pressed={examFilter === 'all'}
            onClick={() => setExamFilter('all')}
          >
            All <span>{batches.length}</span>
          </button>
          {examOptions.map((exam) => (
            <button
              key={exam}
              type="button"
              className="seg-btn"
              aria-pressed={examFilter === exam}
              onClick={() => setExamFilter(exam)}
            >
              {exam}
              <span>{batches.filter((batch) => batch.targetExam === exam).length}</span>
            </button>
          ))}
        </div>
        <div className="toolbar-field toolbar-grow">
          <label className="visually-hidden" htmlFor="batch-search">
            Search batches or students
          </label>
          <input
            id="batch-search"
            type="search"
            className="form-control form-control-sm"
            placeholder="Search a batch or a student"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="toolbar-field">
          <label htmlFor="batch-sort">Sort by</label>
          <select
            id="batch-sort"
            className="form-select form-select-sm"
            value={sort}
            onChange={(event) => setSort(event.target.value as typeof sort)}
          >
            <option value="order">Default order</option>
            <option value="name">Batch name</option>
            <option value="size">Batch size</option>
          </select>
        </div>
        {batchFilter && (
          <p className="toolbar-note">
            Filtering {batches.find((batch) => batch.id === batchFilter)?.name || 'one batch'} ·{' '}
            <button type="button" className="link-btn" onClick={onClearFilter}>
              Show all batches
            </button>
          </p>
        )}
      </div>

      {!isLinkedToInstitution ? (
        <div className="card-desk">
          <p className="card-eyebrow">Independent (no institution)</p>
          <p className="empty-note">{independentNote}</p>
          <div className="form-actions">
            <button type="button" className="btn btn-primary" onClick={onOpenChat}>
              <MessageCircle className="ic" aria-hidden="true" />
              {independentActionLabel}
            </button>
          </div>
        </div>
      ) : visible.length === 0 ? (
        <div className="card-desk">
          <p className="empty-note">
            {batches.length === 0
              ? `${institutionName || 'Your campus'} has not assigned a batch yet. They appear here as soon as an admin adds you.`
              : 'No batch matches this filter.'}
          </p>
          <div className="form-actions">
            <button type="button" className="btn btn-outline" onClick={onOpenChat}>
              Message a student or parent
            </button>
            <button type="button" className="btn btn-quiet" onClick={onOpenDoubts}>
              Open the doubt queue
            </button>
          </div>
        </div>
      ) : (
        <ul className="class-grid">
          {visible.map((batch) => {
            const batchRoster = students.filter((student) => student.batchId === batch.id);
            const nextTest = nextTestFor(batch);
            const assigned = Array.isArray(batch.assignedTests) ? batch.assignedTests.length : 0;
            return (
              <li className="class-col" key={batch.id}>
                <article className="class-card" aria-labelledby={`batch-${batch.id}`}>
                  <div className={`class-cover cover-${teacherSubjectTone(batch.targetExam)}`}>
                    <span className="class-code" aria-hidden="true">
                      {batchCode(batch)}
                    </span>
                    <span className="class-stage">{batch.targetExam}</span>
                    <svg
                      className="cover-art"
                      viewBox="0 0 200 120"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <g fill="none" stroke="currentColor" strokeWidth="1.2">
                        <circle cx="160" cy="58" r="34" />
                        <circle cx="160" cy="58" r="22" opacity=".7" />
                        <ellipse cx="160" cy="58" rx="46" ry="14" transform="rotate(-25 160 58)" />
                        <ellipse cx="160" cy="58" rx="46" ry="14" transform="rotate(35 160 58)" opacity=".7" />
                      </g>
                      <circle cx="160" cy="58" r="4" fill="currentColor" />
                    </svg>
                  </div>
                  <div className="class-body">
                    <h2 className="class-title" id={`batch-${batch.id}`}>
                      {batch.name}
                    </h2>
                    <p className="class-course">
                      {batch.standardClass} · {batch.targetExam}
                      {batch.schedule ? ` · ${batch.schedule}` : ''}
                    </p>
                    <dl className="class-facts">
                      <div>
                        <dt>Students</dt>
                        <dd>{batch.studentCount || batchRoster.length}</dd>
                      </div>
                      <div>
                        <dt>On roster</dt>
                        <dd>{batchRoster.length || '—'}</dd>
                      </div>
                      <div>
                        <dt>Tests</dt>
                        <dd>{assigned || '—'}</dd>
                      </div>
                    </dl>
                    <div className="class-avg">
                      <div>
                        <p className="class-avg-label">Class size</p>
                        <p className="class-avg-value">
                          {batch.studentCount || batchRoster.length}
                          <small>students</small>
                        </p>
                        <p className={`class-avg-diff ${batchRoster.length ? 'is-up' : ''}`}>
                          {batchRoster.length
                            ? `${batchRoster.length} verified on School-Connect`
                            : 'Waiting for the admin roster'}
                        </p>
                      </div>
                      <svg className="spark" viewBox="0 0 120 34" width="120" height="34" role="img" aria-label={`${assigned} tests assigned to this batch`}>
                        <path
                          d="M4 26 L26 22 L48 24 L71 16 L94 18 L116 10"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <circle cx="116" cy="10" r="4" />
                      </svg>
                    </div>
                    <p className="class-next">
                      <CalendarDays className="ic" aria-hidden="true" />
                      <span>
                        <span className="class-next-when">
                          {nextTest && nextTest.scheduledAt
                            ? new Date(nextTest.scheduledAt).toLocaleString([], {
                                weekday: 'short',
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : batch.schedule || 'No fixed slot published'}
                        </span>
                        <span className="class-next-topic">
                          {nextTest ? nextTest.title : 'Assign a practice drill from your bank'}
                        </span>
                      </span>
                    </p>
                  </div>
                  <div className="class-actions">
                    <button type="button" className="class-action" onClick={() => onAssignDrill(batch)}>
                      <Send className="ic" aria-hidden="true" />
                      Assign drill
                    </button>
                    <button type="button" className="class-action" onClick={onOpenDoubts}>
                      <MessageCircle className="ic" aria-hidden="true" />
                      Doubts
                    </button>
                    <button type="button" className="class-action" onClick={() => showRoster(batch.id)}>
                      <Users className="ic" aria-hidden="true" />
                      Roster
                    </button>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      <section className="card-desk mt-4" aria-labelledby="roster-title" id="roster">
        <header className="card-desk-head">
          <div>
            <p className="card-eyebrow">
              {activeRosterFilter
                ? batches.find((batch) => batch.id === activeRosterFilter)?.name || 'Batch roster'
                : 'Every batch you teach'}
            </p>
            <h2 id="roster-title" className="card-title">
              Student roster
            </h2>
          </div>
          <div className="d-flex align-items-center gap-2">
            <span className="pill pill-open">{roster.length} enrolled</span>
            {activeRosterFilter && (
              <button type="button" className="link-btn" onClick={() => setRosterBatch('')}>
                Show everyone
              </button>
            )}
          </div>
        </header>
        {roster.length === 0 ? (
          <p className="empty-note">
            {students.length === 0
              ? 'No verified student is on your batches yet. A student appears here after the campus enrols them and they sign in.'
              : 'No student matches this search.'}
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle roster-table">
              <caption className="visually-hidden">Students enrolled in your batches</caption>
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  <th scope="col">School-Connect ID</th>
                  <th scope="col">Batch</th>
                  <th scope="col">Enrolled</th>
                  <th scope="col" className="text-end">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {roster.map((student) => (
                  <tr key={`${student.batchId}-${student.studentId}`}>
                    <th scope="row">
                      <span className="person">
                        <span className="avatar av-2" aria-hidden="true">
                          {teacherInitials(student.studentName)}
                        </span>
                        <span className="person-name">{student.studentName}</span>
                      </span>
                    </th>
                    <td>
                      <span className="gb-type">{student.studentId}</span>
                    </td>
                    <td>{student.batchName || batches.find((batch) => batch.id === student.batchId)?.name || '—'}</td>
                    <td>
                      {student.enrolledAt
                        ? new Date(student.enrolledAt).toLocaleDateString([], {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '—'}
                    </td>
                    <td className="text-end">
                      <button type="button" className="btn btn-sm btn-outline" onClick={onOpenChat}>
                        <MessageCircle className="ic" aria-hidden="true" />
                        Message
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default TeacherBatches;
