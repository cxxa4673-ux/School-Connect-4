import React from 'react';
import { ClipboardList, Plus, Save, Trash2 } from 'lucide-react';
import type { Batch, EnrolledStudent } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  newId,
  readTeacherRecords,
  rubricTotal,
  todayKey,
  writeTeacherRecords,
  type Assignment,
  type AssignmentCriterion,
  type AssignmentStatus,
} from '../../lib/teacherRecords';
import { teacherInitials } from './TeacherPortalShell';
import {
  createAssignmentOnServer,
  deleteAssignmentOnServer,
  fetchClassroom,
  isOfflineOnly,
  saveAssignmentMark,
  toLocalAssignments,
} from '../../services/teacherClassroomService';

interface TeacherAssignmentsProps {
  batches: Batch[];
  students: EnrolledStudent[];
}

const STATUS_LABEL: Record<AssignmentStatus, string> = {
  pending: 'Not submitted',
  submitted: 'Submitted',
  graded: 'Graded',
};

const blankCriterion = (index: number): AssignmentCriterion => ({
  id: newId('crit'),
  label: `Criterion ${index}`,
  maxMarks: 5,
});

const TeacherAssignments: React.FC<TeacherAssignmentsProps> = ({ batches, students }) => {
  const { currentUser } = useApp();
  const [records, setRecords] = React.useState(() => readTeacherRecords(currentUser.id));
  const [selectedId, setSelectedId] = React.useState('');

  const [title, setTitle] = React.useState('');
  const [batchId, setBatchId] = React.useState(batches[0]?.id || '');
  const [subject, setSubject] = React.useState('Physics');
  const [dueDate, setDueDate] = React.useState('');
  const [instructions, setInstructions] = React.useState('');
  const [criteria, setCriteria] = React.useState<AssignmentCriterion[]>([blankCriterion(1)]);
  const [msg, setMsg] = React.useState<{ text: string; kind: 'ok' | 'err' } | null>(null);
  const [storage, setStorage] = React.useState<'checking' | 'account' | 'local'>('checking');
  const profile = React.useMemo(
    () => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }),
    [currentUser.id, currentUser.email, currentUser.role],
  );

  const flash = (text: string, kind: 'ok' | 'err' = 'ok') => {
    setMsg({ text, kind });
    window.setTimeout(() => setMsg(null), 4000);
  };

  React.useEffect(() => {
    let active = true;
    (async () => {
      const result = await fetchClassroom(profile);
      if (!active) return;
      if (!result.ok || !result.data) {
        setStorage('local');
        return;
      }
      const shared = toLocalAssignments(result.data);
      const sharedIds = new Set(shared.map((item) => item.id));

      // Local-only assignments created while the server was unreachable are
      // pushed now, in order. A rejected one stays local and says so.
      const pending = records.assignments.filter((item) => item.pendingSync);
      const synced: Assignment[] = [];
      for (const item of pending) {
        const pushed = await createAssignmentOnServer(
          {
            batchId: item.batchId,
            title: item.title,
            subject: item.subject,
            instructions: item.instructions,
            dueDate: item.dueDate,
            criteria: item.criteria,
          },
          profile,
        );
        if (pushed.ok && pushed.data?.assignment) {
          const server = pushed.data.assignment;
          synced.push({
            ...item,
            id: server.id,
            createdAt: server.created_at || item.createdAt,
            pendingSync: false,
          });
          sharedIds.add(server.id);
        } else {
          synced.push(item);
        }
      }

      const merged = [
        ...shared,
        ...synced.filter((item) => !sharedIds.has(item.id)),
        // Anything else local that is not pending was already on the server.
        ...records.assignments.filter((item) => !item.pendingSync && !sharedIds.has(item.id) && !synced.some((row) => row.id === item.id)),
      ];
      const next = { ...records, assignments: merged };
      setRecords(next);
      writeTeacherRecords(currentUser.id, next);
      setStorage('account');
    })();
    return () => {
      active = false;
    };
    // Runs once per signed-in account; later writes update the same store.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id]);

  const selected = records.assignments.find((item) => item.id === selectedId) || null;
  const selectedBatch = selected ? batches.find((item) => item.id === selected.batchId) : null;
  const selectedRoster = selected
    ? students
        .filter((student) => student.batchId === selected.batchId)
        .sort((a, b) => a.studentName.localeCompare(b.studentName))
    : [];

  const persist = (assignments: Assignment[]) => {
    const next = { ...records, assignments };
    setRecords(next);
    writeTeacherRecords(currentUser.id, next);
  };

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return flash('Give the assignment a title first.', 'err');
    if (!batchId) return flash('Pick the batch this assignment is for.', 'err');
    const cleanCriteria = criteria
      .filter((criterion) => criterion.label.trim() && Number(criterion.maxMarks) > 0)
      .map((criterion) => ({ ...criterion, label: criterion.label.trim(), maxMarks: Number(criterion.maxMarks) }));
    if (!cleanCriteria.length) return flash('Add at least one rubric criterion with marks.', 'err');

    const assignment: Assignment = {
      id: newId('asg'),
      batchId,
      title: title.trim(),
      subject,
      instructions: instructions.trim(),
      dueDate,
      criteria: cleanCriteria,
      records: {},
      createdAt: new Date().toISOString(),
    };
    const local: Assignment = { ...assignment, pendingSync: true };
    persist([local, ...records.assignments]);
    setSelectedId(local.id);
    setTitle('');
    setInstructions('');
    setDueDate('');
    setCriteria([blankCriterion(1)]);
    flash('Assignment created. Saving…');

    const pushed = await createAssignmentOnServer(
      {
        batchId: local.batchId,
        title: local.title,
        subject: local.subject,
        instructions: local.instructions,
        dueDate: local.dueDate,
        criteria: local.criteria,
      },
      profile,
    );
    if (pushed.ok && pushed.data?.assignment) {
      const server = pushed.data.assignment;
      const next = {
        ...records,
        assignments: [
          {
            ...local,
            id: server.id,
            createdAt: server.created_at || local.createdAt,
            pendingSync: false,
          },
          ...records.assignments,
        ],
      };
      setRecords(next);
      writeTeacherRecords(currentUser.id, next);
      setSelectedId(server.id);
      setStorage('account');
      flash('Assignment created and saved to your account.');
    } else if (isOfflineOnly(pushed.code)) {
      setStorage('local');
      flash('Saved on this device. It syncs the next time the server is reachable.');
    } else {
      flash(pushed.message || 'The server rejected this assignment; your local copy is safe.', 'err');
    }
  };

  const updateRecord = async (
    assignment: Assignment,
    studentId: string,
    patch: Partial<{ status: AssignmentStatus; marks: number | null; feedback: string }>,
  ) => {
    const total = rubricTotal(assignment.criteria);
    const current = assignment.records[studentId] || { status: 'pending' as const, marks: null, feedback: '' };
    const merged = { ...current, ...patch };
    if (merged.marks !== null && merged.marks !== undefined) {
      merged.marks = Math.max(0, Math.min(total, Number(merged.marks) || 0));
    }
    const next = {
      ...records,
      assignments: records.assignments.map((item) =>
        item.id === assignment.id
          ? { ...item, records: { ...item.records, [studentId]: merged } }
          : item,
      ),
    };
    setRecords(next);
    writeTeacherRecords(currentUser.id, next);

    if (assignment.pendingSync) return; // pushed with the assignment itself
    const result = await saveAssignmentMark(
      assignment.id,
      {
        studentId,
        status: merged.status,
        marks: merged.marks ?? null,
        feedback: merged.feedback,
      },
      profile,
    );
    if (result.ok) {
      setStorage('account');
    } else if (isOfflineOnly(result.code)) {
      setStorage('local');
    } else {
      flash(result.message || 'That mark was not accepted by the server.', 'err');
    }
  };

  const remove = async (assignment: Assignment) => {
    persist(records.assignments.filter((item) => item.id !== assignment.id));
    if (selectedId === assignment.id) setSelectedId('');
    if (assignment.pendingSync) {
      flash('Local-only assignment deleted.');
      return;
    }
    const result = await deleteAssignmentOnServer(assignment.id, profile);
    if (result.ok) {
      setStorage('account');
      flash('Assignment deleted from your account.');
    } else if (isOfflineOnly(result.code)) {
      setStorage('local');
      flash('Deleted on this device; the server copy is removed on the next sync.');
    } else {
      flash(result.message || 'The server did not delete that assignment.', 'err');
    }
  };

  if (batches.length === 0) {
    return (
      <section className="card-desk" aria-labelledby="assignments-title">
        <header className="card-desk-head">
          <div>
            <p className="card-eyebrow">Coursework</p>
            <h2 id="assignments-title" className="card-title">
              Assignments
            </h2>
          </div>
        </header>
        <p className="empty-note">
          Assignments are tied to a batch. Once a batch is assigned to you, coursework can be set here.
        </p>
      </section>
    );
  }

  return (
    <div className="row g-4">
      <div className="col-xl-6">
        <section className="card-desk h-100" aria-labelledby="assignments-title">
          <header className="card-desk-head">
            <div>
              <p className="card-eyebrow">Coursework</p>
              <h2 id="assignments-title" className="card-title">
                New assignment
              </h2>
            </div>
          </header>

          {msg && (
            <p role={msg.kind === 'err' ? 'alert' : 'status'} className={`gb-bank-msg${msg.kind === 'err' ? ' is-red' : ''}`}>
              {msg.text}
            </p>
          )}

          <form className="gb-form" onSubmit={create} noValidate>
            <div className="gb-form-grid gb-form-grid-2">
              <div className="toolbar-field gb-col-span-2">
                <label className="toolbar-label" htmlFor="asg-title">
                  Title
                </label>
                <input
                  id="asg-title"
                  className="form-control"
                  value={title}
                  maxLength={140}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Kinematics problem set"
                />
              </div>
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="asg-batch">
                  Batch
                </label>
                <select
                  id="asg-batch"
                  className="form-select"
                  value={batchId}
                  onChange={(event) => setBatchId(event.target.value)}
                >
                  {batches.map((batch) => (
                    <option key={batch.id} value={batch.id}>
                      {batch.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="asg-subject">
                  Subject
                </label>
                <select
                  id="asg-subject"
                  className="form-select"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                >
                  {['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'].map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="asg-due">
                  Due date
                </label>
                <input
                  id="asg-due"
                  type="date"
                  className="form-control"
                  min={todayKey()}
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                />
              </div>
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="asg-marks-note">
                  Rubric total
                </label>
                <input
                  id="asg-marks-note"
                  className="form-control gb-field-readonly"
                  value={`${rubricTotal(criteria)} marks`}
                  readOnly
                  aria-readonly="true"
                />
              </div>
            </div>

            <div className="toolbar-field">
              <label className="toolbar-label" htmlFor="asg-instructions">
                Instructions
              </label>
              <textarea
                id="asg-instructions"
                className="form-control"
                rows={3}
                maxLength={1500}
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
                placeholder="What should students submit, and how?"
              />
            </div>

            <fieldset className="gb-rubric">
              <legend className="toolbar-label">Rubric</legend>
              {criteria.map((criterion, index) => (
                <div className="gb-rubric-row" key={criterion.id}>
                  <input
                    className="form-control"
                    value={criterion.label}
                    maxLength={80}
                    aria-label={`Criterion ${index + 1} label`}
                    onChange={(event) =>
                      setCriteria((prev) =>
                        prev.map((item) =>
                          item.id === criterion.id ? { ...item, label: event.target.value } : item,
                        ),
                      )
                    }
                  />
                  <input
                    className="form-control gb-rubric-marks"
                    type="number"
                    min={0}
                    max={100}
                    value={criterion.maxMarks}
                    aria-label={`Criterion ${index + 1} maximum marks`}
                    onChange={(event) =>
                      setCriteria((prev) =>
                        prev.map((item) =>
                          item.id === criterion.id
                            ? { ...item, maxMarks: Number(event.target.value) }
                            : item,
                        ),
                      )
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-danger-text"
                    aria-label={`Remove criterion ${index + 1}`}
                    onClick={() =>
                      setCriteria((prev) =>
                        prev.length === 1 ? prev : prev.filter((item) => item.id !== criterion.id),
                      )
                    }
                    disabled={criteria.length === 1}
                  >
                    <Trash2 className="ic" aria-hidden="true" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => setCriteria((prev) => [...prev, blankCriterion(prev.length + 1)])}
              >
                <Plus className="ic" aria-hidden="true" />
                Add criterion
              </button>
            </fieldset>

            <div className="gb-form-actions">
              <button type="submit" className="btn btn-accent">
                <ClipboardList className="ic" aria-hidden="true" />
                Create assignment
              </button>
            </div>
          </form>
        </section>
      </div>

      <div className="col-xl-6">
        <section className="card-desk h-100" aria-labelledby="asg-list-title">
          <header className="card-desk-head">
            <div>
              <p className="card-eyebrow">
                Set for your batches
                {storage === 'account' ? ' · saved to your account' : storage === 'local' ? ' · this device only' : ''}
              </p>
              <h2 id="asg-list-title" className="card-title">
                Assignments ({records.assignments.length})
              </h2>
            </div>
          </header>

          {records.assignments.length === 0 ? (
            <p className="empty-note">
              No assignment yet. Create one on the left; it appears here with its marking sheet.
            </p>
          ) : (
            <ul className="gb-asg-list">
              {records.assignments.map((assignment) => {
                const batch = batches.find((item) => item.id === assignment.batchId);
                const rosterCount = students.filter((student) => student.batchId === assignment.batchId).length;
                const graded = Object.values(assignment.records).filter((row) => row.status === 'graded').length;
                return (
                  <li key={assignment.id}>
                    <button
                      type="button"
                      className={`gb-asg-item${selectedId === assignment.id ? ' is-active' : ''}`}
                      onClick={() => setSelectedId(selectedId === assignment.id ? '' : assignment.id)}
                      aria-expanded={selectedId === assignment.id}
                    >
                      <span className="gb-asg-body">
                        <span className="gb-item-title">{assignment.title}</span>
                        <span className="gb-meta">
                          {batch?.name || 'Batch removed'} · {assignment.subject}
                          {assignment.dueDate ? ` · due ${assignment.dueDate}` : ''}
                        </span>
                        <span className="gb-meta">
                          {graded} of {rosterCount} graded · rubric {rubricTotal(assignment.criteria)} marks
                        </span>
                      </span>
                      <span className="pill pill-open">
                        {rosterCount ? Math.round((graded / rosterCount) * 100) : 0}%
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {selected && (
        <div className="col-12">
          <section className="card-desk" aria-labelledby="asg-mark-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">{selectedBatch?.name || 'Batch'} · marking sheet</p>
                <h2 id="asg-mark-title" className="card-title">
                  {selected.title}
                </h2>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-danger-text"
                onClick={() => remove(selected)}
                title="Delete this assignment"
              >
                <Trash2 className="ic" aria-hidden="true" />
                Delete
              </button>
            </header>

            {selected.instructions && <p className="gb-bank-lede">{selected.instructions}</p>}

            <ul className="gb-rubric-facts">
              {selected.criteria.map((criterion) => (
                <li key={criterion.id}>
                  <span>{criterion.label}</span>
                  <span>{criterion.maxMarks}</span>
                </li>
              ))}
            </ul>

            <div className="table-responsive">
              <table className="table gb-grade-table align-middle">
                <caption className="visually-hidden">
                  Marking sheet: status, marks and feedback for every student on the batch
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Student</th>
                    <th scope="col">Status</th>
                    <th scope="col">Marks</th>
                    <th scope="col">Feedback</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedRoster.map((student) => {
                    const row = selected.records[student.studentId] || {
                      status: 'pending' as const,
                      marks: null,
                      feedback: '',
                    };
                    return (
                      <tr key={student.studentId}>
                        <th scope="row" className="gb-grade-student">
                          <span className="avatar av-0" aria-hidden="true">
                            {teacherInitials(student.studentName)}
                          </span>
                          <span className="gb-grade-name">{student.studentName}</span>
                        </th>
                        <td>
                          <select
                            className="form-select form-select-sm"
                            value={row.status}
                            aria-label={`${student.studentName} submission status`}
                            onChange={(event) =>
                              updateRecord(selected, student.studentId, {
                                status: event.target.value as AssignmentStatus,
                                marks: event.target.value === 'graded' ? row.marks ?? 0 : null,
                              })
                            }
                          >
                            <option value="pending">Not submitted</option>
                            <option value="submitted">Submitted</option>
                            <option value="graded">Graded</option>
                          </select>
                        </td>
                        <td>
                          <input
                            type="number"
                            className="form-control form-control-sm gb-rubric-marks"
                            min={0}
                            max={rubricTotal(selected.criteria)}
                            value={row.marks ?? ''}
                            aria-label={`${student.studentName} marks`}
                            disabled={row.status !== 'graded'}
                            onChange={(event) =>
                              updateRecord(selected, student.studentId, {
                                marks: event.target.value === '' ? null : Number(event.target.value),
                              })
                            }
                          />
                        </td>
                        <td>
                          <input
                            className="form-control form-control-sm"
                            value={row.feedback}
                            maxLength={240}
                            aria-label={`${student.studentName} feedback`}
                            placeholder="Optional"
                            onChange={(event) =>
                              updateRecord(selected, student.studentId, { feedback: event.target.value })
                            }
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {selectedRoster.length === 0 && (
              <p className="empty-note">This batch has no enrolled students, so there is nothing to mark.</p>
            )}

            <p className="card-foot-note">
              <Save className="ic" aria-hidden="true" />
              Every change saves immediately and is pushed to your account. Marks are capped at the
              rubric total ({rubricTotal(selected.criteria)}).
            </p>
          </section>
        </div>
      )}
    </div>
  );
};

export default TeacherAssignments;
