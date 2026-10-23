import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Pencil, Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { facultyRosterWithOwner } from '../../lib/faculty';
import { hasCampusCap } from '../../lib/designations';
import {
  slotAt,
  teacherPeriodLoad,
  type TimetableSlot,
} from '../../lib/institutionPortalData';
import { deleteTimetableSlot, fetchTimetable, saveTimetableSlot } from '../../services/timetableService';
import { EmptyState, InstitutionPageHead, LoadingRows, Panel } from './InstitutionUi';

const DAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
];

const PERIODS = Array.from({ length: 8 }).map((_, index) => {
  const startHour = 8 + (index > 0 ? Math.floor((index * 50) / 60) : 0);
  const startMinute = index === 0 ? 50 : (index * 50) % 60;
  const endTotal = startHour * 60 + startMinute + 45;
  const fmt = (total: number) => `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  return {
    no: index + 1,
    start: fmt(startHour * 60 + startMinute),
    end: fmt(endTotal),
  };
});

interface DraftSlot {
  dayOfWeek: number;
  periodNo: number;
  subject: string;
  teacherId: string;
  teacherName: string;
  room: string;
}

/**
 * The week, per batch.
 *
 * The grid is a lookup (`slotAt`), never a scan of rendered cells: saving a
 * slot replaces the cell's content, and the same (day, period) can never hold
 * two rows because the API upserts on that key.
 *
 * Editing is a campus-admin right (C6); everyone else reads the grid. That is
 * the same split the register uses — staff data, one writer, many readers.
 */
const InstitutionTimetableLive: React.FC = () => {
  const { institution, currentUser, setCurrentView } = useApp();
  const batches = institution.batches || [];
  const canEdit = hasCampusCap(currentUser, 'C6');

  const [batchId, setBatchId] = useState(() => String(batches[0]?.id || ''));
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftSlot | null>(null);

  const faculty = useMemo(() => facultyRosterWithOwner(institution, currentUser), [institution, currentUser]);

  const load = useCallback(async () => {
    if (!batchId) {
      setSlots([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const result = await fetchTimetable(batchId, currentUser as unknown as Record<string, unknown>);
    setLoading(false);
    if (!result.ok) {
      // A project that has not run the migration yet shows an empty grid with
      // the reason, not a broken screen.
      setSlots([]);
      setError(result.code === 'MIGRATION_MISSING' ? null : result.message);
      return;
    }
    setSlots(result.data || []);
  }, [batchId, currentUser]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeBatch = batches.find((batch) => String(batch.id) === batchId);
  const load_ = useMemo(() => teacherPeriodLoad(slots), [slots]);

  const openCell = (dayOfWeek: number, periodNo: number) => {
    if (!canEdit) return;
    const existing = slotAt(slots, dayOfWeek, periodNo);
    setDraft({
      dayOfWeek,
      periodNo,
      subject: existing?.subject || '',
      teacherId: existing?.teacherId || '',
      teacherName: existing?.teacherName || '',
      room: existing?.room || '',
    });
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft || !batchId) return;
    setSaving(true);
    const period = PERIODS.find((row) => row.no === draft.periodNo);
    const result = await saveTimetableSlot(
      {
        batchId,
        dayOfWeek: draft.dayOfWeek,
        periodNo: draft.periodNo,
        subject: draft.subject.trim(),
        teacherId: draft.teacherId,
        teacherName: draft.teacherName,
        room: draft.room.trim(),
        startTime: period?.start || null,
        endTime: period?.end || null,
      },
      currentUser as unknown as Record<string, unknown>,
    );
    setSaving(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setDraft(null);
    setNotice('Slot saved.');
    void load();
  };

  const clear = async (slot: TimetableSlot) => {
    if (!canEdit) return;
    const result = await deleteTimetableSlot(slot.id, currentUser as unknown as Record<string, unknown>);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setNotice('Slot cleared.');
    void load();
  };

  const teacherNameFor = (teacherId: string) =>
    faculty.find((entry) => entry.id === teacherId)?.name || '';

  return (
    <div className="inst-stack">
      <InstitutionPageHead
        eyebrow="Campus · Academics"
        title="Timetable"
        sub="One week per batch — periods down the side, days across."
      />

      <div className="inst-toolbar">
        <div>
          <label className="form-label" htmlFor="tt-batch">
            Batch
          </label>
          <select
            id="tt-batch"
            className="form-select"
            value={batchId}
            onChange={(event) => setBatchId(event.target.value)}
            disabled={batches.length === 0}
          >
            {batches.length === 0 ? <option value="">No batches yet</option> : null}
            {batches.map((batch) => (
              <option key={batch.id} value={batch.id}>
                {batch.name}
              </option>
            ))}
          </select>
        </div>
        {activeBatch?.schedule ? <span className="inst-tag-soft">{activeBatch.schedule}</span> : null}
        {!canEdit ? <span className="inst-tag-soft">Read-only</span> : null}
      </div>

      {notice ? (
        <div className="notice notice-ok" role="status">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="notice notice-bad" role="alert">
          {error}
        </div>
      ) : null}

      {batches.length === 0 ? (
        <Panel title="No batches yet" id="inst-tt-empty-title">
          <EmptyState
            icon={CalendarDays}
            title="A timetable needs a batch"
            text="Create a batch first — the grid hangs off it."
            action={
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setCurrentView('institution-batches')}
              >
                Create a batch
              </button>
            }
          />
        </Panel>
      ) : (
        <div className="inst-split">
          <Panel
            title={`Week · ${activeBatch?.name || ''}`}
            id="inst-tt-title"
            sub="Click a period to set the subject, teacher and room."
            flush
          >
            {loading ? (
              <div style={{ padding: 16 }}>
                <LoadingRows rows={5} />
              </div>
            ) : (
              <div className="table-scroll">
                <table className="table-data table-compact inst-timetable">
                  <caption className="visually-hidden">Weekly timetable for {activeBatch?.name}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Period</th>
                      {DAYS.map((day) => (
                        <th key={day.value} scope="col">
                          {day.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {PERIODS.map((period) => (
                      <tr key={period.no}>
                        <th scope="row">
                          <span className="tt-period">
                            {period.no}
                            <span className="person-meta">
                              {period.start}–{period.end}
                            </span>
                          </span>
                        </th>
                        {DAYS.map((day) => {
                          const slot = slotAt(slots, day.value, period.no);
                          return (
                            <td key={`${day.value}-${period.no}`}>
                              {slot ? (
                                <span className="tt-slot">
                                  <strong>{slot.subject || 'Lesson'}</strong>
                                  <span>{slot.teacherName || teacherNameFor(slot.teacherId) || 'Unassigned'}</span>
                                  {slot.room ? <span>Room {slot.room}</span> : null}
                                  {canEdit ? (
                                    <span style={{ display: 'flex', gap: 4, marginTop: 2 }}>
                                      <button
                                        type="button"
                                        className="link-btn"
                                        onClick={() => openCell(day.value, period.no)}
                                        aria-label={`Edit ${day.label} period ${period.no}`}
                                      >
                                        <Pencil size={12} aria-hidden="true" />
                                      </button>
                                      <button
                                        type="button"
                                        className="link-btn"
                                        onClick={() => clear(slot)}
                                        aria-label={`Clear ${day.label} period ${period.no}`}
                                      >
                                        <Trash2 size={12} aria-hidden="true" />
                                      </button>
                                    </span>
                                  ) : null}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  className="tt-cell-edit num-muted"
                                  onClick={() => openCell(day.value, period.no)}
                                  disabled={!canEdit}
                                  aria-label={`Set ${day.label} period ${period.no}`}
                                >
                                  {canEdit ? '+ add' : '—'}
                                </button>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel title="Teaching load" id="inst-tt-load-title" sub="Periods per teacher this week">
            {load_.length === 0 ? (
              <EmptyState icon={CalendarDays} title="Nothing scheduled" text="Assign a period and the load appears here." />
            ) : (
              <ul className="inst-stack" style={{ gap: 8 }}>
                {load_.map((row) => (
                  <li key={row.teacherId} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span>
                      <span className="person-name">{teacherNameFor(row.teacherId) || row.teacherId}</span>
                      <span className="person-meta">{row.subjects.join(', ')}</span>
                    </span>
                    <span className="badge badge-soft">{row.periods} periods</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}

      {draft ? (
        <div className="modal fade show" style={{ display: 'block' }} role="dialog" aria-modal="true" aria-labelledby="inst-slot-title">
          <div className="modal-dialog modal-dialog-centered">
            <form className="modal-content" onSubmit={save}>
              <div className="modal-header">
                <h2 className="modal-title" id="inst-slot-title">
                  {DAYS.find((day) => day.value === draft.dayOfWeek)?.label} · period {draft.periodNo}
                </h2>
                <button type="button" className="icon-btn" onClick={() => setDraft(null)} aria-label="Close">
                  <X aria-hidden="true" />
                </button>
              </div>
              <div className="modal-body">
                <div className="inst-stack" style={{ gap: 12 }}>
                  <div>
                    <label className="form-label" htmlFor="slot-subject">
                      Subject
                    </label>
                    <input
                      id="slot-subject"
                      className="form-control"
                      value={draft.subject}
                      onChange={(event) => setDraft({ ...draft, subject: event.target.value })}
                      placeholder="Physics"
                      maxLength={40}
                    />
                  </div>
                  <div>
                    <label className="form-label" htmlFor="slot-teacher">
                      Teacher
                    </label>
                    <select
                      id="slot-teacher"
                      className="form-select"
                      value={draft.teacherId}
                      onChange={(event) => {
                        const teacherId = event.target.value;
                        setDraft({ ...draft, teacherId, teacherName: teacherNameFor(teacherId) });
                      }}
                    >
                      <option value="">Unassigned</option>
                      {faculty.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label" htmlFor="slot-room">
                      Room
                    </label>
                    <input
                      id="slot-room"
                      className="form-control"
                      value={draft.room}
                      onChange={(event) => setDraft({ ...draft, room: event.target.value })}
                      placeholder="101"
                      maxLength={24}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setDraft(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Save slot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default InstitutionTimetableLive;
