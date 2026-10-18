import React from 'react';
import { BarChart3, BookOpen, CalendarDays, FileText, MessageCircle } from 'lucide-react';
import type { Batch, EnrolledStudent, Test, TestAttempt } from '../../types';
import { teacherSubjectTone } from './TeacherPortalShell';

interface TeacherBatchesProps {
  batches: Batch[];
  students: EnrolledStudent[];
  tests: Test[];
  /** Submitted papers, so the card can state the class average it reports. */
  attempts: TestAttempt[];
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
  onOpenChat: () => void;
  onOpenDoubts: () => void;
  /* The template's three card actions (classes.html): Gradebook, Plans,
     Report. Each opens the real screen; none of them is a decorative label. */
  onOpenGradebook: () => void;
  onOpenPlans: () => void;
  onOpenReport: () => void;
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
  attempts,
  isLinkedToInstitution,
  institutionName,
  independentNote,
  independentActionLabel,
  batchFilter,
  onClearFilter,
  onOpenChat,
  onOpenDoubts,
  onOpenGradebook,
  onOpenPlans,
  onOpenReport,
}) => {
  const [examFilter, setExamFilter] = React.useState('all');
  const [query, setQuery] = React.useState('');
  const [sort, setSort] = React.useState<'order' | 'size' | 'name'>('order');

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

  /** Percentage a submitted paper scored, or null when it carries no marks. */
  const paperPercent = (attempt: TestAttempt): number | null => {
    if (typeof attempt.accuracy === 'number' && Number.isFinite(attempt.accuracy)) {
      return attempt.accuracy;
    }
    if (attempt.maxScore > 0) return (attempt.score / attempt.maxScore) * 100;
    return null;
  };

  /**
   * The template draws a sparkline of assessment averages beside the class
   * average (classes.html). It is real here too: one point per paper that has
   * marked attempts from this batch's roster, oldest first. Fewer than two
   * papers means there is no line to draw, and no glyph is invented to fill
   * the hole.
   */
  const sparkFor = (attemptPercents: Map<string, number[]>) => {
    const series = Array.from(attemptPercents.entries())
      .map(([testId, values]) => {
        const test = tests.find((candidate) => candidate.id === testId);
        const value =
          Math.round((values.reduce((sum, item) => sum + item, 0) / values.length) * 10) / 10;
        return {
          value,
          when: String(test?.scheduledAt || test?.createdAt || ''),
        };
      })
      .filter((point) => Number.isFinite(point.value))
      .sort((a, b) => a.when.localeCompare(b.when));
    if (series.length < 2) return null;
    const values = series.map((point) => point.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const x = (index: number) => 4 + (index * 112) / (series.length - 1);
    const y = (value: number) =>
      max === min ? 17 : Math.round((6 + ((max - value) / (max - min)) * 22) * 10) / 10;
    const points = series.map((point, index) => `${x(index)} ${y(point.value)}`);
    return {
      d: `M${points[0]} L${points.slice(1).join(' L')}`,
      lastX: x(series.length - 1),
      lastY: y(series[series.length - 1].value),
      label: series.map((point) => `${point.value}%`).join(', '),
    };
  };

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
            placeholder="Search a batch"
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
            const rosterIds = new Set(batchRoster.map((student) => student.studentId));
            const batchAttempts = attempts.filter(
              (attempt) =>
                attempt.userSchoolConnectId && rosterIds.has(attempt.userSchoolConnectId),
            );
            const marks = batchAttempts
              .map(paperPercent)
              .filter((value): value is number => value !== null);
            const perTest = new Map<string, number[]>();
            batchAttempts.forEach((attempt) => {
              const value = paperPercent(attempt);
              if (value === null) return;
              const bucket = perTest.get(attempt.testId) || [];
              bucket.push(value);
              perTest.set(attempt.testId, bucket);
            });
            const spark = sparkFor(perTest);
            const classAverage = marks.length
              ? Math.round((marks.reduce((sum, value) => sum + value, 0) / marks.length) * 10) / 10
              : null;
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
                        <dt>Verified</dt>
                        <dd>{batchRoster.length || '—'}</dd>
                      </div>
                      <div>
                        <dt>Papers</dt>
                        <dd>{assigned || '—'}</dd>
                      </div>
                    </dl>
                    <div className="class-avg">
                      <div>
                        <p className="class-avg-label">Class average</p>
                        <p className="class-avg-value">
                          {classAverage === null ? '—' : classAverage}
                          {classAverage !== null && <small>%</small>}
                        </p>
                        <p className={`class-avg-diff ${classAverage === null ? '' : 'is-up'}`}>
                          {classAverage === null
                            ? 'No marked paper yet'
                            : `from ${marks.length} marked paper${marks.length === 1 ? '' : 's'}`}
                        </p>
                      </div>
                      {spark && (
                        <svg
                          className="spark"
                          viewBox="0 0 120 34"
                          width="120"
                          height="34"
                          role="img"
                          aria-label={`Assessment averages this term: ${spark.label}`}
                        >
                          <path
                            d={spark.d}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <circle cx={spark.lastX} cy={spark.lastY} r={4} />
                        </svg>
                      )}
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
                          {nextTest ? nextTest.title : 'No paper scheduled yet'}
                        </span>
                      </span>
                    </p>
                  </div>
                  {/* The template's own three actions (classes.html). The
                      roster table that used to sit below this grid was an
                      invention — nobody asked for a second student list, and
                      every row of it is already in the Gradebook. */}
                  <div className="class-actions">
                    <button type="button" className="class-action" onClick={onOpenGradebook}>
                      <BookOpen className="ic" aria-hidden="true" />
                      Gradebook
                    </button>
                    <button type="button" className="class-action" onClick={onOpenPlans}>
                      <FileText className="ic" aria-hidden="true" />
                      Plans
                    </button>
                    <button type="button" className="class-action" onClick={onOpenReport}>
                      <BarChart3 className="ic" aria-hidden="true" />
                      Report
                    </button>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default TeacherBatches;
