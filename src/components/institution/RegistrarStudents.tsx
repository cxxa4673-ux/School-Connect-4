import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Download, Eye, Mail, Search, UserPlus, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { InstitutionPageHead, downloadCsv } from './InstitutionUi';
import { attendanceTone, Avatar, Meter, StatusPill, feePill } from './RegistrarBits';
import {
  demoClassRoom,
  demoCurrency,
  demoGradeStats,
  demoStudents,
  demoTodayTotals,
  demoHouseTone,
  type DemoStudent,
} from '../../data/registrarDemo';

const PAGE_SIZES = [15, 25, 50];

const csvFor = (rows: DemoStudent[]): string => {
  const head = ['Student', 'Admission no.', 'Class', 'House', 'Primary guardian', 'Phone', 'Attendance %', 'Fees', 'Balance', 'Status'];
  const lines = rows.map((row) =>
    [
      row.name,
      row.id,
      row.classId,
      row.house,
      row.guardianName,
      row.guardianPhone,
      row.attendancePct,
      row.feeState,
      row.feeDue,
      row.status,
    ]
      .map((value) => `"${String(value).replace(/"/g, '""')}"`)
      .join(','),
  );
  return [head.join(','), ...lines].join('\n');
};

const statusTone = (status: DemoStudent['status']): 'success' | 'warning' | 'info' =>
  status === 'Active' ? 'success' : status === 'On leave' ? 'info' : 'warning';

/**
 * The roster, in the template's own shape: six grade tiles, a filter bar, a
 * seven-column table and the "Showing 1–15 of 652" footer.
 *
 * The screen renders the demo campus's 652 pupils; the live screen for a real
 * school stays in `InstitutionStudentsLive.tsx`, unchanged.
 */
const RegistrarStudents: React.FC<{
  onOpenStudent: (studentId: string) => void;
  openStudentId?: string | null;
  /** Set when the dashboard's "Add student" button handed over. */
  openAddInitially?: boolean;
  /** What the topbar search box handed over, if anything. */
  initialQuery?: string;
}> = ({ onOpenStudent, openStudentId = null, openAddInitially = false, initialQuery = '' }) => {
  const { institution } = useApp();
  const seeded = useMemo(() => demoStudents(), []);
  const grades = useMemo(() => demoGradeStats(), []);
  /** Rows added on this device — a demo campus is not written back. */
  const [added, setAdded] = useState<DemoStudent[]>([]);
  const students = useMemo(() => [...added, ...seeded], [added, seeded]);
  const [addOpen, setAddOpen] = useState(openAddInitially);
  const [draft, setDraft] = useState({ name: '', grade: '7', section: 'A', guardian: '', relation: 'Mother' });

  useEffect(() => {
    if (openAddInitially) setAddOpen(true);
  }, [openAddInitially]);

  // The topbar search is the same box this table filters by.
  useEffect(() => {
    setQuery(initialQuery);
    setPage(1);
  }, [initialQuery]);

  const [query, setQuery] = useState(initialQuery);
  const [grade, setGrade] = useState('');
  const [section, setSection] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);

  const sections = useMemo(
    () =>
      [...new Set(students.map((row) => row.section))]
        .filter((letter) => letter)
        .sort(),
    [students],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return students.filter((row) => {
      if (grade && String(row.grade) !== grade) return false;
      if (section && row.section !== section) return false;
      if (status && row.status !== status) return false;
      if (!needle) return true;
      return (
        row.name.toLowerCase().includes(needle) ||
        (row.sortName || '').toLowerCase().includes(needle) ||
        row.id.toLowerCase().includes(needle) ||
        row.guardianName.toLowerCase().includes(needle)
      );
    });
  }, [students, query, grade, section, status]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);
  const from = filtered.length === 0 ? 0 : (current - 1) * pageSize + 1;
  const to = Math.min(filtered.length, current * pageSize);
  const rows = filtered.slice(from - 1, to);
  const today = demoTodayTotals();

  const pageNumbers = useMemo(() => {
    if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1);
    if (current <= 3) return [1, 2, 3, 4, 'gap', pages] as const;
    if (current >= pages - 2) return [1, 'gap', pages - 3, pages - 2, pages - 1, pages] as const;
    return [1, 'gap', current - 1, current, current + 1, 'gap', pages] as const;
  }, [pages, current]);

  const clearFilters = () => {
    setQuery('');
    setGrade('');
    setSection('');
    setStatus('');
    setPage(1);
  };

  return (
    <div className="inst-stack">
      <InstitutionPageHead
        eyebrow={`Dashboard / Students · ${institution.name || 'Campus'}`}
        title="Students"
        sub={`${students.length} students on the roster across ${grades.length} grades.`}
        actions={
          <>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => downloadCsv('students.csv', csvFor(filtered))}
              disabled={filtered.length === 0}
            >
              <Download size={16} aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setAddOpen(true)}>
              <UserPlus size={16} aria-hidden="true" />
              <span>Add student</span>
            </button>
          </>
        }
      />

      <section className="grade-strip" aria-label="Students by grade">
        {grades.map((row) => (
          <button
            key={row.grade}
            type="button"
            className={`grade-tile inst-grade-tile${grade === String(row.grade) ? ' is-active' : ''}`}
            aria-pressed={grade === String(row.grade)}
            onClick={() => {
              setGrade(grade === String(row.grade) ? '' : String(row.grade));
              setPage(1);
            }}
          >
            <span className="grade-tile-label">Grade {row.grade}</span>
            <span className="grade-tile-value">{row.students}</span>
            <span className="grade-tile-meta">{row.todayPct}% in today</span>
          </button>
        ))}
      </section>

      <section className="panel" aria-labelledby="rg-roster-title">
        <div className="panel-head panel-head-flush">
          <div>
            <h2 className="panel-title" id="rg-roster-title">
              All students
            </h2>
            <p className="panel-sub">
              {filtered.length === students.length
                ? `${students.length} pupils on roll · ${today.pct}% in school today`
                : `${filtered.length} of ${students.length} pupils match these filters`}
            </p>
          </div>
          <div className="panel-tools">
            <button type="button" className="btn btn-link btn-clear" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        </div>

        <div className="panel-body">
          <div className="filter-bar">
            <div className="filter-search">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                className="form-control"
                placeholder="Name, admission no. or guardian"
                aria-label="Search students"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div className="filter-field">
              <label htmlFor="rg-grade">Grade</label>
              <select
                id="rg-grade"
                className="form-select"
                aria-label="Filter roster by batch"
                value={grade}
                onChange={(event) => {
                  setGrade(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All grades</option>
                {grades.map((row) => (
                  <option key={row.grade} value={String(row.grade)}>
                    Grade {row.grade}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-field">
              <label htmlFor="rg-section">Section</label>
              <select
                id="rg-section"
                className="form-select"
                value={section}
                onChange={(event) => {
                  setSection(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All</option>
                {sections.map((letter) => (
                  <option key={letter} value={letter}>
                    {letter}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-field">
              <label htmlFor="rg-status">Status</label>
              <select
                id="rg-status"
                className="form-select"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Any status</option>
                {['Active', 'Pending', 'On leave'].map((label) => (
                  <option key={label} value={label}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="table-wrap table-responsive">
          <table className="table-data rg-roster">
            <caption className="visually-hidden">Campus roster</caption>
            <thead>
              <tr>
                <th scope="col">Student</th>
                <th scope="col">Class</th>
                <th scope="col">House</th>
                <th scope="col">Primary guardian</th>
                <th scope="col">Attendance</th>
                <th scope="col">Fees</th>
                <th scope="col">Status</th>
                <th scope="col" className="cell-actions">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr className="empty-row">
                  <td colSpan={8}>
                    <div className="empty">
                      <p className="empty-title">No student matches</p>
                      <p>Try a shorter search, or clear the grade and section filters.</p>
                      <button type="button" className="btn btn-outline-secondary btn-sm" onClick={clearFilters}>
                        Clear filters
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const fees = feePill(row.feeState);
                  return (
                    <tr key={row.id}>
                      <td>
                        {/* The row's own control is the View icon in the last
                            column, exactly like the template — the name cell
                            stays text so one pupil is one control, not two. */}
                        <span className="person">
                          <Avatar name={row.name} tone={row.avatarTone} />
                          <span>
                            <span className="person-name">{row.sortName || row.name}</span>
                            <span className="person-meta">{row.id}</span>
                          </span>
                        </span>
                      </td>
                      <td>
                        <span className="class-tag">{row.classId}</span>
                      </td>
                      <td>
                        <span className={`house ${demoHouseTone(row.house)}`}>{row.house}</span>
                      </td>
                      <td>
                        <span className="person-name">{row.guardianName}</span>
                        <span className="person-meta">{row.guardianPhone}</span>
                      </td>
                      <td>
                        <span className="att">
                          <Meter
                            value={row.attendancePct}
                            tone={attendanceTone(row.attendancePct)}
                            label={`${row.name} attendance`}
                          />
                          <span className="num">{row.attendancePct.toFixed(1)}%</span>
                        </span>
                      </td>
                      <td>
                        <StatusPill tone={fees.tone}>{fees.label}</StatusPill>
                        <span className="cell-sub">{row.feeDue > 0 ? `${demoCurrency(row.feeDue)} due` : 'No balance'}</span>
                      </td>
                      <td>
                        <StatusPill tone={statusTone(row.status)}>{row.status}</StatusPill>
                      </td>
                      <td className="cell-actions">
                        <div className="row-actions">
                          {/* A real link, so the record is addressable and the
                              sweep/back-button behave — the click opens the
                              sheet in place instead of leaving the roster. */}
                          <a
                            className="icon-btn icon-btn-sm"
                            href={`?view=institution-students&student=${row.id}`}
                            onClick={(event) => {
                              event.preventDefault();
                              onOpenStudent(row.id);
                            }}
                            aria-label={`View ${row.name}`}
                          >
                            <Eye size={16} aria-hidden="true" />
                          </a>
                          <a
                            className="icon-btn icon-btn-sm"
                            href={`mailto:${row.guardianName.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`}
                            aria-label={`Email ${row.guardianName}`}
                          >
                            <Mail size={16} aria-hidden="true" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="table-foot">
          <div className="page-size">
            <label htmlFor="rg-page-size">Rows per page</label>
            <select
              id="rg-page-size"
              className="form-select form-select-sm"
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
          <div className="pager-wrap">
            <p className="pager-info">
              Showing <strong>{from}</strong>–<strong>{to}</strong> of <strong>{filtered.length}</strong>
            </p>
            <nav aria-label="Roster pages">
              <ul className="pager">
                <li>
                  <button type="button" className="pager-btn" onClick={() => setPage(1)} disabled={current <= 1} aria-label="First page">
                    <ChevronsLeft size={16} aria-hidden="true" />
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className="pager-btn"
                    onClick={() => setPage(current - 1)}
                    disabled={current <= 1}
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={16} aria-hidden="true" />
                  </button>
                </li>
                {pageNumbers.map((entry, index) =>
                  entry === 'gap' ? (
                    <li key={`gap-${index}`}>
                      <span className="pager-gap">…</span>
                    </li>
                  ) : (
                    <li key={entry}>
                      <button
                        type="button"
                        className={`pager-btn${entry === current ? ' is-current' : ''}`}
                        aria-current={entry === current ? 'page' : undefined}
                        onClick={() => setPage(Number(entry))}
                      >
                        {entry}
                      </button>
                    </li>
                  ),
                )}
                <li>
                  <button
                    type="button"
                    className="pager-btn"
                    onClick={() => setPage(current + 1)}
                    disabled={current >= pages}
                    aria-label="Next page"
                  >
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </li>
                <li>
                  <button type="button" className="pager-btn" onClick={() => setPage(pages)} disabled={current >= pages} aria-label="Last page">
                    <ChevronsRight size={16} aria-hidden="true" />
                  </button>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      </section>

      {(() => {
        const student = openStudentId
          ? students.find((row) => row.id.toUpperCase() === openStudentId.toUpperCase())
          : null;
        if (!student) return null;
        const fees = feePill(student.feeState);
        return (
          <div className="modal fade show rg-sheet" style={{ display: 'block' }} role="dialog" aria-modal="true" aria-labelledby="rg-sheet-title">
            <div className="modal-dialog modal-dialog-centered modal-lg">
              <div className="modal-content">
                <div className="modal-header">
                  <h2 className="modal-title" id="rg-sheet-title">
                    Student record
                  </h2>
                  <button type="button" className="icon-btn" onClick={() => onOpenStudent('')} aria-label="Close">
                    <X aria-hidden="true" />
                  </button>
                </div>
                <div className="modal-body p-0">
                  <div className="profile-head">
                    <div className="profile-id">
                      <Avatar name={student.name} tone={student.avatarTone} size="lg" />
                      <div>
                        <p className="profile-tags">
                          <span className="class-tag">{student.classId}</span>
                          <span className={`house ${demoHouseTone(student.house)}`}>{student.house}</span>
                          <span className="mono">{student.id}</span>
                        </p>
                        <h3 className="profile-name">{student.name}</h3>
                        <p className="profile-meta">
                          Admitted {student.admittedOn.split('-').reverse().join(' / ')} · {student.status}
                        </p>
                      </div>
                    </div>
                    <dl className="profile-stats">
                      <div>
                        <dt>Attendance</dt>
                        <dd>{student.attendancePct.toFixed(1)}%</dd>
                      </div>
                      <div>
                        <dt>Fees</dt>
                        <dd>{student.feeDue > 0 ? demoCurrency(student.feeDue) : 'Clear'}</dd>
                      </div>
                      <div>
                        <dt>Documents</dt>
                        <dd>{student.documents === 'complete' ? 'Complete' : '2 missing'}</dd>
                      </div>
                    </dl>
                  </div>
                  <dl className="detail-list">
                    <div>
                      <dt>Primary guardian</dt>
                      <dd>
                        {student.guardianName} · {student.guardianRelation}
                      </dd>
                    </div>
                    <div>
                      <dt>Phone</dt>
                      <dd className="mono">{student.guardianPhone}</dd>
                    </div>
                    <div>
                      <dt>Fee status</dt>
                      <dd>
                        <StatusPill tone={fees.tone}>{fees.label}</StatusPill>{' '}
                        {student.feeDue > 0 ? <span className="cell-sub is-danger">{demoCurrency(student.feeDue)} due</span> : null}
                      </dd>
                    </div>
                    <div>
                      <dt>School day</dt>
                      <dd>Registration 08:30–08:45 · {demoClassRoom(student.classId)}</dd>
                    </div>
                  </dl>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => onOpenStudent('')}>
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {addOpen ? (
        <div className="modal fade show" style={{ display: 'block' }} role="dialog" aria-modal="true" aria-labelledby="rg-add-title">
          <div className="modal-dialog modal-dialog-centered">
            <form
              className="modal-content"
              onSubmit={(event) => {
                event.preventDefault();
                const name = draft.name.trim();
                if (!name) return;
                const gradeNo = Number(draft.grade);
                const next: DemoStudent = {
                  id: `HV-${26000 + seeded.length + added.length + 1}`,
                  name,
                  // Typed in the usual order, filed the way the roster files:
                  // "Last, First" when the family name is there to use.
                  sortName: name.includes(' ')
                    ? `${name.split(/\s+/).slice(-1)[0]}, ${name.split(/\s+/).slice(0, -1).join(' ')}`
                    : name,
                  grade: gradeNo,
                  section: draft.section,
                  classId: `${draft.grade}${draft.section}`,
                  classLabel: `${draft.grade}${draft.section}`,
                  house: 'Compass',
                  guardianName: draft.guardian.trim() || 'Guardian not added',
                  guardianRelation: draft.relation as DemoStudent['guardianRelation'],
                  guardianPhone: '(902) 555-0100',
                  attendancePct: 100,
                  feeState: 'paid',
                  feeDue: 0,
                  status: 'Pending',
                  admittedOn: new Date().toISOString().slice(0, 10),
                  documents: 'missing',
                  roll: added.length + 1,
                  avatarTone: 3,
                };
                setAdded((current) => [next, ...current]);
                setAddOpen(false);
                setDraft({ name: '', grade: '7', section: 'A', guardian: '', relation: 'Mother' });
                setPage(1);
                setQuery('');
              }}
            >
              <div className="modal-header">
                <h2 className="modal-title" id="rg-add-title">
                  Add student
                </h2>
                <button type="button" className="icon-btn" onClick={() => setAddOpen(false)} aria-label="Close">
                  <X aria-hidden="true" />
                </button>
              </div>
              <div className="modal-body">
                <div className="inst-stack" style={{ gap: 12 }}>
                  <div>
                    <label className="form-label" htmlFor="rg-add-name">
                      Student name
                    </label>
                    <input
                      id="rg-add-name"
                      className="form-control"
                      placeholder="Full name"
                      value={draft.name}
                      onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                      autoFocus
                    />
                  </div>
                  <div className="rg-form-row">
                    <div>
                      <label className="form-label" htmlFor="rg-add-grade">
                        Grade
                      </label>
                      <select
                        id="rg-add-grade"
                        className="form-select"
                        value={draft.grade}
                        onChange={(event) => setDraft({ ...draft, grade: event.target.value })}
                      >
                        {[7, 8, 9, 10, 11, 12].map((value) => (
                          <option key={value} value={String(value)}>
                            Grade {value}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="form-label" htmlFor="rg-add-section">
                        Section
                      </label>
                      <select
                        id="rg-add-section"
                        className="form-select"
                        value={draft.section}
                        onChange={(event) => setDraft({ ...draft, section: event.target.value })}
                      >
                        {['A', 'B', 'C', 'D'].map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="rg-form-row">
                    <div>
                      <label className="form-label" htmlFor="rg-add-guardian">
                        Primary guardian
                      </label>
                      <input
                        id="rg-add-guardian"
                        className="form-control"
                        placeholder="Guardian name"
                        value={draft.guardian}
                        onChange={(event) => setDraft({ ...draft, guardian: event.target.value })}
                      />
                    </div>
                    <div>
                      <label className="form-label" htmlFor="rg-add-relation">
                        Relationship
                      </label>
                      <select
                        id="rg-add-relation"
                        className="form-select"
                        value={draft.relation}
                        onChange={(event) => setDraft({ ...draft, relation: event.target.value })}
                      >
                        {['Mother', 'Father', 'Guardian'].map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <p className="form-note">
                    Demo campus: the new pupil appears at the top of the roster for this session and every tile
                    above counts them. Nothing leaves the browser.
                  </p>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setAddOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={!draft.name.trim()}>
                  Add student
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default RegistrarStudents;
